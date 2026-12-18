import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  CheckCircle2,
  Download,
  ExternalLink,
  FileText,
  Folder,
  FolderGit2,
  FolderPlus,
  GitBranch,
  Info,
  KeyRound,
  Lock,
  Shield,
  Trash2,
  Unlock,
} from 'lucide-react';
import {
  ECOSYSTEM_PROJECTS,
  SYSTEM_PRIMARY_REPO,
} from '../data/ecosystemProjects.ts';
import { authFetch } from '../lib/firebase.ts';
import type {
  DataCollection,
  GitHubPublication,
  VaultFile,
  VaultFolder,
} from '../types/cloud.ts';

interface GitHubVaultPanelProps {
  collections: DataCollection[];
  onWorkspaceChanged: () => Promise<void>;
}

function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
  return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
}

function formatDateTime(iso: string): string {
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return '—';
  return date.toLocaleString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function safeRemoteHref(raw: string): string | null {
  if (!raw) return null;
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'https:' || parsed.protocol === 'http:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

export function GitHubVaultPanel({
  collections,
  onWorkspaceChanged,
}: GitHubVaultPanelProps) {
  // Step 1: GitHub auto-folder publish state
  const [repoFullName, setRepoFullName] = useState<string>(SYSTEM_PRIMARY_REPO.repo);
  const [branch, setBranch] = useState<string>(SYSTEM_PRIMARY_REPO.branch);
  const [baseFolder, setBaseFolder] = useState('sistemobile-analisis');
  const [analysisTitle, setAnalysisTitle] = useState('Análisis Sistemobile');
  const [collectionId, setCollectionId] = useState<string>('all');
  const [githubToken, setGithubToken] = useState('');
  const [publishing, setPublishing] = useState(false);
  const [publishResult, setPublishResult] = useState<{
    folderPath: string;
    vaultFolderPath: string;
    publishMode: string;
  } | null>(null);
  const [publishError, setPublishError] = useState<string | null>(null);
  const [publications, setPublications] = useState<GitHubPublication[]>([]);

  // Step 2: Protected Vault state (token kept ONLY in React memory)
  const [vaultConfigured, setVaultConfigured] = useState<boolean | null>(null);
  const [vaultEnvManaged, setVaultEnvManaged] = useState(false);
  const [vaultToken, setVaultToken] = useState<string | null>(null);
  const [passcodeInput, setPasscodeInput] = useState('');
  const [vaultAuthError, setVaultAuthError] = useState<string | null>(null);
  const [unlocking, setUnlocking] = useState(false);

  const [vaultFolders, setVaultFolders] = useState<VaultFolder[]>([]);
  const [selectedFolderId, setSelectedFolderId] = useState<number | null>(null);
  const [vaultFiles, setVaultFiles] = useState<VaultFile[]>([]);
  const [selectedFile, setSelectedFile] = useState<VaultFile | null>(null);
  const [newFolderName, setNewFolderName] = useState('');
  const [creatingFolder, setCreatingFolder] = useState(false);

  const loadPublicationsAndVaultStatus = useCallback(async () => {
    try {
      const [pubsRes, statusRes] = await Promise.all([
        authFetch('/api/github/publications'),
        authFetch('/api/vault/status'),
      ]);
      if (pubsRes.ok) {
        const pubsData = await pubsRes.json();
        setPublications(pubsData.publications ?? []);
      }
      if (statusRes.ok) {
        const statusData = await statusRes.json();
        setVaultConfigured(Boolean(statusData.configured));
        setVaultEnvManaged(Boolean(statusData.envManaged));
      }
    } catch {
      // Errors handled gracefully by section banners
    }
  }, []);

  const loadVaultContents = useCallback(
    async (token: string, folderId?: number | null) => {
      try {
        const foldersRes = await authFetch('/api/vault/folders', {
          headers: { 'X-Vault-Token': token },
        });
        if (foldersRes.status === 403) {
          setVaultToken(null);
          return;
        }
        if (foldersRes.ok) {
          const fData = await foldersRes.json();
          const list: VaultFolder[] = fData.folders ?? [];
          setVaultFolders(list);
          const targetFolderId =
            folderId !== undefined ? folderId : list[0]?.id ?? null;
          setSelectedFolderId(targetFolderId);

          const filesUrl = targetFolderId
            ? `/api/vault/files?folderId=${targetFolderId}`
            : '/api/vault/files';
          const filesRes = await authFetch(filesUrl, {
            headers: { 'X-Vault-Token': token },
          });
          if (filesRes.ok) {
            const filesData = await filesRes.json();
            const filesList: VaultFile[] = filesData.files ?? [];
            setVaultFiles(filesList);
            setSelectedFile(filesList[0] ?? null);
          }
        }
      } catch {
        setVaultAuthError('No se pudo cargar el contenido de la bóveda.');
      }
    },
    [],
  );

  useEffect(() => {
    void loadPublicationsAndVaultStatus();
  }, [loadPublicationsAndVaultStatus]);

  useEffect(() => {
    if (vaultToken) {
      void loadVaultContents(vaultToken, selectedFolderId);
    }
  }, [vaultToken, selectedFolderId, loadVaultContents]);

  const handlePublishAndBackup = async (e: FormEvent) => {
    e.preventDefault();
    setPublishing(true);
    setPublishError(null);
    setPublishResult(null);

    try {
      const res = await authFetch('/api/github/publish', {
        method: 'POST',
        body: JSON.stringify({
          repoFullName: repoFullName.trim(),
          branch: branch.trim() || 'main',
          baseFolder: baseFolder.trim() || 'sistemobile-analisis',
          analysisTitle: analysisTitle.trim() || 'Análisis Sistemobile',
          collectionId: collectionId === 'all' ? null : Number(collectionId),
          githubToken: githubToken.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo completar la publicación.');
      }

      setPublishResult({
        folderPath: data.publication.folderPath,
        vaultFolderPath: data.vaultBackup.folderPath,
        publishMode: data.publication.publishMode,
      });
      setGithubToken('');
      await loadPublicationsAndVaultStatus();
      await onWorkspaceChanged();
      if (vaultToken) {
        await loadVaultContents(vaultToken, data.vaultBackup.folderId);
      }
    } catch (err) {
      setPublishError(
        err instanceof Error ? err.message : 'Error al publicar en GitHub.',
      );
    } finally {
      setPublishing(false);
    }
  };

  const handleDeletePublication = async (id: number) => {
    try {
      const res = await authFetch(`/api/github/publications/${id}`, {
        method: 'DELETE',
      });
      if (res.ok) {
        await loadPublicationsAndVaultStatus();
        await onWorkspaceChanged();
      }
    } catch {
      // Ignore
    }
  };

  const handleSetupOrUnlockVault = async (e: FormEvent) => {
    e.preventDefault();
    if (!passcodeInput.trim()) {
      setVaultAuthError('Ingresa la contraseña para continuar.');
      return;
    }
    setUnlocking(true);
    setVaultAuthError(null);
    try {
      const endpoint = vaultConfigured ? '/api/vault/unlock' : '/api/vault/setup';
      const res = await authFetch(endpoint, {
        method: 'POST',
        body: JSON.stringify({ passcode: passcodeInput.trim() }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'Acceso denegado a la bóveda.');
      }
      setVaultConfigured(true);
      setVaultToken(data.vaultToken);
      setPasscodeInput('');
    } catch (err) {
      setVaultAuthError(
        err instanceof Error ? err.message : 'Error al validar contraseña.',
      );
    } finally {
      setUnlocking(false);
    }
  };

  const handleLockVault = () => {
    setVaultToken(null);
    setVaultFolders([]);
    setVaultFiles([]);
    setSelectedFile(null);
    setPasscodeInput('');
  };

  const handleCreateVaultFolder = async (e: FormEvent) => {
    e.preventDefault();
    if (!vaultToken || !newFolderName.trim()) return;
    setCreatingFolder(true);
    try {
      const res = await authFetch('/api/vault/folders', {
        method: 'POST',
        headers: { 'X-Vault-Token': vaultToken },
        body: JSON.stringify({ name: newFolderName.trim() }),
      });
      if (res.ok) {
        const data = await res.json();
        setNewFolderName('');
        await loadVaultContents(vaultToken, data.folder.id);
        await onWorkspaceChanged();
      }
    } finally {
      setCreatingFolder(false);
    }
  };

  const handleDeleteVaultFolder = async (folderId: number) => {
    if (!vaultToken) return;
    const res = await authFetch(`/api/vault/folders/${folderId}`, {
      method: 'DELETE',
      headers: { 'X-Vault-Token': vaultToken },
    });
    if (res.ok) {
      setSelectedFolderId(null);
      await loadVaultContents(vaultToken, null);
      await onWorkspaceChanged();
    }
  };

  const handleDeleteVaultFile = async (fileId: number) => {
    if (!vaultToken) return;
    const res = await authFetch(`/api/vault/files/${fileId}`, {
      method: 'DELETE',
      headers: { 'X-Vault-Token': vaultToken },
    });
    if (res.ok) {
      await loadVaultContents(vaultToken, selectedFolderId);
    }
  };

  const handleDownloadVaultFile = (file: VaultFile) => {
    const blob = new Blob([file.contentText], {
      type: `${file.mimeType};charset=utf-8`,
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = file.fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  const referenceRepoProjects = ECOSYSTEM_PROJECTS.filter((p) => Boolean(p.repo));
  const cloudGateProjects = ECOSYSTEM_PROJECTS.filter((p) => Boolean(p.isCloudGate));

  return (
    <div className="space-y-8">
      {/* 🗂 Repositorios / ☁️ Nube de datos */}
      <section className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-5">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#30363d]">
          <div>
            <h1 className="font-display text-xl font-bold text-white">
              🗂 Repositorios / ☁️ Nube de datos
            </h1>
            <p className="text-sm text-[#8b949e] mt-1">
              Repositorio principal de Sistemobile DC y directorio de repositorios externos de referencia del ecosistema.
            </p>
          </div>
          <span className="text-xs font-mono text-[#3fb950] px-2.5 py-1 rounded bg-[#238636]/20 border border-[#2ea043]/40 shrink-0 self-start md:self-auto">
            {SYSTEM_PRIMARY_REPO.status}
          </span>
        </div>

        {/* Sistemobile DC Primary Connected Repo */}
        <div className="p-4 rounded-xl bg-[#0d1117] border border-[#30363d] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
          <div className="space-y-1">
            <div className="flex flex-wrap items-center gap-2">
              <FolderGit2 className="w-4 h-4 text-[#58a6ff]" />
              <span className="font-display text-sm font-bold text-white">
                {SYSTEM_PRIMARY_REPO.name}
              </span>
              <span className="text-[10px] font-semibold text-[#3fb950] px-2 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                Conectado · rama {SYSTEM_PRIMARY_REPO.branch}
              </span>
            </div>
            <p className="text-xs font-mono text-[#a5d6ff]">
              {SYSTEM_PRIMARY_REPO.repo}
            </p>
          </div>

          <a
            href={SYSTEM_PRIMARY_REPO.url}
            target="_blank"
            rel="noopener noreferrer"
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#21262d] border border-[#30363d] rounded-lg hover:border-[#58a6ff] hover:bg-[#30363d] shrink-0 self-start sm:self-auto"
          >
            <span>Abrir en GitHub</span>
            <ExternalLink className="w-3.5 h-3.5" />
          </a>
        </div>

        {/* Reference Notice */}
        <div className="p-3.5 rounded-lg bg-[#1f6feb]/10 border border-[#58a6ff]/30 flex items-start gap-2.5 text-xs text-[#c9d1d9]">
          <Info className="w-4 h-4 text-[#58a6ff] shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Aclaración: Los repositorios listados en las tarjetas del ecosistema son{' '}
            <span className="text-white font-semibold">
              enlaces externos de referencia en GitHub
            </span>
            , no archivos subidos dentro de esta app. MSN Digital, Sistemobile, BIO-ADN (asset interno integrado), SCL Laboratorio AI, Sxcaner.company, GAMETA, GitHublack-sx y Studio Minomus no muestran repositorio aquí porque no tienen uno externo asignado.
          </p>
        </div>

        {/* Ecosystem Reference Repos Grid */}
        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
          {referenceRepoProjects.map((proj) => {
            const repoUrl = safeRemoteHref(`https://github.com/${proj.repo}`);
            const appUrl = safeRemoteHref(proj.url);
            return (
              <div
                key={proj.id}
                className="p-4 rounded-xl bg-[#0d1117] border border-[#30363d] space-y-2.5 flex flex-col justify-between"
              >
                <div className="space-y-1">
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-bold text-white truncate">
                      {proj.emoji} {proj.name}
                    </span>
                    <span className="text-[10px] font-mono text-[#a5d6ff] px-1.5 py-0.5 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/30 shrink-0">
                      {proj.category}
                    </span>
                  </div>
                  <p className="text-[11px] font-mono text-[#8b949e] truncate">
                    {proj.repo}
                  </p>
                  <span className="inline-block text-[10px] text-[#3fb950]">
                    Enlace externo de referencia · Publicado / Real
                  </span>
                </div>

                <div className="pt-2 border-t border-[#30363d] flex items-center justify-between gap-2 text-[11px]">
                  {appUrl && (
                    <a
                      href={appUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#58a6ff] hover:underline"
                    >
                      <span>App publicada</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                  {repoUrl && (
                    <a
                      href={repoUrl}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1 text-[#f0f6fc] hover:text-[#3fb950]"
                    >
                      <span>Ver repositorio</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              </div>
            );
          })}
        </div>

        {/* Cloud Gates in Catalog (SCL Laboratorio AI & Sxcaner.company) */}
        <div className="pt-4 border-t border-[#30363d] space-y-3">
          <div className="flex items-center justify-between gap-2">
            <h2 className="font-display text-sm font-bold text-white">
              Puertas publicadas en la nube (Catálogo del ecosistema)
            </h2>
            <span className="text-[10px] font-semibold text-[#3fb950] px-2 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
              Publicado
            </span>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-3 gap-3">
            {cloudGateProjects.map((gate) => {
              const primaryHref = safeRemoteHref(gate.url);
              const secondaryHref = gate.secondaryUrl
                ? safeRemoteHref(gate.secondaryUrl)
                : null;
              return (
                <div
                  key={gate.id}
                  className="p-4 rounded-xl bg-[#0d1117] border border-[#30363d] space-y-3 flex flex-col justify-between"
                >
                  <div className="space-y-1.5">
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-xs font-bold text-white">
                        {gate.emoji} {gate.name}
                      </span>
                      <span className="text-[10px] font-semibold text-[#3fb950] px-2 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40 shrink-0">
                        {gate.statusLabel}
                      </span>
                    </div>
                    <p className="text-xs text-[#8b949e] leading-relaxed">
                      {gate.description}
                    </p>
                    {gate.containedModules && (
                      <div className="flex flex-wrap gap-1 pt-1">
                        {gate.containedModules.map((mod) => {
                          const isDemoMod = mod
                            .toLowerCase()
                            .includes('pendiente');
                          return (
                            <span
                              key={mod}
                              className={`text-[10px] px-1.5 py-0.5 rounded border ${
                                isDemoMod
                                  ? 'text-[#d29922] bg-[#d29922]/15 border-[#d29922]/40 font-semibold'
                                  : 'text-[#c9d1d9] bg-[#161b22] border-[#30363d]'
                              }`}
                            >
                              {isDemoMod ? `${mod} · DEMO` : mod}
                            </span>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  <div className="pt-2 border-t border-[#30363d] flex flex-wrap items-center gap-3 text-[11px]">
                    {primaryHref && (
                      <a
                        href={primaryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#58a6ff] hover:underline font-medium"
                      >
                        <span>
                          {gate.primaryLabel || `Abrir ${gate.name}`}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                    {secondaryHref && (
                      <a
                        href={secondaryHref}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1 text-[#a5d6ff] hover:underline"
                      >
                        <span>
                          {gate.secondaryLabel || 'Abrir SCL en el editor'}
                        </span>
                        <ExternalLink className="w-3 h-3" />
                      </a>
                    )}
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      </section>

      {/* STEP 1: GitHub Auto-Folder Publisher */}
      <section className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-6">
        <div className="flex flex-col md:flex-row md:items-center justify-between gap-4 pb-4 border-b border-[#30363d]">
          <div>
            <h2 className="font-display text-xl font-bold text-white">
              01. Publicación en GitHub y Carpetas Automáticas
            </h2>
            <p className="text-sm text-[#8b949e] mt-1">
              Genera automáticamente la carpeta de publicación para GitHub y, en segundo paso, guarda la copia de seguridad del análisis dentro de una carpeta en la Bóveda protegida.
            </p>
          </div>
          <span className="text-xs font-mono text-[#8b949e] shrink-0">
            Paso 1 Publicar · Paso 2 Bóveda
          </span>
        </div>

        <form onSubmit={handlePublishAndBackup} className="space-y-4">
          {publishError && (
            <div className="p-3.5 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72]">
              {publishError}
            </div>
          )}

          {publishResult && (
            <div className="p-4 rounded-lg bg-[#238636]/15 border border-[#2ea043]/40 text-sm text-[#3fb950] space-y-1.5">
              <div className="flex items-center gap-2 font-semibold">
                <CheckCircle2 className="w-4 h-4 shrink-0" />
                <span>
                  Publicación completada y copia de seguridad guardada en la bóveda
                </span>
              </div>
              <p className="text-xs font-mono text-[#f0f6fc]">
                Paso 1 (Carpeta GitHub): {publishResult.folderPath} · Modo:{' '}
                {publishResult.publishMode === 'github_api'
                  ? 'Subido directo a GitHub'
                  : 'Paquete preparado en nube'}
              </p>
              <p className="text-xs font-mono text-[#f0f6fc]">
                Paso 2 (Carpeta Bóveda): {publishResult.vaultFolderPath}
              </p>
            </div>
          )}

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Repositorio destino (usuario/repo)
              </label>
              <input
                type="text"
                value={repoFullName}
                onChange={(e) => setRepoFullName(e.target.value)}
                placeholder="usuario/repositorio"
                required
                className="w-full px-3 py-2 text-sm font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Rama
              </label>
              <input
                type="text"
                value={branch}
                onChange={(e) => setBranch(e.target.value)}
                placeholder="main"
                required
                className="w-full px-3 py-2 text-sm font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Carpeta base automática
              </label>
              <input
                type="text"
                value={baseFolder}
                onChange={(e) => setBaseFolder(e.target.value)}
                placeholder="sistemobile-analisis"
                required
                className="w-full px-3 py-2 text-sm font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Título del análisis
              </label>
              <input
                type="text"
                value={analysisTitle}
                onChange={(e) => setAnalysisTitle(e.target.value)}
                placeholder="Análisis mensual de flota"
                required
                className="w-full px-3 py-2 text-sm bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Colección incluida
              </label>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(e.target.value)}
                className="w-full px-3 py-2 text-sm bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              >
                <option value="all">Todas las colecciones</option>
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name} ({c.recordCount})
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
                Token GitHub (opcional para push directo)
              </label>
              <input
                type="password"
                value={githubToken}
                onChange={(e) => setGithubToken(e.target.value)}
                placeholder="Opcional si ya existe GITHUB_TOKEN"
                autoComplete="off"
                className="w-full px-3 py-2 text-sm font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>
          </div>

          <div className="pt-2 flex flex-wrap items-center justify-between gap-4">
            <p className="text-xs text-[#8b949e]">
              Se generarán los archivos <span className="font-mono text-[#f0f6fc]">analisis-resumen.json</span>,{' '}
              <span className="font-mono text-[#f0f6fc]">registros-datos.json</span> y{' '}
              <span className="font-mono text-[#f0f6fc]">README.md</span> dentro de una subcarpeta con fecha.
            </p>
            <button
              type="submit"
              disabled={publishing}
              className="inline-flex items-center gap-2 px-5 py-2.5 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <GitBranch className="w-4 h-4" />
              <span>
                {publishing
                  ? 'Creando carpetas y respaldando...'
                  : 'Crear carpetas automáticas y publicar'}
              </span>
            </button>
          </div>
        </form>

        {/* Publications History Table */}
        {publications.length > 0 && (
          <div className="pt-4 border-t border-[#30363d]">
            <h2 className="text-sm font-semibold text-white mb-3">
              Historial de publicaciones y carpetas generadas
            </h2>
            <div className="overflow-x-auto border border-[#30363d] rounded-lg bg-[#0d1117]">
              <table className="w-full text-left border-collapse">
                <thead>
                  <tr className="border-b border-[#30363d] bg-[#161b22] text-xs font-medium text-[#8b949e]">
                    <th className="py-2.5 px-4">Análisis</th>
                    <th className="py-2.5 px-4">Repositorio / Carpeta</th>
                    <th className="py-2.5 px-4">Archivos</th>
                    <th className="py-2.5 px-4 text-right">Fecha</th>
                    <th className="py-2.5 px-4 text-right">Acciones</th>
                  </tr>
                </thead>
                <tbody className="divide-y divide-[#30363d] text-sm">
                  {publications.map((pub) => {
                    const href = safeRemoteHref(pub.remoteUrl);
                    return (
                      <tr key={pub.id} className="h-10 hover:bg-[#21262d]/60">
                        <td className="px-4 py-2 font-medium text-white text-xs">
                          {pub.analysisTitle}
                        </td>
                        <td className="px-4 py-2 font-mono text-xs text-[#8b949e]">
                          {pub.repoFullName} · {pub.folderPath}
                        </td>
                        <td className="px-4 py-2 text-xs text-[#8b949e] tabular-nums">
                          {pub.filesManifest.length} archivos
                        </td>
                        <td className="px-4 py-2 text-xs text-[#8b949e] text-right tabular-nums">
                          {formatDateTime(pub.createdAt)}
                        </td>
                        <td className="px-4 py-2 text-right whitespace-nowrap">
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#58a6ff] hover:text-[#79c0ff] mr-2"
                            >
                              <span>GitHub</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                          <button
                            type="button"
                            onClick={() => handleDeletePublication(pub.id)}
                            aria-label="Eliminar registro de publicación"
                            className="p-1 text-[#8b949e] hover:text-[#ff7b72] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </td>
                      </tr>
                    );
                  })}
                </tbody>
              </table>
            </div>
          </div>
        )}
      </section>

      {/* STEP 2: Password-Protected File Vault */}
      <section className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 pb-4 border-b border-[#30363d]">
          <div className="flex items-start gap-3">
            <Shield className="w-5 h-5 text-[#58a6ff] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                02. Bóveda de Respaldos Protegida
              </h2>
              <p className="text-sm text-[#8b949e] mt-0.5">
                Almacena automáticamente las copias de seguridad de cada análisis publicado. Requiere contraseña para explorar o descargar archivos.
              </p>
            </div>
          </div>

          {vaultToken && (
            <button
              type="button"
              onClick={handleLockVault}
              className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer self-start whitespace-nowrap"
            >
              <Lock className="w-3.5 h-3.5" />
              <span>Bloquear bóveda</span>
            </button>
          )}
        </div>

        {!vaultToken ? (
          <form
            onSubmit={handleSetupOrUnlockVault}
            className="max-w-md mx-auto py-8 space-y-4"
          >
            <div className="text-center space-y-1.5">
              <KeyRound className="w-7 h-7 text-[#8b949e] mx-auto" />
              <h3 className="font-display text-base font-semibold text-white">
                {vaultConfigured
                  ? 'Bóveda bloqueada'
                  : 'Configura la contraseña de tu bóveda'}
              </h3>
              <p className="text-xs text-[#8b949e]">
                {vaultConfigured
                  ? vaultEnvManaged
                    ? 'La contraseña se valida contra la clave de entorno del servidor.'
                    : 'Ingresa tu contraseña de bóveda para acceder a las carpetas de respaldo.'
                  : 'Define la contraseña de acceso (por ejemplo, tu clave numérica de 4+ dígitos) para proteger los respaldos.'}
              </p>
            </div>

            {vaultAuthError && (
              <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72]">
                {vaultAuthError}
              </div>
            )}

            <div className="flex items-center gap-2">
              <input
                type="password"
                value={passcodeInput}
                onChange={(e) => setPasscodeInput(e.target.value)}
                placeholder={
                  vaultConfigured
                    ? 'Contraseña de bóveda'
                    : 'Nueva contraseña (mín. 4 caracteres)'
                }
                autoComplete="off"
                required
                className="flex-1 px-3.5 py-2.5 text-sm font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
              <button
                type="submit"
                disabled={unlocking || vaultConfigured === null}
                className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer whitespace-nowrap"
              >
                <Unlock className="w-4 h-4" />
                <span>
                  {unlocking
                    ? 'Validando...'
                    : vaultConfigured
                      ? 'Abrir bóveda'
                      : 'Guardar y abrir'}
                </span>
              </button>
            </div>
          </form>
        ) : (
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
            {/* Folders Column */}
            <div className="lg:col-span-4 space-y-3">
              <form onSubmit={handleCreateVaultFolder} className="flex gap-2">
                <input
                  type="text"
                  value={newFolderName}
                  onChange={(e) => setNewFolderName(e.target.value)}
                  placeholder="Nueva carpeta en bóveda..."
                  className="flex-1 px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                />
                <button
                  type="submit"
                  disabled={creatingFolder}
                  aria-label="Crear carpeta en bóveda"
                  className="inline-flex items-center gap-1 px-3 py-2 text-xs font-medium text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer whitespace-nowrap"
                >
                  <FolderPlus className="w-3.5 h-3.5" />
                  <span>Crear</span>
                </button>
              </form>

              <div className="border border-[#30363d] bg-[#0d1117] rounded-lg divide-y divide-[#30363d]">
                {vaultFolders.length === 0 ? (
                  <div className="p-5 text-xs text-[#8b949e]">
                    La bóveda aún no tiene carpetas. Publica un análisis arriba para generar tu primer respaldo automático.
                  </div>
                ) : (
                  vaultFolders.map((folder) => {
                    const active = selectedFolderId === folder.id;
                    return (
                      <div
                        key={folder.id}
                        onClick={() => setSelectedFolderId(folder.id)}
                        className={`px-3.5 py-3 flex items-center justify-between gap-2 cursor-pointer transition-colors ${
                          active ? 'bg-[#1f6feb]/15' : 'hover:bg-[#21262d]/60'
                        }`}
                      >
                        <div className="flex items-center gap-2.5 min-w-0">
                          <Folder className="w-4 h-4 text-[#58a6ff] shrink-0" />
                          <div className="min-w-0">
                            <p className="text-xs font-semibold text-white truncate">
                              {folder.name}
                            </p>
                            <p className="text-[11px] font-mono text-[#8b949e] truncate">
                              {folder.folderPath}
                            </p>
                          </div>
                        </div>
                        <div className="flex items-center gap-2 shrink-0">
                          <span className="text-xs font-mono text-[#8b949e] tabular-nums">
                            {folder.fileCount}
                          </span>
                          <button
                            type="button"
                            onClick={(e) => {
                              e.stopPropagation();
                              void handleDeleteVaultFolder(folder.id);
                            }}
                            aria-label="Eliminar carpeta"
                            className="p-1 text-[#8b949e] hover:text-[#ff7b72] cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      </div>
                    );
                  })
                )}
              </div>
            </div>

            {/* Files & Preview Column */}
            <div className="lg:col-span-8 space-y-4">
              {vaultFiles.length === 0 ? (
                <div className="border border-[#30363d] bg-[#0d1117] rounded-lg p-8 text-center text-xs text-[#8b949e]">
                  Selecciona una carpeta con respaldos o publica un nuevo análisis en el Paso 1.
                </div>
              ) : (
                <>
                  <div className="border border-[#30363d] bg-[#0d1117] rounded-lg divide-y divide-[#30363d]">
                    {vaultFiles.map((file) => {
                      const active = selectedFile?.id === file.id;
                      return (
                        <div
                          key={file.id}
                          onClick={() => setSelectedFile(file)}
                          className={`px-4 py-2.5 flex items-center justify-between gap-3 cursor-pointer ${
                            active ? 'bg-[#1f6feb]/15' : 'hover:bg-[#21262d]/60'
                          }`}
                        >
                          <div className="flex items-center gap-2.5 min-w-0">
                            <FileText className="w-4 h-4 text-[#8b949e] shrink-0" />
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-medium text-white truncate">
                                {file.fileName}
                              </p>
                              <p className="text-[11px] text-[#8b949e] tabular-nums">
                                {formatBytes(file.sizeBytes)} · SHA-256{' '}
                                <span className="font-mono">
                                  {file.checksumSha256.slice(0, 12)}
                                </span>
                              </p>
                            </div>
                          </div>

                          <div
                            className="flex items-center gap-1.5 shrink-0"
                            onClick={(e) => e.stopPropagation()}
                          >
                            <button
                              type="button"
                              onClick={() => handleDownloadVaultFile(file)}
                              className="inline-flex items-center gap-1 px-2.5 py-1 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-md hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
                            >
                              <Download className="w-3 h-3" />
                              <span>Descargar</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteVaultFile(file.id)}
                              aria-label="Eliminar archivo"
                              className="p-1.5 text-[#8b949e] hover:text-[#ff7b72] cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>
                      );
                    })}
                  </div>

                  {selectedFile && (
                    <div>
                      <div className="flex items-center justify-between mb-1.5">
                        <span className="text-xs font-medium text-[#f0f6fc]">
                          Vista previa: {selectedFile.fileName}
                        </span>
                        <span className="text-xs text-[#8b949e] tabular-nums">
                          {formatDateTime(selectedFile.createdAt)}
                        </span>
                      </div>
                      <pre className="p-4 bg-[#010409] border border-[#30363d] text-[#a5d6ff] rounded-lg text-xs font-mono overflow-x-auto max-h-72">
                        {selectedFile.contentText}
                      </pre>
                    </div>
                  )}
                </>
              )}
            </div>
          </div>
        )}
      </section>
    </div>
  );
}
