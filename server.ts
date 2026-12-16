import 'dotenv/config';
import { GoogleGenAI, Type } from '@google/genai';
import crypto from 'crypto';
import express, { type NextFunction, type Request, type Response } from 'express';
import fs from 'fs';
import path from 'path';
import { fileURLToPath } from 'url';
import { createServer as createViteServer } from 'vite';
import { requireAuth, type AuthRequest } from './src/middleware/auth.ts';
import {
  ARTERYPAY_SOLARIS_SPEC,
  ATTACHED_FILES_MANIFEST,
  HDD_ARCHITECTURE_SPEC,
  META_AI_SHARE_URL,
} from './src/data/attachedArtifacts.ts';
import {
  bootstrapSistemobileWorkspace,
  bulkCreateRecordsForUser,
  createCollectionForUser,
  createGitHubPublicationWithVaultBackup,
  createRecordForUser,
  createSourceForUser,
  createVaultFileForUser,
  createVaultFolderForUser,
  deleteCollectionForUser,
  deleteGitHubPublicationForUser,
  deleteRecordForUser,
  deleteSourceForUser,
  deleteVaultFileForUser,
  deleteVaultFolderForUser,
  ensureCollectionAndCreateRecord,
  getExportPayloadForPublication,
  getOrCreateUser,
  getVaultPasscodeHashForUser,
  getWorkspaceSummary,
  importAttachedArtifactsForUser,
  listCollectionsForUser,
  listGitHubPublicationsForUser,
  listRecordsForUser,
  listSourcesForUser,
  listVaultFilesForFolder,
  listVaultFoldersForUser,
  setVaultPasscodeHashOnceForUser,
  updateCollectionForUser,
  updateRecordForUser,
  updateSourceForUser,
  updateUserProfile,
  updateVaultPasscodeHashForUser,
} from './src/db/queries.ts';
import type { PublishedFileEntry, SchemaFieldDef } from './src/db/schema.ts';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

const VAULT_SIGNING_SECRET =
  process.env['VAULT_SIGNING_SECRET'] || crypto.randomBytes(32).toString('hex');

const ALLOWED_STATUSES = new Set(['active', 'archived', 'pending', 'error']);
const ALLOWED_FIELD_TYPES = new Set(['text', 'number', 'boolean', 'date', 'json']);
const ALLOWED_SOURCE_TYPES = new Set([
  'web_portal',
  'rest_api',
  'json_import',
  'csv_import',
]);
const ALLOWED_SYNC_STATUSES = new Set([
  'configured',
  'synced',
  'manual',
  'error',
]);

function sanitizeHttpUrl(
  raw: unknown,
  fallback = 'https://sistemobile.ai.studio/',
): string {
  if (typeof raw !== 'string' || !raw.trim()) {
    return fallback;
  }
  const trimmed = raw.trim().slice(0, 500);
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return fallback;
    }
    return parsed.toString();
  } catch {
    return fallback;
  }
}

function slugify(value: string): string {
  return (
    value
      .toLowerCase()
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .replace(/[^a-z0-9]+/g, '-')
      .replace(/^-+|-+$/g, '')
      .slice(0, 80) || 'coleccion'
  );
}

function parseSchemaFields(raw: unknown): SchemaFieldDef[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 40)
    .filter((item): item is Record<string, unknown> =>
      Boolean(item && typeof item === 'object'),
    )
    .map((item) => ({
      name: String(item.name ?? '').trim().slice(0, 64),
      type: (ALLOWED_FIELD_TYPES.has(String(item.type))
        ? String(item.type)
        : 'text') as SchemaFieldDef['type'],
      required: Boolean(item.required),
    }))
    .filter((f) => f.name.length > 0);
}

function parseTags(raw: unknown): string[] {
  if (!Array.isArray(raw)) return [];
  return raw
    .slice(0, 15)
    .map((tag) => String(tag).trim().slice(0, 40))
    .filter((tag) => tag.length > 0);
}

function parsePositiveInt(raw: string | undefined): number | null {
  if (!raw) return null;
  const num = Number(raw);
  if (!Number.isInteger(num) || num <= 0) return null;
  return num;
}

function hashPasscode(passcode: string): string {
  const salt = crypto.randomBytes(16).toString('hex');
  const derived = crypto.scryptSync(passcode, salt, 64).toString('hex');
  return `${salt}:${derived}`;
}

function verifyPasscodeHash(passcode: string, storedHash: string): boolean {
  const parts = storedHash.split(':');
  if (parts.length !== 2) return false;
  const [salt, expectedHex] = parts;
  if (!salt || !expectedHex) return false;
  const derived = crypto.scryptSync(passcode, salt, 64);
  const expected = Buffer.from(expectedHex, 'hex');
  if (derived.length !== expected.length) return false;
  return crypto.timingSafeEqual(derived, expected);
}

function verifyEnvPasscode(passcode: string, envPasscode: string): boolean {
  const a = crypto.createHash('sha256').update(passcode).digest();
  const b = crypto.createHash('sha256').update(envPasscode).digest();
  return crypto.timingSafeEqual(a, b);
}

function issueVaultToken(uid: string): string {
  const payload = Buffer.from(
    JSON.stringify({ uid, exp: Date.now() + 2 * 60 * 60 * 1000 }),
  ).toString('base64url');
  const sig = crypto
    .createHmac('sha256', VAULT_SIGNING_SECRET)
    .update(payload)
    .digest('base64url');
  return `${payload}.${sig}`;
}

function verifyVaultToken(token: string, expectedUid: string): boolean {
  const parts = token.split('.');
  if (parts.length !== 2) return false;
  const [payloadB64, sigB64] = parts;
  if (!payloadB64 || !sigB64) return false;

  const expectedSig = crypto
    .createHmac('sha256', VAULT_SIGNING_SECRET)
    .update(payloadB64)
    .digest('base64url');
  const sigBuf = Buffer.from(sigB64);
  const expectedBuf = Buffer.from(expectedSig);
  if (
    sigBuf.length !== expectedBuf.length ||
    !crypto.timingSafeEqual(sigBuf, expectedBuf)
  ) {
    return false;
  }

  try {
    const parsed = JSON.parse(
      Buffer.from(payloadB64, 'base64url').toString('utf8'),
    ) as { uid?: string; exp?: number };
    return (
      parsed.uid === expectedUid &&
      typeof parsed.exp === 'number' &&
      parsed.exp > Date.now()
    );
  } catch {
    return false;
  }
}

const requireVaultUnlock = (
  req: AuthRequest,
  res: Response,
  next: NextFunction,
): void => {
  const vaultToken = req.header('x-vault-token') ?? '';
  const uid = req.user?.uid ?? '';
  if (!vaultToken || !uid || !verifyVaultToken(vaultToken, uid)) {
    res
      .status(403)
      .json({ error: 'Bóveda bloqueada. Ingresa la contraseña de acceso.' });
    return;
  }
  next();
};

async function pushFileToGitHubRepo(params: {
  owner: string;
  repo: string;
  branch: string;
  filePath: string;
  contentText: string;
  token: string;
  commitMessage: string;
}): Promise<{ htmlUrl: string; sha: string }> {
  const encodedPath = params.filePath
    .split('/')
    .map((seg) => encodeURIComponent(seg))
    .join('/');
  const apiUrl = `https://api.github.com/repos/${encodeURIComponent(
    params.owner,
  )}/${encodeURIComponent(params.repo)}/contents/${encodedPath}`;

  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${params.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Sistemobile-Data-Cloud',
    'Content-Type': 'application/json',
  };

  let existingSha: string | undefined;
  const checkRes = await fetch(
    `${apiUrl}?ref=${encodeURIComponent(params.branch)}`,
    { headers },
  );
  if (checkRes.ok) {
    const existing = (await checkRes.json()) as { sha?: string };
    existingSha = existing.sha;
  }

  const putRes = await fetch(apiUrl, {
    method: 'PUT',
    headers,
    body: JSON.stringify({
      message: params.commitMessage,
      content: Buffer.from(params.contentText, 'utf8').toString('base64'),
      branch: params.branch,
      ...(existingSha ? { sha: existingSha } : {}),
    }),
  });

  if (!putRes.ok) {
    const errText = await putRes.text().catch(() => '');
    throw new Error(
      `GitHub API respondió ${putRes.status}: ${errText.slice(0, 180)}`,
    );
  }

  const data = (await putRes.json()) as {
    content?: { html_url?: string; sha?: string };
  };
  return {
    htmlUrl: data.content?.html_url ?? '',
    sha: data.content?.sha ?? '',
  };
}

const SAFE_ROOT_REPO_FILES = [
  '.env.example',
  '.gitignore',
  'index.html',
  'metadata.json',
  'package.json',
  'tsconfig.json',
  'vite.config.ts',
  'server.ts',
  'drizzle.config.ts',
  'firebase-applet-config.json',
];

const ALLOWED_SRC_EXTENSIONS = new Set([
  '.ts',
  '.tsx',
  '.js',
  '.jsx',
  '.css',
  '.json',
  '.md',
  '.sql',
]);

interface SafeRepoFile {
  path: string;
  sizeBytes: number;
  contentText: string;
}

