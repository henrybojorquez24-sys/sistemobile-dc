import { useCallback, useEffect, useState, type FormEvent } from 'react';
import {
  Check,
  CheckCircle2,
  ChevronRight,
  Copy,
  Download,
  ExternalLink,
  FileCode2,
  FolderGit2,
  GitBranch,
  Globe,
  History,
  Link2,
  Lock,
  MessageSquare,
  Rocket,
  Share2,
  Sparkles,
  Users,
  X,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  GitHubPublication,
  StudioAttachment,
  StudioChatMessage,
  StudioModelId,
  WorkspaceSummary,
} from '../types/cloud.ts';
import { StudioComposer } from './StudioComposer.tsx';

export type PublishDrawerTab =
  | 'charlar'
  | 'compartir'
  | 'publicar'
  | 'versiones'
  | 'github';

interface RepoManifestFile {
  path: string;
  sizeBytes: number;
}

interface PublishStudioDrawerProps {
  open: boolean;
  activeTab: PublishDrawerTab;
  onTabChange: (tab: PublishDrawerTab) => void;
  onClose: () => void;
  summary: WorkspaceSummary;
  userEmail: string;
  linkedAccount: string;
  onWorkspaceChanged: () => Promise<void>;
  onOpenFullVault: () => void;
  onOpenFullSystemStudio: () => void;
  studioMessages: StudioChatMessage[];
  studioPrompt: string;
  onStudioPromptChange: (value: string) => void;
  studioModel: StudioModelId;
  onStudioModelChange: (model: StudioModelId) => void;
  studioAttachments: StudioAttachment[];
  onAddStudioAttachment: (att: StudioAttachment) => void;
  onRemoveStudioAttachment: (id: string) => void;
  onSubmitStudioPrompt: () => Promise<void>;
  studioSubmitting: boolean;
  studioError: string | null;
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

export function PublishStudioDrawer({
  open,
  activeTab,
  onTabChange,
  onClose,
  summary,
  userEmail,
  linkedAccount,
  onWorkspaceChanged,
  onOpenFullVault,
  onOpenFullSystemStudio,
  studioMessages,
  studioPrompt,
  onStudioPromptChange,
  studioModel,
  onStudioModelChange,
  studioAttachments,
  onAddStudioAttachment,
  onRemoveStudioAttachment,
  onSubmitStudioPrompt,
  studioSubmitting,
  studioError,
}: PublishStudioDrawerProps) {
  const [copiedUrl, setCopiedUrl] = useState(false);
  const [shareNote, setShareNote] = useState<string | null>(null);

  // Publish App state
  const [releaseLabel, setReleaseLabel] = useState('v1.0.0');
  const [publishingApp, setPublishingApp] = useState(false);
  const [publishedRelease, setPublishedRelease] = useState<{
    releaseLabel: string;
    publicUrl: string;
  } | null>(null);
  const [publishAppError, setPublishAppError] = useState<string | null>(null);

  // Repo manifest & GitHub push state
  const [manifestFiles, setManifestFiles] = useState<RepoManifestFile[]>([]);
  const [manifestBytes, setManifestBytes] = useState(0);
  const [showFileList, setShowFileList] = useState(false);
  const [publications, setPublications] = useState<GitHubPublication[]>([]);

  const [repoFullName, setRepoFullName] = useState(
    'henrybojorquez24-sys/sistemobile-dc',
  );
  const [branch, setBranch] = useState('main');
  const [commitMessage, setCommitMessage] = useState(
    'feat: publicar plataforma sistemobile DC',
  );
  const [createIfMissing, setCreateIfMissing] = useState(true);
  const [isPrivateRepo, setIsPrivateRepo] = useState(false);
  const [githubToken, setGithubToken] = useState('');
  const [pushingRepo, setPushingRepo] = useState(false);
  const [pushRepoError, setPushRepoError] = useState<string | null>(null);
  const [pushRepoResult, setPushRepoResult] = useState<{
    htmlUrl: string;
    filesCount: number;
    commitSha: string;
    vaultFolderPath: string;
  } | null>(null);
  const [downloadingBundle, setDownloadingBundle] = useState(false);

  const appOrigin =
    typeof window !== 'undefined'
      ? window.location.origin
      : 'https://sistemobile.ai.studio';

  const loadRepoAndVersions = useCallback(async () => {
    try {
      const [manifestRes, pubsRes] = await Promise.all([
        authFetch('/api/repo/manifest'),
        authFetch('/api/github/publications'),
      ]);
      if (manifestRes.ok) {
        const mData = (await manifestRes.json()) as {
          files?: RepoManifestFile[];
          totalBytes?: number;
        };
        setManifestFiles(mData.files ?? []);
        setManifestBytes(mData.totalBytes ?? 0);
      }
      if (pubsRes.ok) {
        const pData = (await pubsRes.json()) as {
          publications?: GitHubPublication[];
        };
        setPublications(pData.publications ?? []);
      }
    } catch {
      // Handled gracefully
    }
  }, []);

  useEffect(() => {
    if (open) {
      void loadRepoAndVersions();
    }
  }, [open, loadRepoAndVersions]);

  if (!open) return null;

  const handleCopyPublicUrl = async () => {
    try {
      await navigator.clipboard.writeText(appOrigin);
      setCopiedUrl(true);
      setTimeout(() => setCopiedUrl(false), 1800);
    } catch {
      setShareNote('Copia la URL manualmente desde la barra.');
    }
  };

  const handleNativeShare = async () => {
    setShareNote(null);
    if (navigator.share) {
      try {
        await navigator.share({
          title: 'sistemobile DC 🔥',
          text: 'Plataforma Cloud SQL y Estudio del Sistema sistemobile DC',
          url: appOrigin,
        });
        return;
      } catch {
        // Fallback to copy
      }
    }
    await handleCopyPublicUrl();
    setShareNote('Enlace copiado al portapapeles.');
  };

  const handlePublishWebApp = async () => {
    setPublishingApp(true);
    setPublishAppError(null);
    try {
      const res = await authFetch('/api/app/publish-release', {
        method: 'POST',
        body: JSON.stringify({
          releaseLabel: releaseLabel.trim() || 'v1.0.0',
          publicUrl: appOrigin,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        releaseLabel?: string;
        publicUrl?: string;
      };
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo publicar la aplicación.');
      }
      setPublishedRelease({
        releaseLabel: data.releaseLabel ?? releaseLabel,
        publicUrl: data.publicUrl ?? appOrigin,
      });
      await onWorkspaceChanged();
    } catch (err) {
      setPublishAppError(
        err instanceof Error
          ? err.message
          : 'Error al publicar la aplicación.',
      );
    } finally {
      setPublishingApp(false);
    }
  };

  const handlePushRepositoryToGitHub = async (e: FormEvent) => {
    e.preventDefault();
    setPushingRepo(true);
    setPushRepoError(null);
    setPushRepoResult(null);

    try {
      const res = await authFetch('/api/github/push-repo', {
        method: 'POST',
        body: JSON.stringify({
          repoFullName: repoFullName.trim(),
          branch: branch.trim() || 'main',
          commitMessage:
            commitMessage.trim() || 'feat: publicar plataforma sistemobile DC',
          createIfMissing,
          isPrivate: isPrivateRepo,
          githubToken: githubToken.trim(),
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        pushed?: {
          htmlUrl: string;
          filesCount: number;
          commitSha: string;
        };
        vaultBackup?: {
          folderPath: string;
        };
      };
      if (!res.ok || !data.pushed) {
        throw new Error(
          data.error || 'No se pudo subir el repositorio a GitHub.',
        );
      }

      setPushRepoResult({
        htmlUrl: data.pushed.htmlUrl,
        filesCount: data.pushed.filesCount,
        commitSha: data.pushed.commitSha,
        vaultFolderPath: data.vaultBackup?.folderPath ?? '',
      });
      setGithubToken('');
      await loadRepoAndVersions();
      await onWorkspaceChanged();
    } catch (err) {
      setPushRepoError(
        err instanceof Error
          ? err.message
          : 'Error al subir el repositorio a GitHub.',
      );
    } finally {
      setPushingRepo(false);
    }
  };

  const handleDownloadSourceBundle = async () => {
    setDownloadingBundle(true);
    setPushRepoError(null);
    try {
      const res = await authFetch('/api/repo/bundle');
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo descargar el código fuente.');
      }
      const blob = new Blob([JSON.stringify(data, null, 2)], {
        type: 'application/json;charset=utf-8',
      });
      const url = URL.createObjectURL(blob);
      const link = document.createElement('a');
      link.href = url;
      link.download = `sistemobile-dc-repo-${new Date().toISOString().slice(0, 10)}.json`;
      link.click();
      URL.revokeObjectURL(url);
    } catch (err) {
      setPushRepoError(
        err instanceof Error
          ? err.message
          : 'No se pudo exportar el paquete fuente.',
      );
    } finally {
      setDownloadingBundle(false);
    }
  };

  const tabs: Array<{ id: PublishDrawerTab; label: string; dot?: boolean }> = [
    { id: 'charlar', label: 'Charlar' },
    { id: 'compartir', label: 'Compartir' },
    { id: 'publicar', label: 'Publicar', dot: true },
    { id: 'versiones', label: 'Versiones' },
    { id: 'github', label: 'GitHub' },
  ];

  return (
    <div className="fixed inset-0 z-50 flex justify-end">
      {/* Backdrop */}
      <div
        className="fixed inset-0 bg-black/60 backdrop-blur-[1px]"
        onClick={onClose}
      />

      {/* Right Panel */}
      <aside
        aria-label="Panel de publicación y GitHub"
        className="relative z-10 w-full max-w-md bg-[#010409] border-l border-[#30363d] h-full flex flex-col shadow-2xl"
      >
        {/* Top Action Bar matching screenshot */}
        <div className="px-3 py-2.5 border-b border-[#30363d] bg-[#0d1117] flex items-center justify-between gap-1.5 shrink-0">
          <div className="flex items-center gap-1 overflow-x-auto no-scrollbar">
            {tabs.map((tab) => {
              const active = activeTab === tab.id;
              return (
                <button
                  key={tab.id}
                  type="button"
                  onClick={() => onTabChange(tab.id)}
                  className={`inline-flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-medium transition-colors whitespace-nowrap cursor-pointer ${
                    active
                      ? 'bg-[#21262d] text-white border border-[#30363d]'
                      : 'text-[#8b949e] hover:text-white hover:bg-[#161b22] border border-transparent'
                  }`}
                >
                  {tab.dot && (
                    <span
                      className={`w-1.5 h-1.5 rounded-full ${
                        publishedRelease ? 'bg-[#3fb950]' : 'bg-[#58a6ff]'
                      }`}
                    />
                  )}
                  <span>{tab.label}</span>
                </button>
              );
            })}
          </div>

          <div className="flex items-center gap-0.5 shrink-0">
            <button
              type="button"
              onClick={onClose}
              aria-label="Contraer panel"
              className="p-1.5 text-[#8b949e] hover:text-white rounded-md hover:bg-[#21262d] cursor-pointer"
            >
              <ChevronRight className="w-4 h-4" />
            </button>
            <button
              type="button"
              onClick={onClose}
              aria-label="Cerrar panel"
              className="p-1.5 text-[#8b949e] hover:text-white rounded-md hover:bg-[#21262d] cursor-pointer"
            >
              <X className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Panel Body */}
        <div className="flex-1 min-h-0 overflow-y-auto p-5 space-y-5">
          {/* TAB: PUBLICAR */}
          {activeTab === 'publicar' && (
            <div className="space-y-5">
              <div className="text-center space-y-1 pt-2">
                <h2 className="font-display text-lg font-bold text-white">
                  ¿Cómo funciona la publicación?
                </h2>
                <p className="text-xs text-[#8b949e]">
                  Publica la aplicación web y habilita su enlace público de acceso.
                </p>
              </div>

              {/* App Preview Card with iridescent border highlight */}
              <div className="p-[1px] rounded-2xl bg-gradient-to-r from-[#f85149]/60 via-[#58a6ff]/70 to-[#3fb950]/60 shadow-lg">
                <div className="bg-[#0d1117] rounded-[15px] p-5 space-y-3 text-center">
                  <div className="inline-flex items-center px-3 py-1 rounded-md bg-[#21262d] border border-[#30363d] text-[11px] font-medium text-[#f0f6fc]">
                    Tu aplicación
                  </div>
                  <div className="flex flex-col items-center gap-2 py-2">
                    <div className="w-11 h-11 rounded-full bg-[#161b22] border border-[#30363d] flex items-center justify-center">
                      <Globe className="w-5 h-5 text-[#58a6ff]" />
                    </div>
                    <p className="font-display text-xl font-extrabold text-white tracking-tight">
                      sistemobile DC 🔥
                    </p>
                    <p className="font-mono text-[11px] text-[#8b949e] truncate max-w-full">
                      {appOrigin}
                    </p>
                  </div>
                </div>
              </div>

              {/* Three info rows matching screenshot */}
              <ul className="space-y-3.5 text-xs text-[#f0f6fc] px-1">
                <li className="flex items-start gap-3">
                  <Users className="w-4 h-4 text-[#8b949e] shrink-0 mt-0.5" />
                  <span className="leading-relaxed text-[#c9d1d9]">
                    Hasta 100 usuarios autorizados podrán iniciar sesión en tu aplicación.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Lock className="w-4 h-4 text-[#8b949e] shrink-0 mt-0.5" />
                  <span className="leading-relaxed text-[#c9d1d9]">
                    El historial del estudio, claves API y el respaldo de la bóveda permanecerán privados.
                  </span>
                </li>
                <li className="flex items-start gap-3">
                  <Link2 className="w-4 h-4 text-[#8b949e] shrink-0 mt-0.5" />
                  <span className="leading-relaxed text-[#c9d1d9]">
                    Tu aplicación será accesible a través de una URL pública en Cloud Run.
                  </span>
                </li>
              </ul>

              {publishAppError && (
                <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72]">
                  {publishAppError}
                </div>
              )}

              {publishedRelease && (
                <div className="p-4 rounded-xl bg-[#238636]/15 border border-[#2ea043]/40 space-y-2.5">
                  <div className="flex items-center gap-2 text-xs font-semibold text-[#3fb950]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      Aplicación publicada ({publishedRelease.releaseLabel})
                    </span>
                  </div>
                  <div className="flex items-center justify-between gap-2 px-3 py-2 rounded-lg bg-[#0d1117] border border-[#30363d]">
                    <span className="font-mono text-[11px] text-[#a5d6ff] truncate">
                      {publishedRelease.publicUrl}
                    </span>
                    <button
                      type="button"
                      onClick={() => void handleCopyPublicUrl()}
                      className="inline-flex items-center gap-1 text-[11px] text-white hover:text-[#58a6ff] shrink-0 cursor-pointer"
                    >
                      {copiedUrl ? (
                        <>
                          <Check className="w-3 h-3 text-[#3fb950]" />
                          <span>Copiada</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3 h-3" />
                          <span>Copiar</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              )}

              <div className="space-y-2.5 pt-1">
                <div>
                  <label className="block text-[11px] font-medium text-[#8b949e] mb-1">
                    Etiqueta de lanzamiento
                  </label>
                  <input
                    type="text"
                    value={releaseLabel}
                    onChange={(e) => setReleaseLabel(e.target.value)}
                    placeholder="v1.0.0"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                  />
                </div>

                <button
                  type="button"
                  onClick={() => void handlePublishWebApp()}
                  disabled={publishingApp}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-sm font-semibold text-[#0d1117] bg-[#f0f6fc] hover:bg-white rounded-xl disabled:opacity-60 transition-colors cursor-pointer"
                >
                  <Rocket className="w-4 h-4" />
                  <span>
                    {publishingApp
                      ? 'Publicando versión...'
                      : publishedRelease
                        ? 'Publicar actualización'
                        : 'Comience'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => onTabChange('github')}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-xl hover:bg-[#21262d] cursor-pointer"
                >
                  <GitBranch className="w-3.5 h-3.5 text-[#58a6ff]" />
                  <span>Subir código fuente a GitHub</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB: GITHUB REPO UPLOAD */}
          {activeTab === 'github' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <FolderGit2 className="w-4 h-4 text-[#58a6ff]" />
                  <span>Subir repositorio a GitHub</span>
                </h2>
                <p className="text-xs text-[#8b949e] leading-relaxed">
                  Envía todo el código fuente de <span className="text-white font-semibold">sistemobile DC 🔥</span> a tu repositorio en GitHub y guarda respaldo automático en tu Bóveda.
                </p>
              </div>

              {/* Repo Inventory Summary */}
              <div className="p-3.5 rounded-xl bg-[#161b22] border border-[#30363d] space-y-2">
                <div className="flex items-center justify-between gap-2 text-xs">
                  <span className="text-[#f0f6fc] font-medium flex items-center gap-1.5">
                    <FileCode2 className="w-3.5 h-3.5 text-[#3fb950]" />
                    <span>
                      {manifestFiles.length} archivos fuente preparados
                    </span>
                  </span>
                  <span className="font-mono text-[11px] text-[#8b949e] tabular-nums">
                    {formatBytes(manifestBytes)}
                  </span>
                </div>

                <button
                  type="button"
                  onClick={() => setShowFileList((prev) => !prev)}
                  className="text-[11px] text-[#58a6ff] hover:underline cursor-pointer"
                >
                  {showFileList
                    ? 'Ocultar lista de archivos'
                    : 'Ver archivos incluidos (.ts, .tsx, server.ts...)'}
                </button>

                {showFileList && manifestFiles.length > 0 && (
                  <div className="max-h-40 overflow-y-auto border-t border-[#30363d] pt-2 space-y-1">
                    {manifestFiles.map((f) => (
                      <div
                        key={f.path}
                        className="flex items-center justify-between gap-2 text-[11px] font-mono"
                      >
                        <span className="text-[#a5d6ff] truncate">{f.path}</span>
                        <span className="text-[#8b949e] shrink-0">
                          {formatBytes(f.sizeBytes)}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              {pushRepoError && (
                <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72]">
                  {pushRepoError}
                </div>
              )}

              {pushRepoResult && (
                <div className="p-3.5 rounded-xl bg-[#238636]/15 border border-[#2ea043]/40 space-y-2 text-xs">
                  <div className="flex items-center gap-2 font-semibold text-[#3fb950]">
                    <CheckCircle2 className="w-4 h-4 shrink-0" />
                    <span>
                      {pushRepoResult.filesCount} archivos subidos a GitHub
                    </span>
                  </div>
                  <p className="font-mono text-[11px] text-[#f0f6fc] break-all">
                    Commit: {pushRepoResult.commitSha.slice(0, 10)}
                  </p>
                  {pushRepoResult.vaultFolderPath && (
                    <p className="font-mono text-[11px] text-[#8b949e] break-all">
                      Respaldo en bóveda: {pushRepoResult.vaultFolderPath}
                    </p>
                  )}
                  {safeRemoteHref(pushRepoResult.htmlUrl) && (
                    <a
                      href={safeRemoteHref(pushRepoResult.htmlUrl)!}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-[#58a6ff] hover:underline"
                    >
                      <span>Abrir repositorio en GitHub</span>
                      <ExternalLink className="w-3.5 h-3.5" />
                    </a>
                  )}
                </div>
              )}

              <form onSubmit={handlePushRepositoryToGitHub} className="space-y-3">
                <div>
                  <label className="block text-[11px] font-medium text-[#f0f6fc] mb-1">
                    Repositorio (usuario/nombre)
                  </label>
                  <input
                    type="text"
                    value={repoFullName}
                    onChange={(e) => setRepoFullName(e.target.value)}
                    placeholder="skner18/sistemobile-dc"
                    required
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                  />
                </div>

                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-[11px] font-medium text-[#f0f6fc] mb-1">
                      Rama
                    </label>
                    <input
                      type="text"
                      value={branch}
                      onChange={(e) => setBranch(e.target.value)}
                      placeholder="main"
                      required
                      className="w-full px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                    />
                  </div>
                  <div>
                    <label className="block text-[11px] font-medium text-[#f0f6fc] mb-1">
                      Visibilidad
                    </label>
                    <select
                      value={isPrivateRepo ? 'private' : 'public'}
                      onChange={(e) =>
                        setIsPrivateRepo(e.target.value === 'private')
                      }
                      className="w-full px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                    >
                      <option value="public">Público</option>
                      <option value="private">Privado</option>
                    </select>
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#f0f6fc] mb-1">
                    Mensaje del commit
                  </label>
                  <input
                    type="text"
                    value={commitMessage}
                    onChange={(e) => setCommitMessage(e.target.value)}
                    required
                    className="w-full px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                  />
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-[#f0f6fc] mb-1">
                    Token Personal de GitHub (permiso repo)
                  </label>
                  <input
                    type="password"
                    value={githubToken}
                    onChange={(e) => setGithubToken(e.target.value)}
                    placeholder="ghp_... (opcional si GITHUB_TOKEN está configurado)"
                    autoComplete="off"
                    className="w-full px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                  />
                </div>

                <label className="flex items-center gap-2 text-xs text-[#8b949e] cursor-pointer">
                  <input
                    type="checkbox"
                    checked={createIfMissing}
                    onChange={(e) => setCreateIfMissing(e.target.checked)}
                    className="rounded border-[#30363d] bg-[#0d1117]"
                  />
                  <span>Crear el repositorio en GitHub si aún no existe</span>
                </label>

                <button
                  type="submit"
                  disabled={pushingRepo}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-xl hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
                >
                  <GitBranch className="w-4 h-4" />
                  <span>
                    {pushingRepo
                      ? 'Subiendo archivos a GitHub...'
                      : 'Subir repositorio a GitHub'}
                  </span>
                </button>
              </form>

              <div className="pt-2 border-t border-[#30363d] flex flex-col gap-2">
                <button
                  type="button"
                  onClick={() => void handleDownloadSourceBundle()}
                  disabled={downloadingBundle}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg hover:bg-[#21262d] cursor-pointer"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>
                    {downloadingBundle
                      ? 'Generando paquete...'
                      : 'Descargar paquete fuente (.json)'}
                  </span>
                </button>

                <button
                  type="button"
                  onClick={() => {
                    onClose();
                    onOpenFullVault();
                  }}
                  className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-medium text-[#58a6ff] bg-[#0d1117] border border-[#30363d] rounded-lg hover:bg-[#161b22] cursor-pointer"
                >
                  <Lock className="w-3.5 h-3.5" />
                  <span>Abrir Bóveda y Carpetas GitHub (Clave 1618)</span>
                </button>
              </div>
            </div>
          )}

          {/* TAB: VERSIONES */}
          {activeTab === 'versiones' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <History className="w-4 h-4 text-[#58a6ff]" />
                  <span>Versiones y Respaldos</span>
                </h2>
                <span className="text-xs font-mono text-[#8b949e]">
                  {publications.length} entradas
                </span>
              </div>

              {publications.length === 0 ? (
                <div className="p-6 rounded-xl bg-[#161b22] border border-[#30363d] text-center space-y-2">
                  <p className="text-xs text-[#8b949e]">
                    Aún no hay publicaciones o subidas a GitHub registradas.
                  </p>
                  <button
                    type="button"
                    onClick={() => onTabChange('github')}
                    className="px-3 py-1.5 text-xs font-medium text-white bg-[#1f6feb] rounded-lg cursor-pointer"
                  >
                    Subir primer repositorio
                  </button>
                </div>
              ) : (
                <div className="space-y-2.5">
                  {publications.map((pub) => {
                    const href = safeRemoteHref(pub.remoteUrl);
                    return (
                      <div
                        key={pub.id}
                        className="p-3.5 rounded-xl bg-[#161b22] border border-[#30363d] space-y-1.5"
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-xs font-semibold text-white truncate">
                            {pub.analysisTitle}
                          </span>
                          <span className="text-[11px] font-mono text-[#8b949e] shrink-0">
                            {formatDateTime(pub.createdAt)}
                          </span>
                        </div>
                        <p className="text-[11px] font-mono text-[#a5d6ff] truncate">
                          {pub.repoFullName} ({pub.branch}) · {pub.folderPath}
                        </p>
                        <div className="flex items-center justify-between pt-1 text-[11px] text-[#8b949e]">
                          <span>{pub.filesManifest.length} archivos</span>
                          {href && (
                            <a
                              href={href}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-[#58a6ff] hover:underline"
                            >
                              <span>Ver en GitHub</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* TAB: COMPARTIR */}
          {activeTab === 'compartir' && (
            <div className="space-y-4">
              <div className="space-y-1">
                <h2 className="font-display text-base font-bold text-white flex items-center gap-2">
                  <Share2 className="w-4 h-4 text-[#58a6ff]" />
                  <span>Compartir aplicación</span>
                </h2>
                <p className="text-xs text-[#8b949e]">
                  Comparte el acceso a <span className="text-white font-semibold">sistemobile DC 🔥</span> y gestiona las cuentas vinculadas.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-[#161b22] border border-[#30363d] space-y-3">
                <p className="text-xs font-medium text-white">
                  Enlace público de la plataforma
                </p>
                <div className="flex items-center gap-2">
                  <input
                    type="text"
                    readOnly
                    value={appOrigin}
                    className="flex-1 px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#a5d6ff] rounded-lg"
                  />
                  <button
                    type="button"
                    onClick={() => void handleCopyPublicUrl()}
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-white bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer shrink-0"
                  >
                    {copiedUrl ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-[#3fb950]" />
                        <span>Copiado</span>
                      </>
                    ) : (
                      <>
                        <Copy className="w-3.5 h-3.5" />
                        <span>Copiar</span>
                      </>
                    )}
                  </button>
                </div>

                <button
                  type="button"
                  onClick={() => void handleNativeShare()}
                  className="w-full inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#1f6feb] rounded-lg hover:bg-[#388bfd] cursor-pointer"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Compartir enlace</span>
                </button>

                {shareNote && (
                  <p className="text-[11px] text-[#3fb950]">{shareNote}</p>
                )}
              </div>

              <div className="p-4 rounded-xl bg-[#161b22] border border-[#30363d] space-y-2 text-xs">
                <p className="font-semibold text-white">
                  Cuentas autorizadas en el perfil
                </p>
                <p className="font-mono text-[#a5d6ff]">{userEmail}</p>
                <p className="font-mono text-[#8b949e]">
                  msndigital: {linkedAccount || 'msn@msn.com, scaner18@msndigital.com'}
                </p>
                <p className="text-[11px] text-[#8b949e] pt-1">
                  Colecciones activas: {summary.collectionsCount} · Registros:{' '}
                  {summary.recordsCount}
                </p>
              </div>
            </div>
          )}

          {/* TAB: CHARLAR */}
          {activeTab === 'charlar' && (
            <div className="h-full flex flex-col justify-between gap-4">
              <div className="space-y-3">
                <div className="flex items-center justify-between">
                  <h2 className="font-display text-sm font-bold text-white flex items-center gap-1.5">
                    <MessageSquare className="w-4 h-4 text-[#58a6ff]" />
                    <span>Charlar con el Estudio</span>
                  </h2>
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenFullSystemStudio();
                    }}
                    className="text-[11px] text-[#58a6ff] hover:underline cursor-pointer"
                  >
                    Abrir vista completa
                  </button>
                </div>

                {studioError && (
                  <div className="p-2.5 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72]">
                    {studioError}
                  </div>
                )}

                {studioMessages.length === 0 ? (
                  <div className="p-5 rounded-xl bg-[#161b22] border border-[#30363d] text-xs text-[#8b949e] space-y-2">
                    <Sparkles className="w-4 h-4 text-[#58a6ff]" />
                    <p>
                      Pide cambios o mejoras para tu aplicación usando archivos locales, Google Drive o cámara.
                    </p>
                  </div>
                ) : (
                  <div className="space-y-2.5 max-h-[420px] overflow-y-auto pr-1">
                    {studioMessages.map((m) => (
                      <div
                        key={m.id}
                        className={`p-3 rounded-xl border text-xs ${
                          m.role === 'user'
                            ? 'bg-[#161b22] border-[#30363d] text-white'
                            : 'bg-[#0d1117] border-[#30363d] text-[#c9d1d9]'
                        }`}
                      >
                        <p className="font-semibold text-[11px] text-[#58a6ff] mb-1">
                          {m.role === 'user'
                            ? 'Tú'
                            : m.blueprint?.blueprintTitle || 'Estudio'}
                        </p>
                        <p className="whitespace-pre-wrap leading-relaxed">
                          {m.text}
                        </p>
                      </div>
                    ))}
                  </div>
                )}
              </div>

              <div className="pt-2 border-t border-[#30363d]">
                <StudioComposer
                  prompt={studioPrompt}
                  onPromptChange={onStudioPromptChange}
                  model={studioModel}
                  onModelChange={onStudioModelChange}
                  attachments={studioAttachments}
                  onAddAttachment={onAddStudioAttachment}
                  onRemoveAttachment={onRemoveStudioAttachment}
                  onSubmit={onSubmitStudioPrompt}
                  submitting={studioSubmitting}
                  variant="sidebar"
                />
              </div>
            </div>
          )}
        </div>
      </aside>
    </div>
  );
}