function collectSafeWorkspaceRepoFiles(): SafeRepoFile[] {
  const rootDir = __dirname;
  const collected: SafeRepoFile[] = [];

  for (const relName of SAFE_ROOT_REPO_FILES) {
    const absPath = path.resolve(rootDir, relName);
    if (!absPath.startsWith(rootDir + path.sep)) continue;
    if (!fs.existsSync(absPath)) continue;
    const stat = fs.statSync(absPath);
    if (!stat.isFile() || stat.size > 512_000) continue;
    const contentText = fs.readFileSync(absPath, 'utf8');
    collected.push({
      path: relName,
      sizeBytes: Buffer.byteLength(contentText, 'utf8'),
      contentText,
    });
  }

  const walkSrcDir = (dirAbs: string) => {
    if (!fs.existsSync(dirAbs)) return;
    const entries = fs.readdirSync(dirAbs, { withFileTypes: true });
    for (const entry of entries) {
      if (entry.name.startsWith('.')) continue;
      const entryAbs = path.resolve(dirAbs, entry.name);
      if (!entryAbs.startsWith(rootDir + path.sep)) continue;
      if (entry.isDirectory()) {
        walkSrcDir(entryAbs);
      } else if (entry.isFile()) {
        const ext = path.extname(entry.name).toLowerCase();
        if (!ALLOWED_SRC_EXTENSIONS.has(ext)) continue;
        const stat = fs.statSync(entryAbs);
        if (stat.size > 512_000) continue;
        const relPath = path.relative(rootDir, entryAbs).split(path.sep).join('/');
        const contentText = fs.readFileSync(entryAbs, 'utf8');
        collected.push({
          path: relPath,
          sizeBytes: Buffer.byteLength(contentText, 'utf8'),
          contentText,
        });
      }
    }
  };

  walkSrcDir(path.resolve(rootDir, 'src'));
  return collected.sort((a, b) => a.path.localeCompare(b.path));
}

async function pushFullRepoToGitHub(params: {
  owner: string;
  repo: string;
  branch: string;
  commitMessage: string;
  token: string;
  createIfMissing: boolean;
  isPrivate: boolean;
  files: SafeRepoFile[];
}): Promise<{ commitSha: string; htmlUrl: string; filesCount: number }> {
  const headers = {
    Accept: 'application/vnd.github+json',
    Authorization: `Bearer ${params.token}`,
    'X-GitHub-Api-Version': '2022-11-28',
    'User-Agent': 'Sistemobile-Data-Cloud',
    'Content-Type': 'application/json',
  };

  const repoBaseUrl = `https://api.github.com/repos/${encodeURIComponent(
    params.owner,
  )}/${encodeURIComponent(params.repo)}`;

  const repoCheckRes = await fetch(repoBaseUrl, { headers });
  if (repoCheckRes.status === 404) {
    if (!params.createIfMissing) {
      throw new Error(
        `El repositorio ${params.owner}/${params.repo} no existe en GitHub. Activa "Crear repositorio si no existe" para crearlo automáticamente.`,
      );
    }
    const meRes = await fetch('https://api.github.com/user', { headers });
    if (!meRes.ok) {
      throw new Error(
        'No se pudo verificar el usuario propietario del token de GitHub.',
      );
    }
    const meData = (await meRes.json()) as { login?: string };
    const createEndpoint =
      meData.login?.toLowerCase() === params.owner.toLowerCase()
        ? 'https://api.github.com/user/repos'
        : `https://api.github.com/orgs/${encodeURIComponent(params.owner)}/repos`;

    const createRes = await fetch(createEndpoint, {
      method: 'POST',
      headers,
      body: JSON.stringify({
        name: params.repo,
        private: params.isPrivate,
        auto_init: true,
        description: 'Plataforma sistemobile DC 🔥 (Cloud SQL + Gemini + React)',
      }),
    });
    if (!createRes.ok) {
      const errText = await createRes.text().catch(() => '');
      throw new Error(
        `No se pudo crear el repositorio en GitHub (${createRes.status}): ${errText.slice(0, 180)}`,
      );
    }
  } else if (!repoCheckRes.ok) {
    const errText = await repoCheckRes.text().catch(() => '');
    throw new Error(
      `GitHub API rechazó el acceso (${repoCheckRes.status}): ${errText.slice(0, 180)}`,
    );
  }

  const refUrl = `${repoBaseUrl}/git/ref/heads/${encodeURIComponent(params.branch)}`;
  const refRes = await fetch(refUrl, { headers });

  // If repository is empty or branch doesn't exist yet, fall back to Contents API sequentially
  if (refRes.status === 404 || refRes.status === 409) {
    let lastSha = '';
    for (const file of params.files) {
      const pushed = await pushFileToGitHubRepo({
        owner: params.owner,
        repo: params.repo,
        branch: params.branch,
        filePath: file.path,
        contentText: file.contentText,
        token: params.token,
        commitMessage: params.commitMessage,
      });
      lastSha = pushed.sha;
    }
    return {
      commitSha: lastSha,
      htmlUrl: `https://github.com/${params.owner}/${params.repo}/tree/${params.branch}`,
      filesCount: params.files.length,
    };
  }

  if (!refRes.ok) {
    const errText = await refRes.text().catch(() => '');
    throw new Error(
      `No se pudo leer la rama ${params.branch} (${refRes.status}): ${errText.slice(0, 160)}`,
    );
  }

  const refData = (await refRes.json()) as { object?: { sha?: string } };
  const baseCommitSha = refData.object?.sha;
  if (!baseCommitSha) {
    throw new Error('No se encontró el commit base de la rama en GitHub.');
  }

  const commitRes = await fetch(`${repoBaseUrl}/git/commits/${baseCommitSha}`, {
    headers,
  });
  if (!commitRes.ok) {
    throw new Error('No se pudo obtener el árbol base del commit en GitHub.');
  }
  const commitData = (await commitRes.json()) as { tree?: { sha?: string } };
  const baseTreeSha = commitData.tree?.sha;

  // Create blobs in batches of 5
  const treeEntries: Array<{
    path: string;
    mode: string;
    type: string;
    sha: string;
  }> = [];

  for (let i = 0; i < params.files.length; i += 5) {
    const batch = params.files.slice(i, i + 5);
    const results = await Promise.all(
      batch.map(async (file) => {
        const blobRes = await fetch(`${repoBaseUrl}/git/blobs`, {
          method: 'POST',
          headers,
          body: JSON.stringify({
            content: file.contentText,
            encoding: 'utf-8',
          }),
        });
        if (!blobRes.ok) {
          const errText = await blobRes.text().catch(() => '');
          throw new Error(
            `Error creando blob para ${file.path}: ${errText.slice(0, 120)}`,
          );
        }
        const blobData = (await blobRes.json()) as { sha: string };
        return {
          path: file.path,
          mode: '100644',
          type: 'blob',
          sha: blobData.sha,
        };
      }),
    );
    treeEntries.push(...results);
  }

  const newTreeRes = await fetch(`${repoBaseUrl}/git/trees`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      ...(baseTreeSha ? { base_tree: baseTreeSha } : {}),
      tree: treeEntries,
    }),
  });
  if (!newTreeRes.ok) {
    throw new Error('No se pudo construir el árbol de archivos en GitHub.');
  }
  const newTreeData = (await newTreeRes.json()) as { sha: string };

  const newCommitRes = await fetch(`${repoBaseUrl}/git/commits`, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      message: params.commitMessage,
      tree: newTreeData.sha,
      parents: [baseCommitSha],
    }),
  });
  if (!newCommitRes.ok) {
    throw new Error('No se pudo crear el commit en GitHub.');
  }
  const newCommitData = (await newCommitRes.json()) as { sha: string };

  const updateRefRes = await fetch(refUrl, {
    method: 'PATCH',
    headers,
    body: JSON.stringify({ sha: newCommitData.sha }),
  });
  if (!updateRefRes.ok) {
    throw new Error('No se pudo actualizar la rama en GitHub.');
  }

  return {
    commitSha: newCommitData.sha,
    htmlUrl: `https://github.com/${params.owner}/${params.repo}/tree/${params.branch}`,
    filesCount: params.files.length,
  };
}

async function resolveDbUser(req: AuthRequest) {
  const uid = req.user!.uid;
  const email = req.user!.email ?? '';
  const displayName =
    typeof req.user!.name === 'string' ? req.user!.name : '';
  const photoUrl =
    typeof req.user!.picture === 'string' ? req.user!.picture : '';

  return getOrCreateUser({ uid, email, displayName, photoUrl });
}

async function startServer() {
  const app = express();
  app.set('trust proxy', 1);
  app.use(express.json({ limit: '6mb' }));

  app.get('/api/health', (_req: Request, res: Response) => {
    res.json({ ok: true, service: 'sistemobile-data-cloud' });
  });

  app.get('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = await resolveDbUser(req);
      const summary = await getWorkspaceSummary(dbUser.id);
      res.json({ user: dbUser, summary });
    } catch (error) {
      const message =
        error instanceof Error ? error.message : 'Error al cargar el perfil';
      res.status(500).json({ error: message });
    }
  });

  app.patch('/api/me', requireAuth, async (req: AuthRequest, res: Response) => {
    try {
      const dbUser = await resolveDbUser(req);
      const updates: Parameters<typeof updateUserProfile>[1] = {};

      if (req.body?.displayName !== undefined) {
        updates.displayName = String(req.body.displayName).trim().slice(0, 120);
      }
      if (req.body?.linkedAccount !== undefined) {
        updates.linkedAccount = String(req.body.linkedAccount)
          .trim()
          .slice(0, 160);
      }
      if (req.body?.bio !== undefined) {
        updates.bio = String(req.body.bio).trim().slice(0, 400);
      }
      if (req.body?.photoUrl !== undefined) {
        const rawPhoto = String(req.body.photoUrl).trim();
        if (rawPhoto === '') {
          updates.photoUrl = '';
        } else if (
          /^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(
            rawPhoto,
          )
        ) {
          if (rawPhoto.length > 480_000) {
            res.status(400).json({
              error: 'La imagen de perfil no debe superar los 350 KB.',
            });
            return;
          }
          updates.photoUrl = rawPhoto;
        } else {
          try {
            const parsed = new URL(rawPhoto);
            if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
              res.status(400).json({
                error: 'La URL de la foto de perfil debe usar HTTP o HTTPS.',
              });
              return;
            }
            updates.photoUrl = parsed.toString().slice(0, 500);
          } catch {
            res.status(400).json({
              error: 'La foto de perfil debe ser una URL válida o imagen PNG/JPG.',
            });
            return;
          }
        }
      }

      const updated = await updateUserProfile(dbUser.id, updates);
      if (!updated) {
        res.status(404).json({ error: 'Perfil no encontrado' });
        return;
      }
      res.json({ user: updated });
    } catch (error) {
      const message =
        error instanceof Error
          ? error.message
          : 'No se pudo actualizar el perfil';
      res.status(500).json({ error: message });
    }
  });

  app.post(
    '/api/workspace/bootstrap',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const summary = await bootstrapSistemobileWorkspace(dbUser.id);
        res.json({ summary });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudo inicializar el espacio de trabajo';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/workspace/import-attached',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const result = await importAttachedArtifactsForUser(dbUser.id, {
          hddSpec: HDD_ARCHITECTURE_SPEC as unknown as Record<string, unknown>,
          arterypaySpec: ARTERYPAY_SOLARIS_SPEC as unknown as Record<
            string,
            unknown
          >,
          metaAiUrl: META_AI_SHARE_URL,
          manifest: ATTACHED_FILES_MANIFEST.map((m) => ({
            id: m.id,
            originalName: m.originalName,
            publicPath: m.publicPath,
            category: m.category,
            format: m.format,
            description: m.description,
          })),
        });
        const summary = await getWorkspaceSummary(dbUser.id);
        res.status(201).json({ ...result, summary });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al importar los archivos integrados a Cloud SQL';
        res.status(500).json({ error: message });
      }
    },
  );

  /* ---------- Solaris 1.618 Pro Gemini Vision & Studio Persistence ---------- */

  const ALLOWED_IMAGE_MIMES = new Set([
    'image/jpeg',
    'image/png',
    'image/webp',
  ]);

  app.post(
    '/api/scanner/analyze',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const apiKey = process.env['GEMINI_API_KEY']?.trim() ?? '';
        if (!apiKey) {
          res.status(503).json({
            error:
              'La variable GEMINI_API_KEY no está configurada en el servidor. Agrégala en Settings > Secrets para ejecutar análisis reales con Gemini Vision.',
          });
          return;
        }

        const rawImage = String(req.body?.imageDataUrl ?? '').trim();
        const match = rawImage.match(
          /^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/,
        );
        if (!match) {
          res.status(400).json({
            error:
              'Se requiere una imagen válida en formato JPEG, PNG o WEBP codificada en base64.',
          });
          return;
        }

        const mimeType = match[1];
        const base64Data = match[2];
        if (!ALLOWED_IMAGE_MIMES.has(mimeType)) {
          res.status(400).json({ error: 'Formato de imagen no compatible.' });
          return;
        }

        const byteSize = Buffer.byteLength(base64Data, 'base64');
        if (byteSize === 0 || byteSize > 4_500_000) {
          res.status(400).json({
            error: 'La imagen debe pesar menos de 4.5 MB para analizarla.',
          });
          return;
        }

        const userFocus = String(req.body?.focusPrompt ?? '')
          .trim()
          .slice(0, 400);
        const modelName = 'gemini-4-hydrogen';

        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const promptText = [
          'Eres el motor de visión técnica SOLARIS 1.618 PRO de Sistemobile.',
          'Analiza la imagen capturada aplicando criterios de inspección técnica de hardware/componentes, UI/documentos y proporción áurea (Phi 1.618).',
          userFocus ? `Enfoque adicional solicitado: ${userFocus}` : '',
          'Responde exclusivamente en español con el esquema JSON solicitado.',
        ]
          .filter(Boolean)
          .join(' ');

        const response = await ai.models.generateContent({
          model: modelName,
          contents: {
            parts: [
              {
                inlineData: {
                  mimeType,
                  data: base64Data,
                },
              },
              { text: promptText },
            ],
          },
          config: {
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                componentTitle: {
                  type: Type.STRING,
                  description: 'Nombre breve del objeto, placa, documento o interfaz detectada.',
                },
                category: {
                  type: Type.STRING,
                  description: 'Categoría técnica (Hardware PCB, Interfaz UI, Documento, Entorno).',
                },
                phiResonanceScore: {
                  type: Type.NUMBER,
                  description: 'Puntaje de alineación compositiva respecto a 1.618 de 0 a 100.',
                },
                detectedElements: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Lista de hasta 8 componentes o elementos visuales clave.',
                },
                ocrText: {
                  type: Type.STRING,
                  description: 'Texto legible o códigos extraídos de la imagen (vacío si no hay).',
                },
                technicalSummary: {
                  type: Type.STRING,
                  description: 'Resumen técnico conciso del análisis.',
                },
                recommendations: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Hasta 4 recomendaciones prácticas o puntos de inspección.',
                },
              },
              required: [
                'componentTitle',
                'category',
                'phiResonanceScore',
                'detectedElements',
                'technicalSummary',
              ],
            },
          },
        });

        const rawJson = (response.text ?? '').trim();
        if (!rawJson) {
          res.status(502).json({
            error: 'El modelo no devolvió contenido estructurado para esta imagen.',
          });
          return;
        }

        const parsed = JSON.parse(rawJson) as Record<string, unknown>;
        res.json({
          model: modelName,
          analyzedAt: new Date().toISOString(),
          analysis: parsed,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al procesar la imagen con Gemini Vision';
        res.status(502).json({ error: message });
      }
    },
  );

  app.post(
    '/api/scanner/save-record',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const kind = req.body?.kind === 'studio' ? 'studio' : 'solaris';
        const recordKey = String(req.body?.recordKey ?? '')
          .trim()
          .slice(0, 160);
        if (!recordKey) {
          res.status(400).json({ error: 'La clave del registro es obligatoria.' });
          return;
        }
        const payload =
          req.body?.payload &&
          typeof req.body.payload === 'object' &&
          !Array.isArray(req.body.payload)
            ? (req.body.payload as Record<string, unknown>)
            : {};
        const tags = parseTags(req.body?.tags);

        const saved = await ensureCollectionAndCreateRecord(dbUser.id, {
          collectionSlug:
            kind === 'studio' ? 'estudio-fotografico-sknr' : 'escaneos-solaris-1618',
          collectionName:
            kind === 'studio'
              ? 'Estudio Fotográfico sknr.cod'
              : 'Escaneos Solaris 1.618 Pro',
          category: kind === 'studio' ? 'Procesamiento Visual' : 'Visión AI',
          description:
            kind === 'studio'
              ? 'Metadatos de mejora Canvas (Sharpen 3x3, auto-contraste) y exportaciones de AI Photo Studio.'
              : 'Registros estructurados de inspección óptica y trazas de Solaris 1.618 Pro.',
          sourceOrigin: 'https://sistemobile.ai.studio/',
          schemaFields:
            kind === 'studio'
              ? [
                  { name: 'preset', type: 'text', required: true },
                  { name: 'resolucion', type: 'text', required: false },
                  { name: 'operacion', type: 'text', required: true },
                ]
              : [
                  { name: 'componentTitle', type: 'text', required: true },
                  { name: 'category', type: 'text', required: true },
                  { name: 'phiResonanceScore', type: 'number', required: false },
                  { name: 'technicalSummary', type: 'text', required: false },
                ],
          recordKey,
          status: 'active',
          payload,
          tags,
          sourceUrl: 'https://sistemobile.ai.studio/',
        });

        res.status(201).json(saved);
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al guardar el resultado en Cloud SQL';
        res.status(500).json({ error: message });
      }
    },
  );

  /* ---------- Self-Rebuilding System Studio (Gemini + Cloud SQL) ---------- */

  const ALLOWED_STUDIO_MODELS = new Set([
    'gemini-4-hydrogen',
    'gemini-3.8-flash',
    'gemini-3.5-flash-lite',
  ]);

  app.get(
    '/api/studio/system-context',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const [summary, userCollections, userSources, publications] =
          await Promise.all([
            getWorkspaceSummary(dbUser.id),
            listCollectionsForUser(dbUser.id),
            listSourcesForUser(dbUser.id),
            listGitHubPublicationsForUser(dbUser.id),
          ]);

        res.json({
          platform: {
            name: 'sistemobile DC 🔥',
            stack: 'React 19 + Vite + Express + Drizzle ORM + Cloud SQL PostgreSQL',
            modules: [
              'Resumen y KPIs en tiempo real',
              'Colecciones y Esquemas dinámicos JSONB',
              'Explorador de Datos (CSV / JSON)',
              'Fuentes y Nodos externos',
              'Solaris 1.618 Pro (Visión Gemini)',
              'AI Photo Studio sknr.cod (Canvas + Ken Burns)',
              'Archivos Integrados (PCB HDD, Arterypay, Meta AI)',
              'GitHub y Bóveda Protegida',
              'Perfil de Cuenta (msn@msn.com / scaner18@msndigital.com)',
              'Estudio del Sistema (Reconstrucción autónoma)',
            ],
          },
          summary,
          collections: userCollections.map((c) => ({
            id: c.id,
            name: c.name,
            category: c.category,
            recordCount: c.recordCount,
            schemaFields: c.schemaFields,
          })),
          sourcesCount: userSources.length,
          publicationsCount: publications.length,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al leer el contexto del sistema';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/studio/rebuild',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const apiKey = process.env['GEMINI_API_KEY']?.trim() ?? '';
        if (!apiKey) {
          res.status(503).json({
            error:
              'La variable GEMINI_API_KEY no está configurada en el servidor. Agrégala en Settings > Secrets para usar el Estudio del Sistema.',
          });
          return;
        }

        const prompt = String(req.body?.prompt ?? '').trim().slice(0, 6000);
        if (!prompt) {
          res.status(400).json({
            error: 'Escribe una instrucción para reconstruir o ampliar el sistema.',
          });
          return;
        }

        const requestedModel = String(req.body?.model ?? 'gemini-4-hydrogen').trim();
        const modelName = ALLOWED_STUDIO_MODELS.has(requestedModel)
          ? requestedModel
          : 'gemini-4-hydrogen';

        const dbUser = await resolveDbUser(req);
        const [summary, userCollections, userSources] = await Promise.all([
          getWorkspaceSummary(dbUser.id),
          listCollectionsForUser(dbUser.id),
          listSourcesForUser(dbUser.id),
        ]);

        const rawHistory: unknown[] = Array.isArray(req.body?.history)
          ? req.body.history.slice(-8)
          : [];
        const historySummary = rawHistory
          .filter(
            (m: unknown): m is { role?: unknown; text?: unknown } =>
              Boolean(m && typeof m === 'object'),
          )
          .map((m: { role?: unknown; text?: unknown }) => {
            const roleLabel = m.role === 'assistant' ? 'ESTUDIO' : 'USUARIO';
            return `${roleLabel}: ${String(m.text ?? '').slice(0, 500)}`;
          })
          .join('\n');

        const rawAttachments = Array.isArray(req.body?.attachments)
          ? req.body.attachments.slice(0, 5)
          : [];

        const parts: Array<
          | { text: string }
          | { inlineData: { mimeType: string; data: string } }
        > = [];

        const systemSnapshot = {
          app: 'sistemobile DC 🔥',
          usuario: dbUser.linkedAccount || dbUser.email,
          resumenCloudSQL: summary,
          coleccionesActuales: userCollections.map((c) => ({
            nombre: c.name,
            categoria: c.category,
            registros: c.recordCount,
            campos: c.schemaFields,
          })),
          fuentesActuales: userSources.map((s) => ({
            nombre: s.name,
            tipo: s.sourceType,
            estado: s.syncStatus,
          })),
          modulosFrontend: [
            'src/App.tsx',
            'src/components/SystemStudioPanel.tsx',
            'src/components/StudioComposer.tsx',
            'src/components/SolarisScannerPanel.tsx',
            'src/components/StudioPhotoPanel.tsx',
            'src/components/GitHubVaultPanel.tsx',
            'src/components/ProfilePanel.tsx',
            'src/db/schema.ts',
            'server.ts',
          ],
        };

        const contextText = [
          `CONTEXTO ACTUAL DEL SISTEMA (Cloud SQL + Arquitectura):\n${JSON.stringify(systemSnapshot, null, 2)}`,
          historySummary ? `HISTORIAL RECIENTE:\n${historySummary}` : '',
          `SOLICITUD DE RECONSTRUCCIÓN DEL USUARIO:\n${prompt}`,
        ]
          .filter(Boolean)
          .join('\n\n');

        parts.push({ text: contextText });

        for (const item of rawAttachments) {
          if (!item || typeof item !== 'object') continue;
          const att = item as Record<string, unknown>;
          const attName = String(att.name ?? 'archivo').slice(0, 120);
          const attSource = String(att.source ?? 'upload').slice(0, 30);

          if (att.kind === 'image' && typeof att.dataUrl === 'string') {
            const match = att.dataUrl
              .trim()
              .match(/^data:(image\/(?:jpeg|png|webp));base64,([A-Za-z0-9+/=]+)$/);
            if (match) {
              const byteSize = Buffer.byteLength(match[2], 'base64');
              if (byteSize > 0 && byteSize <= 4_000_000) {
                parts.push({
                  text: `Adjunto visual (${attSource}): ${attName}`,
                });
                parts.push({
                  inlineData: {
                    mimeType: match[1],
                    data: match[2],
                  },
                });
              }
            }
          } else if (att.kind === 'text' && typeof att.textContent === 'string') {
            const safeSnippet = att.textContent.slice(0, 40_000);
            parts.push({
              text: `Adjunto de archivo (${attSource}) "${attName}":\n\`\`\`\n${safeSnippet}\n\`\`\``,
            });
          }
        }

        const ai = new GoogleGenAI({
          apiKey,
          httpOptions: {
            headers: {
              'User-Agent': 'aistudio-build',
            },
          },
        });

        const response = await ai.models.generateContent({
          model: modelName,
          contents: { parts },
          config: {
            systemInstruction:
              'Eres el Estudio Arquitecto Integrado de sistemobile DC 🔥 (React 19 + Express + Drizzle ORM + PostgreSQL Cloud SQL + Gemini + Google Drive). ' +
              'Tu función es analizar la arquitectura actual del sistema y los archivos, fotos de cámara o documentos de Google Drive adjuntados por el usuario, ' +
              'para diseñar y reconstruir nuevas colecciones de datos, registros iniciales, módulos TypeScript/React/Express y mejoras de plataforma listas para aplicar. ' +
              'Responde siempre en español claro y técnico en el esquema JSON solicitado. Nunca inventes claves secretas ni credenciales.',
            responseMimeType: 'application/json',
            responseSchema: {
              type: Type.OBJECT,
              properties: {
                blueprintTitle: {
                  type: Type.STRING,
                  description: 'Título breve del plano de reconstrucción.',
                },
                assistantReply: {
                  type: Type.STRING,
                  description:
                    'Explicación directa de qué se reconstruyó o diseñó y cómo integrarlo.',
                },
                architectureSummary: {
                  type: Type.STRING,
                  description: 'Resumen técnico de los cambios arquitectónicos.',
                },
                collectionsToCreate: {
                  type: Type.ARRAY,
                  description:
                    'Nuevas colecciones ejecutables en Cloud SQL para reconstruir/ampliar el modelo de datos (puede ser [] si solo es código o consulta).',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      name: { type: Type.STRING },
                      category: { type: Type.STRING },
                      description: { type: Type.STRING },
                      schemaFields: {
                        type: Type.ARRAY,
                        items: {
                          type: Type.OBJECT,
                          properties: {
                            name: { type: Type.STRING },
                            type: {
                              type: Type.STRING,
                              description: 'Uno de: text, number, boolean, date, json',
                            },
                            required: { type: Type.BOOLEAN },
                          },
                          required: ['name', 'type'],
                        },
                      },
                    },
                    required: ['name', 'category', 'description', 'schemaFields'],
                  },
                },
                sampleRecords: {
                  type: Type.ARRAY,
                  description: 'Hasta 6 registros semilla listos para guardar en las colecciones propuestas.',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      collectionName: { type: Type.STRING },
                      recordKey: { type: Type.STRING },
                      status: {
                        type: Type.STRING,
                        description: 'Uno de: active, pending, archived',
                      },
                      payloadJson: {
                        type: Type.STRING,
                        description: 'Objeto JSON serializado como string con los datos del registro.',
                      },
                    },
                    required: ['collectionName', 'recordKey', 'payloadJson'],
                  },
                },
                codeArtifacts: {
                  type: Type.ARRAY,
                  description: 'Hasta 3 archivos de código fuente reconstruido (React, Express, SQL o Drizzle).',
                  items: {
                    type: Type.OBJECT,
                    properties: {
                      filePath: { type: Type.STRING },
                      language: { type: Type.STRING },
                      summary: { type: Type.STRING },
                      code: { type: Type.STRING },
                    },
                    required: ['filePath', 'language', 'summary', 'code'],
                  },
                },
                nextSteps: {
                  type: Type.ARRAY,
                  items: { type: Type.STRING },
                  description: 'Lista breve de próximos pasos sugeridos.',
                },
              },
              required: [
                'blueprintTitle',
                'assistantReply',
                'architectureSummary',
                'collectionsToCreate',
                'codeArtifacts',
                'nextSteps',
              ],
            },
          },
        });

        const rawJson = (response.text ?? '').trim();
        if (!rawJson) {
          res.status(502).json({
            error: 'El Estudio no recibió respuesta estructurada del modelo.',
          });
          return;
        }

        const parsed = JSON.parse(rawJson) as {
          blueprintTitle?: string;
          assistantReply?: string;
          architectureSummary?: string;
          collectionsToCreate?: Array<{
            name?: string;
            category?: string;
            description?: string;
            schemaFields?: unknown;
          }>;
          sampleRecords?: Array<{
            collectionName?: string;
            recordKey?: string;
            status?: string;
            payloadJson?: string;
          }>;
          codeArtifacts?: Array<{
            filePath?: string;
            language?: string;
            summary?: string;
            code?: string;
          }>;
          nextSteps?: string[];
        };

        const normalizedCollections = (parsed.collectionsToCreate ?? [])
          .slice(0, 6)
          .map((c) => ({
            name: String(c.name ?? 'Módulo Reconstruido').trim().slice(0, 120),
            category:
              String(c.category ?? 'Sistema').trim().slice(0, 60) || 'Sistema',
            description: String(c.description ?? '').trim().slice(0, 500),
            schemaFields: parseSchemaFields(c.schemaFields),
          }))
          .filter((c) => c.name.length > 0);

        const normalizedRecords = (parsed.sampleRecords ?? [])
          .slice(0, 10)
          .map((r) => {
            let payload: Record<string, unknown> = {};
            if (typeof r.payloadJson === 'string') {
              try {
                const candidate = JSON.parse(r.payloadJson);
                if (
                  candidate &&
                  typeof candidate === 'object' &&
                  !Array.isArray(candidate)
                ) {
                  payload = candidate as Record<string, unknown>;
                }
              } catch {
                payload = { detalle: r.payloadJson.slice(0, 500) };
              }
            }
            const rawStatus = String(r.status ?? 'active');
            const status = (
              ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'active'
            ) as 'active' | 'pending' | 'archived' | 'error';
            return {
              collectionName: String(r.collectionName ?? 'Módulo Reconstruido')
                .trim()
                .slice(0, 120),
              recordKey: String(r.recordKey ?? `REC-${Date.now()}`)
                .trim()
                .slice(0, 120),
              status,
              payload,
            };
          });

        const normalizedArtifacts = (parsed.codeArtifacts ?? [])
          .slice(0, 4)
          .map((a) => ({
            filePath: String(a.filePath ?? 'src/modules/reconstructed.ts')
              .trim()
              .slice(0, 160),
            language: String(a.language ?? 'typescript').trim().slice(0, 30),
            summary: String(a.summary ?? '').trim().slice(0, 300),
            code: String(a.code ?? '').slice(0, 25_000),
          }));

        res.json({
          model: modelName,
          generatedAt: new Date().toISOString(),
          blueprint: {
            blueprintTitle: String(
              parsed.blueprintTitle ?? 'Reconstrucción del Sistema',
            ).slice(0, 160),
            assistantReply: String(
              parsed.assistantReply ?? 'Plano generado correctamente.',
            ),
            architectureSummary: String(parsed.architectureSummary ?? ''),
            collectionsToCreate: normalizedCollections,
            sampleRecords: normalizedRecords,
            codeArtifacts: normalizedArtifacts,
            nextSteps: Array.isArray(parsed.nextSteps)
              ? parsed.nextSteps.slice(0, 6).map((s) => String(s))
              : [],
          },
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al ejecutar la reconstrucción con Gemini';
        res.status(502).json({ error: message });
      }
    },
  );

  app.post(
    '/api/studio/apply-blueprint',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const blueprintTitle = String(
          req.body?.blueprintTitle ?? 'Reconstrucción Estudio',
        )
          .trim()
          .slice(0, 140);
        const rawCollections = Array.isArray(req.body?.collectionsToCreate)
          ? req.body.collectionsToCreate.slice(0, 8)
          : [];
        const rawRecords = Array.isArray(req.body?.sampleRecords)
          ? req.body.sampleRecords.slice(0, 20)
          : [];
        const rawArtifacts = Array.isArray(req.body?.codeArtifacts)
          ? req.body.codeArtifacts.slice(0, 6)
          : [];

        const existing = await listCollectionsForUser(dbUser.id);
        const bySlug = new Map(existing.map((c) => [c.slug, c]));

        let createdCollections = 0;
        let createdRecords = 0;

        for (const col of rawCollections) {
          if (!col || typeof col !== 'object') continue;
          const colObj = col as Record<string, unknown>;
          const name = String(colObj.name ?? '').trim().slice(0, 120);
          if (!name) continue;
          const slug = slugify(name);
          if (!bySlug.has(slug)) {
            const created = await createCollectionForUser(dbUser.id, {
              name,
              slug,
              category:
                String(colObj.category ?? 'Sistema').trim().slice(0, 60) ||
                'Sistema',
              description: String(colObj.description ?? '').trim().slice(0, 500),
              sourceOrigin: 'https://sistemobile.ai.studio/',
              schemaFields: parseSchemaFields(colObj.schemaFields),
            });
            bySlug.set(slug, { ...created, recordCount: 0 });
            createdCollections += 1;
          }
        }

        for (const rec of rawRecords) {
          if (!rec || typeof rec !== 'object') continue;
          const recObj = rec as Record<string, unknown>;
          const collectionName = String(
            recObj.collectionName ?? 'Reconstrucción Sistema',
          )
            .trim()
            .slice(0, 120);
          const recordKey = String(recObj.recordKey ?? `SYS-${Date.now()}`)
            .trim()
            .slice(0, 120);
          const rawStatus = String(recObj.status ?? 'active');
          const status = (
            ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'active'
          ) as 'active' | 'pending' | 'archived' | 'error';
          const payload =
            recObj.payload &&
            typeof recObj.payload === 'object' &&
            !Array.isArray(recObj.payload)
              ? (recObj.payload as Record<string, unknown>)
              : {};

          const colSlug = slugify(collectionName);
          const isNewCollection = !bySlug.has(colSlug);
          const saved = await ensureCollectionAndCreateRecord(dbUser.id, {
            collectionSlug: colSlug,
            collectionName,
            category: 'Estudio Sistema',
            description: `Colección generada por el Estudio de Reconstrucción (${blueprintTitle}).`,
            sourceOrigin: 'https://sistemobile.ai.studio/',
            schemaFields: [],
            recordKey,
            status,
            payload,
            tags: ['system-studio', slugify(blueprintTitle)],
            sourceUrl: 'https://sistemobile.ai.studio/',
          });
          if (isNewCollection) {
            bySlug.set(colSlug, { ...saved.collection, recordCount: 1 });
            createdCollections += 1;
          }
          createdRecords += 1;
        }

        // Persist code artifacts snapshot into "Reconstrucciones del Sistema" collection
        if (rawArtifacts.length > 0) {
          const snapshotSlug = 'reconstrucciones-del-sistema';
          const isNewSnapshotCol = !bySlug.has(snapshotSlug);
          const savedSnapshot = await ensureCollectionAndCreateRecord(dbUser.id, {
            collectionSlug: snapshotSlug,
            collectionName: 'Reconstrucciones del Sistema',
            category: 'Arquitectura',
            description:
              'Planos, módulos y código generado por el Estudio Integrado de sistemobile DC 🔥.',
            sourceOrigin: 'https://sistemobile.ai.studio/',
            schemaFields: [
              { name: 'blueprintTitle', type: 'text', required: true },
              { name: 'filesCount', type: 'number', required: true },
            ],
            recordKey: `REBUILD-${Date.now()}`,
            status: 'active',
            payload: {
              blueprintTitle,
              filesCount: rawArtifacts.length,
              artifacts: rawArtifacts.map((a: unknown) => {
                const art = (a && typeof a === 'object' ? a : {}) as Record<
                  string,
                  unknown
                >;
                return {
                  filePath: String(art.filePath ?? '').slice(0, 160),
                  language: String(art.language ?? 'typescript').slice(0, 30),
                  summary: String(art.summary ?? '').slice(0, 300),
                  code: String(art.code ?? '').slice(0, 20_000),
                };
              }),
            },
            tags: ['system-studio', 'rebuild'],
            sourceUrl: 'https://sistemobile.ai.studio/',
          });
          if (isNewSnapshotCol) {
            bySlug.set(snapshotSlug, { ...savedSnapshot.collection, recordCount: 1 });
            createdCollections += 1;
          }
          createdRecords += 1;
        }

        const summary = await getWorkspaceSummary(dbUser.id);
        res.status(201).json({
          applied: true,
          createdCollections,
          createdRecords,
          summary,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al aplicar el plano de reconstrucción en Cloud SQL';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/collections',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const collections = await listCollectionsForUser(dbUser.id);
        res.json({ collections });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al obtener colecciones';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/collections',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const name = String(req.body?.name ?? '').trim().slice(0, 120);
        if (!name) {
          res
            .status(400)
            .json({ error: 'El nombre de la colección es obligatorio' });
          return;
        }
        const category =
          String(req.body?.category ?? 'General').trim().slice(0, 60) ||
          'General';
        const description = String(req.body?.description ?? '')
          .trim()
          .slice(0, 500);
        const sourceOrigin = sanitizeHttpUrl(req.body?.sourceOrigin);
        const schemaFields = parseSchemaFields(req.body?.schemaFields);

        const created = await createCollectionForUser(dbUser.id, {
          name,
          slug: slugify(name),
          category,
          description,
          sourceOrigin,
          schemaFields,
        });

        res.status(201).json({ collection: created });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al crear la colección';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/collections/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const collectionId = parsePositiveInt(req.params.id);
        if (!collectionId) {
          res.status(400).json({ error: 'ID de colección inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const updates: Parameters<typeof updateCollectionForUser>[2] = {};

        if (req.body?.name !== undefined) {
          const name = String(req.body.name).trim().slice(0, 120);
          if (!name) {
            res.status(400).json({ error: 'El nombre no puede estar vacío' });
            return;
          }
          updates.name = name;
        }
        if (req.body?.category !== undefined) {
          updates.category =
            String(req.body.category).trim().slice(0, 60) || 'General';
        }
        if (req.body?.description !== undefined) {
          updates.description = String(req.body.description).trim().slice(0, 500);
        }
        if (req.body?.sourceOrigin !== undefined) {
          updates.sourceOrigin = sanitizeHttpUrl(req.body.sourceOrigin);
        }
        if (req.body?.schemaFields !== undefined) {
          updates.schemaFields = parseSchemaFields(req.body.schemaFields);
        }

        const updated = await updateCollectionForUser(
          dbUser.id,
          collectionId,
          updates,
        );
        if (!updated) {
          res.status(404).json({ error: 'Colección no encontrada' });
          return;
        }
        res.json({ collection: updated });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al actualizar la colección';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/collections/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const collectionId = parsePositiveInt(req.params.id);
        if (!collectionId) {
          res.status(400).json({ error: 'ID de colección inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteCollectionForUser(dbUser.id, collectionId);
        if (!deleted) {
          res.status(404).json({ error: 'Colección no encontrada' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar la colección';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/records',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const collectionIdRaw =
          typeof req.query.collectionId === 'string'
            ? req.query.collectionId
            : undefined;
        const collectionId = collectionIdRaw
          ? parsePositiveInt(collectionIdRaw) ?? undefined
          : undefined;
        const status =
          typeof req.query.status === 'string' ? req.query.status : undefined;
        const search =
          typeof req.query.q === 'string' ? req.query.q.slice(0, 120) : undefined;
        const limitRaw =
          typeof req.query.limit === 'string'
            ? parsePositiveInt(req.query.limit)
            : null;

        const records = await listRecordsForUser(dbUser.id, {
          collectionId,
          status,
          search,
          limit: limitRaw ?? 150,
        });

        res.json({ records });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al obtener registros';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/records',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const collectionId = Number(req.body?.collectionId);
        if (!Number.isInteger(collectionId) || collectionId <= 0) {
          res
            .status(400)
            .json({ error: 'Debes seleccionar una colección válida' });
          return;
        }
        const recordKey = String(req.body?.recordKey ?? '')
          .trim()
          .slice(0, 160);
        if (!recordKey) {
          res
            .status(400)
            .json({ error: 'La clave o título del registro es obligatorio' });
          return;
        }
        const rawStatus = String(req.body?.status ?? 'active');
        const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'active';
        const payload =
          req.body?.payload &&
          typeof req.body.payload === 'object' &&
          !Array.isArray(req.body.payload)
            ? (req.body.payload as Record<string, unknown>)
            : {};
        const tags = parseTags(req.body?.tags);
        const sourceUrl = sanitizeHttpUrl(req.body?.sourceUrl);

        const created = await createRecordForUser(dbUser.id, {
          collectionId,
          recordKey,
          status,
          payload,
          tags,
          sourceUrl,
        });

        if (!created) {
          res.status(404).json({ error: 'Colección destino no encontrada' });
          return;
        }

        res.status(201).json({ record: created });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al crear el registro';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/records/bulk',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const collectionId = Number(req.body?.collectionId);
        if (!Number.isInteger(collectionId) || collectionId <= 0) {
          res.status(400).json({ error: 'Colección destino inválida' });
          return;
        }
        const rawItems = req.body?.records;
        if (!Array.isArray(rawItems) || rawItems.length === 0) {
          res
            .status(400)
            .json({ error: 'No se recibieron registros para importar' });
          return;
        }
        if (rawItems.length > 200) {
          res.status(400).json({
            error: 'El lote máximo permitido es de 200 registros por importación',
          });
          return;
        }

        const defaultSourceUrl = sanitizeHttpUrl(req.body?.sourceUrl);

        const normalized = rawItems.map((item, idx) => {
          const obj: Record<string, unknown> =
            item && typeof item === 'object' && !Array.isArray(item)
              ? (item as Record<string, unknown>)
              : { value: item };

          const keyCandidate =
            obj.recordKey ??
            obj.id ??
            obj.key ??
            obj.codigo ??
            obj.name ??
            obj.nombre ??
            obj.device_id ??
            `registro-${Date.now()}-${idx + 1}`;

          const rawStatus = String(obj.status ?? 'active');
          const status = ALLOWED_STATUSES.has(rawStatus) ? rawStatus : 'active';
          const payload =
            obj.payload &&
            typeof obj.payload === 'object' &&
            !Array.isArray(obj.payload)
              ? (obj.payload as Record<string, unknown>)
              : obj;

          return {
            recordKey:
              String(keyCandidate).trim().slice(0, 160) || `item-${idx + 1}`,
            status,
            payload,
            tags: parseTags(obj.tags),
            sourceUrl: sanitizeHttpUrl(obj.sourceUrl, defaultSourceUrl),
          };
        });

        const inserted = await bulkCreateRecordsForUser(
          dbUser.id,
          collectionId,
          normalized,
        );

        if (!inserted) {
          res.status(404).json({ error: 'Colección destino no encontrada' });
          return;
        }

        res
          .status(201)
          .json({ importedCount: inserted.length, records: inserted });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al importar el lote';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/records/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const recordId = parsePositiveInt(req.params.id);
        if (!recordId) {
          res.status(400).json({ error: 'ID de registro inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const updates: Parameters<typeof updateRecordForUser>[2] = {};

        if (req.body?.recordKey !== undefined) {
          const key = String(req.body.recordKey).trim().slice(0, 160);
          if (!key) {
            res.status(400).json({ error: 'La clave no puede estar vacía' });
            return;
          }
          updates.recordKey = key;
        }
        if (req.body?.status !== undefined) {
          const rawStatus = String(req.body.status);
          if (!ALLOWED_STATUSES.has(rawStatus)) {
            res.status(400).json({ error: 'Estado no válido' });
            return;
          }
          updates.status = rawStatus;
        }
        if (req.body?.payload !== undefined) {
          if (
            !req.body.payload ||
            typeof req.body.payload !== 'object' ||
            Array.isArray(req.body.payload)
          ) {
            res
              .status(400)
              .json({ error: 'El payload debe ser un objeto JSON' });
            return;
          }
          updates.payload = req.body.payload as Record<string, unknown>;
        }
        if (req.body?.tags !== undefined) {
          updates.tags = parseTags(req.body.tags);
        }
        if (req.body?.sourceUrl !== undefined) {
          updates.sourceUrl = sanitizeHttpUrl(req.body.sourceUrl);
        }

        const updated = await updateRecordForUser(dbUser.id, recordId, updates);
        if (!updated) {
          res.status(404).json({ error: 'Registro no encontrado' });
          return;
        }
        res.json({ record: updated });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al actualizar el registro';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/records/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const recordId = parsePositiveInt(req.params.id);
        if (!recordId) {
          res.status(400).json({ error: 'ID de registro inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteRecordForUser(dbUser.id, recordId);
        if (!deleted) {
          res.status(404).json({ error: 'Registro no encontrado' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar el registro';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/sources',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const sources = await listSourcesForUser(dbUser.id);
        res.json({ sources });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al obtener fuentes';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/sources',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const name = String(req.body?.name ?? '').trim().slice(0, 120);
        if (!name) {
          res
            .status(400)
            .json({ error: 'El nombre de la fuente es obligatorio' });
          return;
        }
        const rawUrl = String(req.body?.endpointUrl ?? '').trim();
        let endpointUrl: string;
        try {
          const parsed = new URL(rawUrl);
          if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
            res
              .status(400)
              .json({ error: 'Solo se permiten URLs HTTP o HTTPS' });
            return;
          }
          endpointUrl = parsed.toString().slice(0, 500);
        } catch {
          res.status(400).json({ error: 'La URL del endpoint no es válida' });
          return;
        }

        const rawType = String(req.body?.sourceType ?? 'web_portal');
        const sourceType = ALLOWED_SOURCE_TYPES.has(rawType)
          ? rawType
          : 'web_portal';
        const rawSyncStatus = String(req.body?.syncStatus ?? 'configured');
        const syncStatus = ALLOWED_SYNC_STATUSES.has(rawSyncStatus)
          ? rawSyncStatus
          : 'configured';
        const notes = String(req.body?.notes ?? '').trim().slice(0, 600);

        const created = await createSourceForUser(dbUser.id, {
          name,
          endpointUrl,
          sourceType,
          syncStatus,
          notes,
        });

        res.status(201).json({ source: created });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al crear la fuente';
        res.status(500).json({ error: message });
      }
    },
  );

  app.patch(
    '/api/sources/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const sourceId = parsePositiveInt(req.params.id);
        if (!sourceId) {
          res.status(400).json({ error: 'ID de fuente inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const updates: Parameters<typeof updateSourceForUser>[2] = {};

        if (req.body?.name !== undefined) {
          updates.name = String(req.body.name).trim().slice(0, 120);
        }
        if (req.body?.syncStatus !== undefined) {
          const s = String(req.body.syncStatus);
          if (ALLOWED_SYNC_STATUSES.has(s)) {
            updates.syncStatus = s;
          }
        }
        if (req.body?.notes !== undefined) {
          updates.notes = String(req.body.notes).trim().slice(0, 600);
        }
        if (req.body?.markSynced === true) {
          updates.markSynced = true;
          updates.syncStatus = 'synced';
        }

        const updated = await updateSourceForUser(dbUser.id, sourceId, updates);
        if (!updated) {
          res.status(404).json({ error: 'Fuente no encontrada' });
          return;
        }
        res.json({ source: updated });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al actualizar la fuente';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/sources/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const sourceId = parsePositiveInt(req.params.id);
        if (!sourceId) {
          res.status(400).json({ error: 'ID de fuente inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteSourceForUser(dbUser.id, sourceId);
        if (!deleted) {
          res.status(404).json({ error: 'Fuente no encontrada' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar la fuente';
        res.status(500).json({ error: message });
      }
    },
  );

  /* ---------- GitHub Auto-Folder Publication + Step-2 Vault Backup ---------- */

  app.get(
    '/api/github/publications',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const publications = await listGitHubPublicationsForUser(dbUser.id);
        res.json({ publications });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al listar publicaciones de GitHub';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/github/publish',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);

        const repoFullName = String(req.body?.repoFullName ?? '').trim();
        if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repoFullName)) {
          res.status(400).json({
            error:
              'El repositorio debe tener el formato usuario/repositorio (ej. sistemobile/nube-analisis).',
          });
          return;
        }
        const [owner, repo] = repoFullName.split('/');

        const branch = String(req.body?.branch ?? 'main').trim();
        if (!/^[a-zA-Z0-9_./-]{1,80}$/.test(branch)) {
          res.status(400).json({ error: 'Nombre de rama inválido' });
          return;
        }

        const analysisTitle =
          String(req.body?.analysisTitle ?? '').trim().slice(0, 120) ||
          'Análisis Sistemobile';

        const baseFolderRaw = String(
          req.body?.baseFolder ?? 'sistemobile-analisis',
        )
          .trim()
          .replace(/^\/+|\/+$/g, '');
        const safeBaseFolder =
          baseFolderRaw
            .split('/')
            .map((seg) => slugify(seg))
            .filter(Boolean)
            .join('/') || 'sistemobile-analisis';

        const collectionIdRaw = req.body?.collectionId;
        const collectionId =
          collectionIdRaw && Number(collectionIdRaw) > 0
            ? Number(collectionIdRaw)
            : null;

        const now = new Date();
        const stamp = now
          .toISOString()
          .replace(/[:.]/g, '-')
          .slice(0, 16);
        const titleSlug = slugify(analysisTitle);
        const autoFolderPath = `${safeBaseFolder}/${titleSlug}/${stamp}`;

        const snapshot = await getExportPayloadForPublication(
          dbUser.id,
          collectionId ?? undefined,
        );

        const activeCount = snapshot.records.filter(
          (r) => r.status === 'active',
        ).length;
        const pendingCount = snapshot.records.filter(
          (r) => r.status === 'pending',
        ).length;

        const analysisReport = {
          titulo: analysisTitle,
          repositorio: repoFullName,
          rama: branch,
          carpetaPublicacion: autoFolderPath,
          fechaPublicacion: now.toISOString(),
          origen: 'https://sistemobile.ai.studio/',
          resumen: {
            coleccionesIncluidas: snapshot.collections.length,
            totalRegistros: snapshot.records.length,
            registrosActivos: activeCount,
            registrosPendientes: pendingCount,
            fuentesVinculadas: snapshot.sources.length,
          },
          colecciones: snapshot.collections.map((c) => ({
            id: c.id,
            nombre: c.name,
            categoria: c.category,
            campos: c.schemaFields,
          })),
        };

        const generatedFiles = [
          {
            fileName: 'analisis-resumen.json',
            mimeType: 'application/json',
            contentText: JSON.stringify(analysisReport, null, 2),
          },
          {
            fileName: 'registros-datos.json',
            mimeType: 'application/json',
            contentText: JSON.stringify(snapshot.records, null, 2),
          },
          {
            fileName: 'README.md',
            mimeType: 'text/markdown',
            contentText: [
              `# ${analysisTitle}`,
              '',
              `- **Repositorio:** \`${repoFullName}\` (${branch})`,
              `- **Carpeta automática:** \`${autoFolderPath}\``,
              `- **Fecha de análisis:** ${now.toISOString()}`,
              `- **Colecciones incluidas:** ${snapshot.collections.length}`,
              `- **Registros analizados:** ${snapshot.records.length}`,
              '',
              '## Archivos incluidos',
              '- `analisis-resumen.json`: Resumen estructurado y métricas del análisis.',
              '- `registros-datos.json`: Respaldo completo de registros publicados.',
            ].join('\n'),
          },
        ];

        const githubTokenInput = String(req.body?.githubToken ?? '').trim();
        const effectiveGitHubToken =
          githubTokenInput || process.env['GITHUB_TOKEN']?.trim() || '';

        let publishMode: 'github_api' | 'cloud_bundle' = 'cloud_bundle';
        let remoteUrl = `https://github.com/${repoFullName}/tree/${branch}/${autoFolderPath}`;
        const filesManifest: PublishedFileEntry[] = [];

        if (effectiveGitHubToken) {
          publishMode = 'github_api';
          for (const file of generatedFiles) {
            const targetPath = `${autoFolderPath}/${file.fileName}`;
            const pushed = await pushFileToGitHubRepo({
              owner,
              repo,
              branch,
              filePath: targetPath,
              contentText: file.contentText,
              token: effectiveGitHubToken,
              commitMessage: `Sistemobile: publicar análisis ${analysisTitle} en ${autoFolderPath}`,
            });
            filesManifest.push({
              path: targetPath,
              sizeBytes: Buffer.byteLength(file.contentText, 'utf8'),
              sha: pushed.sha,
            });
          }
        } else {
          for (const file of generatedFiles) {
            filesManifest.push({
              path: `${autoFolderPath}/${file.fileName}`,
              sizeBytes: Buffer.byteLength(file.contentText, 'utf8'),
            });
          }
          remoteUrl = '';
        }

        // Step 2: Automatically create a backup folder inside the password-protected Vault
        const vaultFolderName = `${slugify(repo)}-${stamp}`;
        const vaultFolderPath = `/boveda/respaldos-github/${slugify(
          owner,
        )}/${vaultFolderName}`;

        const backupFiles = generatedFiles.map((file) => ({
          fileName: file.fileName,
          mimeType: file.mimeType,
          sizeBytes: Buffer.byteLength(file.contentText, 'utf8'),
          contentText: file.contentText,
          checksumSha256: crypto
            .createHash('sha256')
            .update(file.contentText)
            .digest('hex'),
        }));

        const { publication, vaultFolder } =
          await createGitHubPublicationWithVaultBackup(dbUser.id, {
            collectionId,
            repoFullName,
            branch,
            folderPath: autoFolderPath,
            analysisTitle,
            publishMode,
            remoteUrl,
            filesManifest,
            vaultFolderName,
            vaultFolderPath,
            backupFiles,
          });

        res.status(201).json({
          publication,
          vaultBackup: {
            folderId: vaultFolder.id,
            folderName: vaultFolder.name,
            folderPath: vaultFolder.folderPath,
            filesCount: backupFiles.length,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al publicar y respaldar el análisis';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/github/publications/:id',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const publicationId = parsePositiveInt(req.params.id);
        if (!publicationId) {
          res.status(400).json({ error: 'ID de publicación inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteGitHubPublicationForUser(
          dbUser.id,
          publicationId,
        );
        if (!deleted) {
          res.status(404).json({ error: 'Publicación no encontrada' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar la publicación';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/repo/manifest',
    requireAuth,
    (_req: AuthRequest, res: Response) => {
      try {
        const files = collectSafeWorkspaceRepoFiles();
        const totalBytes = files.reduce((acc, f) => acc + f.sizeBytes, 0);
        res.json({
          filesCount: files.length,
          totalBytes,
          files: files.map((f) => ({ path: f.path, sizeBytes: f.sizeBytes })),
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudo listar el manifiesto del repositorio';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/repo/bundle',
    requireAuth,
    (_req: AuthRequest, res: Response) => {
      try {
        const files = collectSafeWorkspaceRepoFiles();
        res.json({
          app: 'sistemobile DC 🔥',
          exportedAt: new Date().toISOString(),
          filesCount: files.length,
          files: files.map((f) => ({
            path: f.path,
            sizeBytes: f.sizeBytes,
            contentText: f.contentText,
          })),
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudo generar el paquete del repositorio';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/github/push-repo',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const repoFullName = String(req.body?.repoFullName ?? '').trim();
        if (!/^[a-zA-Z0-9_.-]+\/[a-zA-Z0-9_.-]+$/.test(repoFullName)) {
          res.status(400).json({
            error:
              'El repositorio debe tener el formato usuario/repositorio (ej. skner18/sistemobile-dc).',
          });
          return;
        }
        const [owner, repo] = repoFullName.split('/');

        const branch = String(req.body?.branch ?? 'main').trim() || 'main';
        if (!/^[a-zA-Z0-9_./-]{1,80}$/.test(branch)) {
          res.status(400).json({ error: 'Nombre de rama inválido.' });
          return;
        }

        const commitMessage =
          String(req.body?.commitMessage ?? '').trim().slice(0, 140) ||
          'feat: publicar plataforma sistemobile DC';
        const createIfMissing = Boolean(req.body?.createIfMissing);
        const isPrivate = req.body?.isPrivate !== false;

        const githubTokenInput = String(req.body?.githubToken ?? '').trim();
        const effectiveGitHubToken =
          githubTokenInput || process.env['GITHUB_TOKEN']?.trim() || '';

        if (!effectiveGitHubToken) {
          res.status(400).json({
            error:
              'Ingresa un Token Personal de GitHub (PAT con permiso repo) para subir el código fuente al repositorio.',
          });
          return;
        }

        const repoFiles = collectSafeWorkspaceRepoFiles();
        if (repoFiles.length === 0) {
          res.status(500).json({
            error: 'No se encontraron archivos fuente para subir.',
          });
          return;
        }

        const pushed = await pushFullRepoToGitHub({
          owner,
          repo,
          branch,
          commitMessage,
          token: effectiveGitHubToken,
          createIfMissing,
          isPrivate,
          files: repoFiles,
        });

        const stamp = new Date().toISOString().replace(/[:.]/g, '-').slice(0, 16);
        const vaultFolderName = `repo-${slugify(repo)}-${stamp}`;
        const vaultFolderPath = `/boveda/repositorios-github/${slugify(
          owner,
        )}/${vaultFolderName}`;

        const manifestJson = JSON.stringify(
          {
            repositorio: repoFullName,
            rama: branch,
            commitSha: pushed.commitSha,
            commitMessage,
            archivosSubidos: pushed.filesCount,
            fecha: new Date().toISOString(),
            archivos: repoFiles.map((f) => ({
              path: f.path,
              sizeBytes: f.sizeBytes,
            })),
          },
          null,
          2,
        );

        const keyBackupFiles = [
          {
            fileName: 'repo-manifest.json',
            mimeType: 'application/json',
            sizeBytes: Buffer.byteLength(manifestJson, 'utf8'),
            contentText: manifestJson,
            checksumSha256: crypto
              .createHash('sha256')
              .update(manifestJson)
              .digest('hex'),
          },
          ...repoFiles
            .filter((f) =>
              [
                'package.json',
                'server.ts',
                'src/App.tsx',
                'src/db/schema.ts',
                'metadata.json',
              ].includes(f.path),
            )
            .map((f) => ({
              fileName: f.path.replace(/\//g, '__'),
              mimeType: 'text/plain',
              sizeBytes: f.sizeBytes,
              contentText: f.contentText,
              checksumSha256: crypto
                .createHash('sha256')
                .update(f.contentText)
                .digest('hex'),
            })),
        ];

        const { publication, vaultFolder } =
          await createGitHubPublicationWithVaultBackup(dbUser.id, {
            collectionId: null,
            repoFullName,
            branch,
            folderPath: '/',
            analysisTitle: `Repositorio Completo (${pushed.filesCount} archivos)`,
            publishMode: 'github_api',
            remoteUrl: pushed.htmlUrl,
            filesManifest: repoFiles.map((f) => ({
              path: f.path,
              sizeBytes: f.sizeBytes,
              sha: pushed.commitSha,
            })),
            vaultFolderName,
            vaultFolderPath,
            backupFiles: keyBackupFiles,
          });

        res.status(201).json({
          pushed,
          publication,
          vaultBackup: {
            folderId: vaultFolder.id,
            folderPath: vaultFolder.folderPath,
          },
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al subir el repositorio a GitHub';
        res.status(502).json({ error: message });
      }
    },
  );

  app.post(
    '/api/app/publish-release',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const summary = await getWorkspaceSummary(dbUser.id);
        const publicUrl = sanitizeHttpUrl(
          req.body?.publicUrl,
          process.env['APP_URL'] || 'https://sistemobile.ai.studio/',
        );
        const releaseLabel =
          String(req.body?.releaseLabel ?? '').trim().slice(0, 80) ||
          `v1.0.${Date.now().toString().slice(-4)}`;
        const notes = String(req.body?.notes ?? '').trim().slice(0, 500);

        const saved = await ensureCollectionAndCreateRecord(dbUser.id, {
          collectionSlug: 'publicaciones-web-sistemobile',
          collectionName: 'Publicaciones Web',
          category: 'Despliegue',
          description:
            'Versiones publicadas de la aplicación sistemobile DC 🔥 con URL pública y estado en Cloud SQL.',
          sourceOrigin: publicUrl,
          schemaFields: [
            { name: 'releaseLabel', type: 'text', required: true },
            { name: 'publicUrl', type: 'text', required: true },
          ],
          recordKey: `REL-${releaseLabel}-${Date.now()}`,
          status: 'active',
          payload: {
            releaseLabel,
            publicUrl,
            notes: notes || 'Publicación web activa desde la barra de publicación.',
            collectionsCount: summary.collectionsCount,
            recordsCount: summary.recordsCount,
            publishedBy: dbUser.linkedAccount || dbUser.email,
            publishedAt: new Date().toISOString(),
          },
          tags: ['publish', 'web-release'],
          sourceUrl: publicUrl,
        });

        res.status(201).json({
          published: true,
          releaseLabel,
          publicUrl,
          record: saved.record,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'No se pudo registrar la publicación de la aplicación';
        res.status(500).json({ error: message });
      }
    },
  );

  /* ---------- Password-Protected Vault Routes ---------- */

  app.get(
    '/api/vault/status',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const envPasscode = process.env['VAULT_PASSCODE']?.trim() ?? '';
        if (envPasscode.length > 0) {
          res.json({ configured: true, envManaged: true });
          return;
        }
        const storedHash = await getVaultPasscodeHashForUser(dbUser.id);
        res.json({
          configured: storedHash.length > 0,
          envManaged: false,
        });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al verificar estado de la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/vault/setup',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const envPasscode = process.env['VAULT_PASSCODE']?.trim() ?? '';
        if (envPasscode.length > 0) {
          res.status(409).json({
            error:
              'La bóveda ya está configurada por el servidor mediante VAULT_PASSCODE.',
          });
          return;
        }
        const passcode = String(req.body?.passcode ?? '').trim();
        if (passcode.length < 4 || passcode.length > 64) {
          res.status(400).json({
            error: 'La contraseña de la bóveda debe tener entre 4 y 64 caracteres.',
          });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const hashed = hashPasscode(passcode);
        const claimed = await setVaultPasscodeHashOnceForUser(dbUser.id, hashed);
        if (!claimed) {
          res.status(409).json({
            error: 'La contraseña de la bóveda ya fue configurada previamente.',
          });
          return;
        }
        const vaultToken = issueVaultToken(req.user!.uid);
        res.status(201).json({ vaultToken });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al configurar la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/vault/unlock',
    requireAuth,
    async (req: AuthRequest, res: Response) => {
      try {
        const passcode = String(req.body?.passcode ?? '').trim();
        if (!passcode) {
          res.status(400).json({ error: 'Ingresa la contraseña de la bóveda.' });
          return;
        }

        const envPasscode = process.env['VAULT_PASSCODE']?.trim() ?? '';
        if (envPasscode.length > 0) {
          if (!verifyEnvPasscode(passcode, envPasscode)) {
            res.status(401).json({ error: 'Contraseña de bóveda incorrecta.' });
            return;
          }
          const vaultToken = issueVaultToken(req.user!.uid);
          res.json({ vaultToken });
          return;
        }

        const dbUser = await resolveDbUser(req);
        const storedHash = await getVaultPasscodeHashForUser(dbUser.id);
        if (!storedHash) {
          res.status(400).json({
            error: 'Aún no se ha definido una contraseña para esta bóveda.',
          });
          return;
        }

        if (!verifyPasscodeHash(passcode, storedHash)) {
          res.status(401).json({ error: 'Contraseña de bóveda incorrecta.' });
          return;
        }

        const vaultToken = issueVaultToken(req.user!.uid);
        res.json({ vaultToken });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al desbloquear la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/vault/change-passcode',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const envPasscode = process.env['VAULT_PASSCODE']?.trim() ?? '';
        if (envPasscode.length > 0) {
          res.status(409).json({
            error:
              'La clave está administrada por el entorno (VAULT_PASSCODE).',
          });
          return;
        }
        const newPasscode = String(req.body?.newPasscode ?? '').trim();
        if (newPasscode.length < 4 || newPasscode.length > 64) {
          res.status(400).json({
            error: 'La nueva contraseña debe tener entre 4 y 64 caracteres.',
          });
          return;
        }
        const dbUser = await resolveDbUser(req);
        await updateVaultPasscodeHashForUser(
          dbUser.id,
          hashPasscode(newPasscode),
        );
        res.json({ updated: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al actualizar la contraseña de la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/vault/folders',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const folders = await listVaultFoldersForUser(dbUser.id);
        res.json({ folders });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al cargar carpetas de la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/vault/folders',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const name = String(req.body?.name ?? '').trim().slice(0, 100);
        if (!name) {
          res
            .status(400)
            .json({ error: 'El nombre de la carpeta es obligatorio' });
          return;
        }
        const folderPath = `/boveda/${slugify(name)}`;
        const created = await createVaultFolderForUser(dbUser.id, {
          name,
          folderPath,
          purpose: 'manual',
        });
        res.status(201).json({ folder: created });
      } catch (error) {
        const message =
          error instanceof Error ? error.message : 'Error al crear la carpeta';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/vault/folders/:id',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const folderId = parsePositiveInt(req.params.id);
        if (!folderId) {
          res.status(400).json({ error: 'ID de carpeta inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteVaultFolderForUser(dbUser.id, folderId);
        if (!deleted) {
          res.status(404).json({ error: 'Carpeta no encontrada' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar la carpeta';
        res.status(500).json({ error: message });
      }
    },
  );

  app.get(
    '/api/vault/files',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const folderIdRaw =
          typeof req.query.folderId === 'string'
            ? req.query.folderId
            : undefined;
        const folderId = folderIdRaw
          ? parsePositiveInt(folderIdRaw) ?? undefined
          : undefined;

        const files = await listVaultFilesForFolder(dbUser.id, folderId);
        res.json({ files });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al cargar archivos de la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.post(
    '/api/vault/files',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const dbUser = await resolveDbUser(req);
        const folderId = Number(req.body?.folderId);
        if (!Number.isInteger(folderId) || folderId <= 0) {
          res.status(400).json({ error: 'Carpeta destino inválida' });
          return;
        }
        const fileName = String(req.body?.fileName ?? '').trim().slice(0, 140);
        if (!fileName) {
          res.status(400).json({ error: 'El nombre del archivo es obligatorio' });
          return;
        }
        const contentText = String(req.body?.contentText ?? '').slice(0, 800_000);
        const mimeType =
          String(req.body?.mimeType ?? 'text/plain').trim().slice(0, 80) ||
          'text/plain';
        const checksumSha256 = crypto
          .createHash('sha256')
          .update(contentText)
          .digest('hex');

        const created = await createVaultFileForUser(dbUser.id, {
          folderId,
          fileName,
          mimeType,
          sizeBytes: Buffer.byteLength(contentText, 'utf8'),
          contentText,
          checksumSha256,
          sourceRepo: String(req.body?.sourceRepo ?? '').trim().slice(0, 160),
        });

        if (!created) {
          res.status(404).json({ error: 'Carpeta destino no encontrada' });
          return;
        }
        res.status(201).json({ file: created });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al guardar archivo en la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  app.delete(
    '/api/vault/files/:id',
    requireAuth,
    requireVaultUnlock,
    async (req: AuthRequest, res: Response) => {
      try {
        const fileId = parsePositiveInt(req.params.id);
        if (!fileId) {
          res.status(400).json({ error: 'ID de archivo inválido' });
          return;
        }
        const dbUser = await resolveDbUser(req);
        const deleted = await deleteVaultFileForUser(dbUser.id, fileId);
        if (!deleted) {
          res.status(404).json({ error: 'Archivo no encontrado' });
          return;
        }
        res.json({ deleted: true });
      } catch (error) {
        const message =
          error instanceof Error
            ? error.message
            : 'Error al eliminar archivo de la bóveda';
        res.status(500).json({ error: message });
      }
    },
  );

  if (process.env.NODE_ENV !== 'production') {
    const vite = await createViteServer({
      server: { middlewareMode: true },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distPath = path.resolve(__dirname, 'dist');
    app.use(express.static(distPath));
    app.get('*', (_req: Request, res: Response) => {
      res.sendFile(path.join(distPath, 'index.html'));
    });
  }

  const port = Number(process.env.PORT ?? 3000);
  app.listen(port, '0.0.0.0', () => {
    console.log(
      `Sistemobile Data Cloud server listening on http://0.0.0.0:${port}`,
    );
  });
}

startServer().catch((err) => {
  console.error('Failed to start server:', err);
  process.exit(1);
});
