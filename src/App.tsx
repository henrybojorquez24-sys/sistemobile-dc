import { useCallback, useEffect, useMemo, useState } from 'react';
import { onAuthStateChanged, type User } from 'firebase/auth';
import {
  AlertCircle,
  Archive,
  Camera,
  CheckCircle2,
  Clock,
  Database,
  Download,
  ExternalLink,
  FileCode2,
  FolderKanban,
  GitBranch,
  Globe,
  Image as ImageIcon,
  Laptop,
  LayoutDashboard,
  Lock,
  LogOut,
  Menu,
  Pencil,
  Plane,
  Plus,
  RefreshCw,
  Search,
  Sparkles,
  Table2,
  Trash2,
  Upload,
  UserCircle2,
  Wrench,
  X,
} from 'lucide-react';
import { auth, authFetch, logOut, signInWithGoogle } from './lib/firebase.ts';
import { AirportBotsPanel } from './components/AirportBotsPanel.tsx';
import { AccessComputersPanel } from './components/AccessComputersPanel.tsx';
import { AttachedArchivePanel } from './components/AttachedArchivePanel.tsx';
import { GitHubVaultPanel } from './components/GitHubVaultPanel.tsx';
import { LandingView } from './components/LandingView.tsx';
import {
  BulkImportModal,
  CollectionModal,
  RecordModal,
  SourceModal,
} from './components/Modals.tsx';
import { ProfilePanel } from './components/ProfilePanel.tsx';
import {
  PublishStudioDrawer,
  type PublishDrawerTab,
} from './components/PublishStudioDrawer.tsx';
import { SolarisScannerPanel } from './components/SolarisScannerPanel.tsx';
import { StudioComposer } from './components/StudioComposer.tsx';
import { StudioPhotoPanel } from './components/StudioPhotoPanel.tsx';
import { SystemStudioPanel } from './components/SystemStudioPanel.tsx';
import type {
  CloudUser,
  DataCollection,
  DataRecord,
  DataSource,
  SchemaFieldDef,
  StudioAttachment,
  StudioChatMessage,
  StudioModelId,
  StudioRebuildBlueprint,
  WorkspaceSummary,
} from './types/cloud.ts';
import { exportRecordsToCsv, exportRecordsToJson } from './utils/csv.ts';

type WorkspaceTab =
  | 'overview'
  | 'collections'
  | 'airport'
  | 'computers'
  | 'explorer'
  | 'sources'
  | 'solaris'
  | 'studio'
  | 'system-studio'
  | 'archive'
  | 'vault'
  | 'schema'
  | 'profile';

const TAB_LABELS: Record<WorkspaceTab, string> = {
  overview: 'Resumen',
  collections: 'Colecciones',
  airport: '✈️ Aeropuerto de bots',
  computers: '💻 Computadoras de acceso',
  explorer: 'Explorador de Datos',
  sources: 'Fuentes y Nodos',
  solaris: 'Solaris 1.618 Pro',
  studio: 'AI Photo Studio',
  'system-studio': 'Estudio del Sistema',
  archive: 'Archivos Integrados',
  vault: '🗂 Repositorios / ☁️ Nube',
  schema: 'Esquema SQL',
  profile: 'Perfil de Cuenta',
};

function safeExternalUrl(raw: string): string | null {
  try {
    const parsed = new URL(raw);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function formatShortDate(iso: string | null): string {
  if (!iso) return 'Sin registro';
  const date = new Date(iso);
  if (Number.isNaN(date.getTime())) return 'Fecha inválida';
  return date.toLocaleString('es-ES', {
    year: 'numeric',
    month: 'short',
    day: '2-digit',
    hour: '2-digit',
    minute: '2-digit',
  });
}

function StatusBadge({ status }: { status: DataRecord['status'] }) {
  if (status === 'active') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#3fb950]">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        <span>Activo</span>
      </span>
    );
  }
  if (status === 'pending') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#d29922]">
        <Clock className="w-3.5 h-3.5 shrink-0" />
        <span>Pendiente</span>
      </span>
    );
  }
  if (status === 'error') {
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#ff7b72]">
        <AlertCircle className="w-3.5 h-3.5 shrink-0" />
        <span>Observación</span>
      </span>
    );
  }
  return (
    <span className="inline-flex items-center gap-1.5 text-xs font-medium text-[#8b949e]">
      <Clock className="w-3.5 h-3.5 shrink-0" />
      <span>Archivado</span>
    </span>
  );
}

export default function App() {
  const [firebaseUser, setFirebaseUser] = useState<User | null>(null);
  const [authReady, setAuthReady] = useState(false);
  const [isSigningIn, setIsSigningIn] = useState(false);
  const [authError, setAuthError] = useState<string | null>(null);

  const [activeTab, setActiveTab] = useState<WorkspaceTab>('overview');
  const [mobileNavOpen, setMobileNavOpen] = useState(false);

  const [cloudUser, setCloudUser] = useState<CloudUser | null>(null);
  const [avatarFailed, setAvatarFailed] = useState(false);
  const [summary, setSummary] = useState<WorkspaceSummary>({
    collectionsCount: 0,
    recordsCount: 0,
    activeRecordsCount: 0,
    sourcesCount: 0,
  });
  const [collections, setCollections] = useState<DataCollection[]>([]);
  const [records, setRecords] = useState<DataRecord[]>([]);
  const [sources, setSources] = useState<DataSource[]>([]);

  const [loadingData, setLoadingData] = useState(false);
  const [bootstrapping, setBootstrapping] = useState(false);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);

  const [filterCollectionId, setFilterCollectionId] = useState<number | 'all'>('all');
  const [filterStatus, setFilterStatus] = useState<string>('all');
  const [searchQuery, setSearchQuery] = useState('');

  const [selectedRecord, setSelectedRecord] = useState<DataRecord | null>(null);
  const [editingCollection, setEditingCollection] =
    useState<DataCollection | null>(null);
  const [showCollectionModal, setShowCollectionModal] = useState(false);
  const [editingRecord, setEditingRecord] = useState<DataRecord | null>(null);
  const [showRecordModal, setShowRecordModal] = useState(false);
  const [showImportModal, setShowImportModal] = useState(false);
  const [showSourceModal, setShowSourceModal] = useState(false);

  const [studioMessages, setStudioMessages] = useState<StudioChatMessage[]>([]);
  const [studioPrompt, setStudioPrompt] = useState('');
  const [studioModel, setStudioModel] =
    useState<StudioModelId>('gemini-4-hydrogen');
  const [studioAttachments, setStudioAttachments] = useState<
    StudioAttachment[]
  >([]);
  const [studioSubmitting, setStudioSubmitting] = useState(false);
  const [studioError, setStudioError] = useState<string | null>(null);

  const [publishDrawerOpen, setPublishDrawerOpen] = useState(false);
  const [publishDrawerTab, setPublishDrawerTab] =
    useState<PublishDrawerTab>('publicar');

  useEffect(() => {
    const unsubscribe = onAuthStateChanged(auth, (user) => {
      setFirebaseUser(user);
      setAuthReady(true);
    });
    return () => unsubscribe();
  }, []);

  const fetchAllWorkspaceData = useCallback(async () => {
    if (!auth.currentUser) return;
    setLoadingData(true);
    setErrorBanner(null);
    try {
      const [meRes, colsRes, recsRes, srcsRes] = await Promise.all([
        authFetch('/api/me'),
        authFetch('/api/collections'),
        authFetch('/api/records?limit=200'),
        authFetch('/api/sources'),
      ]);

      if (!meRes.ok) {
        const err = await meRes.json().catch(() => ({}));
        throw new Error(err.error || 'No se pudo cargar el perfil en la nube.');
      }

      const meData = await meRes.json();
      const colsData = colsRes.ok ? await colsRes.json() : { collections: [] };
      const recsData = recsRes.ok ? await recsRes.json() : { records: [] };
      const srcsData = srcsRes.ok ? await srcsRes.json() : { sources: [] };

      setCloudUser(meData.user);
      setAvatarFailed(false);
      setSummary(meData.summary);
      setCollections(colsData.collections ?? []);
      setRecords(recsData.records ?? []);
      setSources(srcsData.sources ?? []);
    } catch (err) {
      setErrorBanner(
        err instanceof Error
          ? err.message
          : 'Error al sincronizar con Cloud SQL.',
      );
    } finally {
      setLoadingData(false);
    }
  }, []);

  useEffect(() => {
    if (authReady && firebaseUser) {
      void fetchAllWorkspaceData();
    }
  }, [authReady, firebaseUser, fetchAllWorkspaceData]);

  const handleSignIn = async () => {
    setIsSigningIn(true);
    setAuthError(null);
    try {
      await signInWithGoogle();
    } catch (err) {
      setAuthError(
        err instanceof Error
          ? err.message
          : 'No se pudo completar el inicio de sesión con Google.',
      );
    } finally {
      setIsSigningIn(false);
    }
  };

  const handleSignOut = async () => {
    await logOut();
    setCloudUser(null);
    setCollections([]);
    setRecords([]);
    setSources([]);
    setSelectedRecord(null);
    setStudioMessages([]);
    setStudioPrompt('');
    setStudioAttachments([]);
    setStudioError(null);
    setActiveTab('overview');
  };

  const handleSwitchGoogleAccount = async () => {
    await logOut();
    setCloudUser(null);
    setStudioMessages([]);
    setStudioAttachments([]);
    await signInWithGoogle(true);
  };

  const handleBootstrap = async () => {
    setBootstrapping(true);
    setErrorBanner(null);
    try {
      const res = await authFetch('/api/workspace/bootstrap', {
        method: 'POST',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'No se pudo inicializar la plantilla.');
      }
      await fetchAllWorkspaceData();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al inicializar plantilla.',
      );
    } finally {
      setBootstrapping(false);
    }
  };

  const handleSaveCollection = async (data: {
    name: string;
    category: string;
    description: string;
    sourceOrigin: string;
    schemaFields: SchemaFieldDef[];
  }) => {
    const endpoint = editingCollection
      ? `/api/collections/${editingCollection.id}`
      : '/api/collections';
    const method = editingCollection ? 'PATCH' : 'POST';

    const res = await authFetch(endpoint, {
      method,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al guardar colección.');
    }
    await fetchAllWorkspaceData();
  };

  const handleDeleteCollection = async (id: number) => {
    setErrorBanner(null);
    try {
      const res = await authFetch(`/api/collections/${id}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al eliminar colección.');
      }
      if (filterCollectionId === id) setFilterCollectionId('all');
      await fetchAllWorkspaceData();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al eliminar colección.',
      );
    }
  };

  const handleSaveRecord = async (data: {
    collectionId: number;
    recordKey: string;
    status: DataRecord['status'];
    payload: Record<string, unknown>;
    tags: string[];
    sourceUrl: string;
  }) => {
    const endpoint = editingRecord
      ? `/api/records/${editingRecord.id}`
      : '/api/records';
    const method = editingRecord ? 'PATCH' : 'POST';

    const res = await authFetch(endpoint, {
      method,
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al guardar registro.');
    }
    await fetchAllWorkspaceData();
  };

  const handleDeleteRecord = async (id: number) => {
    setErrorBanner(null);
    try {
      const res = await authFetch(`/api/records/${id}`, { method: 'DELETE' });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al eliminar registro.');
      }
      if (selectedRecord?.id === id) setSelectedRecord(null);
      await fetchAllWorkspaceData();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al eliminar registro.',
      );
    }
  };

  const handleBulkImport = async (data: {
    collectionId: number;
    sourceUrl: string;
    records: Record<string, unknown>[];
  }) => {
    const res = await authFetch('/api/records/bulk', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al importar lote.');
    }
    await fetchAllWorkspaceData();
    setActiveTab('explorer');
    setFilterCollectionId(data.collectionId);
  };

  const handleCreateSource = async (data: {
    name: string;
    endpointUrl: string;
    sourceType: DataSource['sourceType'];
    notes: string;
  }) => {
    const res = await authFetch('/api/sources', {
      method: 'POST',
      body: JSON.stringify(data),
    });
    if (!res.ok) {
      const err = await res.json().catch(() => ({}));
      throw new Error(err.error || 'Error al registrar fuente.');
    }
    await fetchAllWorkspaceData();
  };

  const handleMarkSourceSynced = async (sourceId: number) => {
    try {
      const res = await authFetch(`/api/sources/${sourceId}`, {
        method: 'PATCH',
        body: JSON.stringify({ markSynced: true }),
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al actualizar fuente.');
      }
      await fetchAllWorkspaceData();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al actualizar fuente.',
      );
    }
  };

  const handleDeleteSource = async (sourceId: number) => {
    try {
      const res = await authFetch(`/api/sources/${sourceId}`, {
        method: 'DELETE',
      });
      if (!res.ok) {
        const err = await res.json().catch(() => ({}));
        throw new Error(err.error || 'Error al eliminar fuente.');
      }
      await fetchAllWorkspaceData();
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al eliminar fuente.',
      );
    }
  };

  const handleAddStudioAttachment = (attachment: StudioAttachment) => {
    setStudioAttachments((prev) => [...prev.slice(-4), attachment]);
  };

  const handleRemoveStudioAttachment = (id: string) => {
    setStudioAttachments((prev) => prev.filter((item) => item.id !== id));
  };

  const handleMarkStudioMessageApplied = (messageId: string) => {
    setStudioMessages((prev) =>
      prev.map((m) =>
        m.id === messageId ? { ...m, appliedToCloud: true } : m,
      ),
    );
  };

  const handleSubmitStudioPrompt = async () => {
    const trimmedPrompt = studioPrompt.trim();
    if (!trimmedPrompt || studioSubmitting) return;

    const currentAttachments = studioAttachments;
    const currentModel = studioModel;
    const recentHistory = studioMessages.slice(-6).map((m) => ({
      role: m.role,
      text: m.text,
    }));

    const userMsg: StudioChatMessage = {
      id: `usr-${Date.now()}`,
      role: 'user',
      text: trimmedPrompt,
      model: currentModel,
      attachments: currentAttachments,
      createdAt: new Date().toISOString(),
    };

    setStudioMessages((prev) => [...prev, userMsg]);
    setStudioPrompt('');
    setStudioAttachments([]);
    setStudioError(null);
    setStudioSubmitting(true);
    setActiveTab('system-studio');
    setMobileNavOpen(false);

    try {
      const res = await authFetch('/api/studio/rebuild', {
        method: 'POST',
        body: JSON.stringify({
          prompt: trimmedPrompt,
          model: currentModel,
          attachments: currentAttachments,
          history: recentHistory,
        }),
      });
      const data = (await res.json().catch(() => ({}))) as {
        error?: string;
        model?: StudioModelId;
        generatedAt?: string;
        blueprint?: StudioRebuildBlueprint;
      };
      if (!res.ok || !data.blueprint) {
        throw new Error(
          data.error ||
            'No se pudo procesar la reconstrucción en el Estudio del Sistema.',
        );
      }

      const assistantMsg: StudioChatMessage = {
        id: `ast-${Date.now()}`,
        role: 'assistant',
        text: data.blueprint.assistantReply,
        model: data.model ?? currentModel,
        blueprint: data.blueprint,
        createdAt: data.generatedAt ?? new Date().toISOString(),
      };
      setStudioMessages((prev) => [...prev, assistantMsg]);
    } catch (err) {
      setStudioError(
        err instanceof Error
          ? err.message
          : 'Error al consultar el Estudio del Sistema.',
      );
      setStudioPrompt(trimmedPrompt);
      setStudioAttachments(currentAttachments);
    } finally {
      setStudioSubmitting(false);
    }
  };

  const filteredRecords = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return records.filter((rec) => {
      if (
        filterCollectionId !== 'all' &&
        rec.collectionId !== filterCollectionId
      ) {
        return false;
      }
      if (filterStatus !== 'all' && rec.status !== filterStatus) {
        return false;
      }
      if (!q) return true;
      const inKey = rec.recordKey.toLowerCase().includes(q);
      const inCol = (rec.collectionName ?? '').toLowerCase().includes(q);
      const inTags = rec.tags.some((t) => t.toLowerCase().includes(q));
      const inPayload = JSON.stringify(rec.payload).toLowerCase().includes(q);
      return inKey || inCol || inTags || inPayload;
    });
  }, [records, filterCollectionId, filterStatus, searchQuery]);

  if (!authReady) {
    return (
      <div className="min-h-screen bg-[#0d1117] flex items-center justify-center p-6">
        <div className="w-full max-w-md bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-3">
          <div className="h-5 w-40 bg-[#21262d] rounded animate-pulse" />
          <div className="h-4 w-full bg-[#21262d] rounded animate-pulse" />
          <div className="h-10 w-36 bg-[#21262d] rounded animate-pulse" />
        </div>
      </div>
    );
  }

  if (!firebaseUser) {
    return (
      <LandingView
        onSignIn={handleSignIn}
        isSigningIn={isSigningIn}
        authError={authError}
      />
    );
  }

  const profilePhoto = cloudUser?.photoUrl || firebaseUser.photoURL || '';
  const profileName =
    cloudUser?.displayName || firebaseUser.displayName || 'Usuario';
  const profileEmail = cloudUser?.email || firebaseUser.email || '';
  const profileInitials = (profileName || profileEmail || 'SD')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const navItems: Array<{
    id: WorkspaceTab;
    label: string;
    icon: typeof LayoutDashboard;
  }> = [
    { id: 'overview', label: 'Resumen', icon: LayoutDashboard },
    { id: 'collections', label: 'Colecciones', icon: FolderKanban },
    { id: 'airport', label: '✈️ Aeropuerto de bots', icon: Plane },
    { id: 'computers', label: '💻 Computadoras de acceso', icon: Laptop },
    { id: 'explorer', label: 'Explorador de Datos', icon: Table2 },
    { id: 'sources', label: 'Fuentes y Nodos', icon: Globe },
    { id: 'solaris', label: 'Solaris 1.618 Pro', icon: Camera },
    { id: 'studio', label: 'AI Photo Studio', icon: ImageIcon },
    { id: 'system-studio', label: 'Estudio del Sistema', icon: Wrench },
    { id: 'archive', label: 'Archivos Integrados', icon: Archive },
    { id: 'vault', label: '🗂 Repositorios / ☁️ Nube', icon: Lock },
    { id: 'schema', label: 'Esquema SQL', icon: FileCode2 },
    { id: 'profile', label: 'Perfil de Cuenta', icon: UserCircle2 },
  ];

  const latestAssistantStudioMsg = [...studioMessages]
    .reverse()
    .find((m) => m.role === 'assistant');

  const renderAvatarCircle = (sizeClass: string) => (
    <span
      className={`${sizeClass} rounded-full overflow-hidden bg-[#21262d] border border-[#30363d] flex items-center justify-center shrink-0`}
    >
      {profilePhoto && !avatarFailed ? (
        <img
          src={profilePhoto}
          alt={profileName}
          referrerPolicy="no-referrer"
          onError={() => setAvatarFailed(true)}
          className="w-full h-full object-cover"
        />
      ) : (
        <span className="font-display text-xs font-bold text-white">
          {profileInitials}
        </span>
      )}
    </span>
  );

  return (
    <div className="min-h-screen bg-[#0d1117] text-[#f0f6fc] flex">
      {/* Desktop Sidebar */}
      <aside className="hidden lg:flex lg:flex-col w-72 lg:sticky lg:top-0 lg:h-screen bg-[#010409] border-r border-[#30363d] shrink-0">
        <div className="h-16 px-5 flex items-center border-b border-[#30363d] shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('overview')}
            className="font-display text-lg font-extrabold tracking-tight text-white whitespace-nowrap cursor-pointer text-left"
          >
            sistemobile DC 🔥
          </button>
        </div>

        <nav className="flex-1 min-h-0 overflow-y-auto p-3 space-y-1">
          {navItems.map((item) => {
            const Icon = item.icon;
            const active = activeTab === item.id;
            return (
              <button
                key={item.id}
                type="button"
                onClick={() => setActiveTab(item.id)}
                className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg transition-colors cursor-pointer whitespace-nowrap ${
                  active
                    ? 'bg-[#161b22] text-white border border-[#30363d]'
                    : 'text-[#8b949e] hover:bg-[#161b22]/60 hover:text-white border border-transparent'
                }`}
              >
                <Icon className="w-4 h-4 shrink-0" />
                <span>{item.label}</span>
              </button>
            );
          })}
        </nav>

        {/* Embedded Sidebar AI Studio */}
        <div className="p-3 border-t border-[#30363d] space-y-2.5 shrink-0">
          <div className="flex items-center justify-between gap-2 px-1">
            <button
              type="button"
              onClick={() => setActiveTab('system-studio')}
              className="inline-flex items-center gap-1.5 text-[11px] font-semibold text-[#58a6ff] hover:text-white cursor-pointer"
            >
              <Sparkles className="w-3.5 h-3.5" />
              <span>Estudio del Sistema</span>
            </button>
            {studioMessages.length > 0 && (
              <button
                type="button"
                onClick={() => setActiveTab('system-studio')}
                className="text-[11px] text-[#8b949e] hover:text-white cursor-pointer"
              >
                Ver plano
              </button>
            )}
          </div>

          {latestAssistantStudioMsg && (
            <button
              type="button"
              onClick={() => setActiveTab('system-studio')}
              className="w-full text-left p-2.5 rounded-lg bg-[#0d1117] border border-[#30363d] hover:border-[#58a6ff] transition-colors cursor-pointer space-y-1"
            >
              <p className="text-[11px] font-semibold text-white truncate">
                {latestAssistantStudioMsg.blueprint?.blueprintTitle ||
                  'Plano generado'}
              </p>
              <p className="text-[11px] text-[#8b949e] line-clamp-2 leading-snug">
                {latestAssistantStudioMsg.text}
              </p>
            </button>
          )}

          <StudioComposer
            prompt={studioPrompt}
            onPromptChange={setStudioPrompt}
            model={studioModel}
            onModelChange={setStudioModel}
            attachments={studioAttachments}
            onAddAttachment={handleAddStudioAttachment}
            onRemoveAttachment={handleRemoveStudioAttachment}
            onSubmit={handleSubmitStudioPrompt}
            submitting={studioSubmitting}
            variant="sidebar"
          />
        </div>

        <div className="p-3 border-t border-[#30363d] space-y-2 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('profile')}
            className="w-full flex items-center gap-3 p-2 rounded-lg hover:bg-[#161b22] transition-colors text-left cursor-pointer"
          >
            {renderAvatarCircle('w-9 h-9')}
            <div className="min-w-0">
              <p className="text-xs font-semibold text-white truncate">
                {profileName}
              </p>
              <p className="text-[11px] text-[#8b949e] truncate">
                {cloudUser?.linkedAccount
                  ? `${cloudUser.linkedAccount} · Ver perfil`
                  : 'msn@msn.com · Ver perfil'}
              </p>
            </div>
          </button>
          <button
            type="button"
            onClick={handleSignOut}
            className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg hover:bg-[#21262d] cursor-pointer"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </aside>

      {/* Mobile Drawer */}
      {mobileNavOpen && (
        <div className="fixed inset-0 z-40 lg:hidden flex">
          <div
            className="fixed inset-0 bg-black/70"
            onClick={() => setMobileNavOpen(false)}
          />
          <aside className="relative w-72 bg-[#010409] h-full flex flex-col border-r border-[#30363d] z-10">
            <div className="h-16 px-5 flex items-center justify-between border-b border-[#30363d] shrink-0">
              <span className="font-display text-lg font-extrabold text-white">
                sistemobile DC 🔥
              </span>
              <button
                type="button"
                onClick={() => setMobileNavOpen(false)}
                className="p-1.5 text-[#8b949e] hover:text-white"
              >
                <X className="w-4 h-4" />
              </button>
            </div>
            <nav className="flex-1 min-h-0 p-3 space-y-1 overflow-y-auto">
              {navItems.map((item) => {
                const Icon = item.icon;
                const active = activeTab === item.id;
                return (
                  <button
                    key={item.id}
                    type="button"
                    onClick={() => {
                      setActiveTab(item.id);
                      setMobileNavOpen(false);
                    }}
                    className={`w-full flex items-center gap-3 px-3 py-2 text-sm font-medium rounded-lg ${
                      active
                        ? 'bg-[#161b22] text-white border border-[#30363d]'
                        : 'text-[#8b949e] hover:bg-[#161b22]/60 hover:text-white'
                    }`}
                  >
                    <Icon className="w-4 h-4 shrink-0" />
                    <span>{item.label}</span>
                  </button>
                );
              })}
            </nav>

            <div className="p-3 border-t border-[#30363d] shrink-0">
              <StudioComposer
                prompt={studioPrompt}
                onPromptChange={setStudioPrompt}
                model={studioModel}
                onModelChange={setStudioModel}
                attachments={studioAttachments}
                onAddAttachment={handleAddStudioAttachment}
                onRemoveAttachment={handleRemoveStudioAttachment}
                onSubmit={handleSubmitStudioPrompt}
                submitting={studioSubmitting}
                variant="sidebar"
              />
            </div>

            <div className="p-3 border-t border-[#30363d] shrink-0">
              <button
                type="button"
                onClick={handleSignOut}
                className="w-full inline-flex items-center justify-center gap-2 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg"
              >
                <LogOut className="w-3.5 h-3.5" />
                <span>Cerrar sesión</span>
              </button>
            </div>
          </aside>
        </div>
      )}

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Top Header */}
        <header className="h-16 bg-[#010409] border-b border-[#30363d] px-4 sm:px-6 flex items-center justify-between gap-4 shrink-0">
          <div className="flex items-center gap-3 min-w-0">
            <button
              type="button"
              onClick={() => setMobileNavOpen(true)}
              aria-label="Abrir menú"
              className="lg:hidden p-2 text-[#8b949e] hover:text-white rounded-lg hover:bg-[#161b22]"
            >
              <Menu className="w-5 h-5" />
            </button>
            <div className="flex items-center gap-2 text-sm text-[#8b949e] min-w-0">
              <span className="hidden sm:inline font-semibold text-white truncate">
                sistemobile DC 🔥
              </span>
              <span className="hidden sm:inline" aria-hidden="true">
                /
              </span>
              <span className="font-semibold text-[#f0f6fc] truncate">
                {TAB_LABELS[activeTab]}
              </span>
            </div>
          </div>

          <div className="flex items-center gap-2.5 shrink-0">
            <button
              type="button"
              onClick={() => setShowImportModal(true)}
              disabled={collections.length === 0}
              className="hidden sm:inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg hover:bg-[#21262d] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Importar</span>
            </button>
            <button
              type="button"
              onClick={() => {
                if (collections.length === 0) {
                  setEditingCollection(null);
                  setShowCollectionModal(true);
                } else {
                  setEditingRecord(null);
                  setShowRecordModal(true);
                }
              }}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer whitespace-nowrap"
            >
              <Plus className="w-3.5 h-3.5" />
              <span>
                {collections.length === 0 ? 'Nueva Colección' : 'Nuevo Registro'}
              </span>
            </button>

            {/* Circular Profile Photo Button */}
            <button
              type="button"
              onClick={() => setActiveTab('profile')}
              title={`Entrar al perfil (${cloudUser?.linkedAccount || 'msn@msn.com · scaner18@msndigital.com'})`}
              aria-label="Entrar al perfil de cuenta"
              className={`inline-flex items-center gap-2 pl-1 pr-2.5 py-1 rounded-full border transition-colors cursor-pointer shrink-0 ${
                activeTab === 'profile'
                  ? 'bg-[#1f6feb]/20 border-[#58a6ff]'
                  : 'bg-[#161b22] border-[#30363d] hover:border-[#58a6ff] hover:bg-[#21262d]'
              }`}
            >
              {renderAvatarCircle('w-8 h-8')}
              <span className="hidden xl:inline text-xs font-medium text-white max-w-[140px] truncate">
                {cloudUser?.linkedAccount || 'msn@msn.com'}
              </span>
            </button>
          </div>
        </header>

        {/* Publish & GitHub Repository Action Bar */}
        <div className="bg-[#010409] border-b border-[#30363d] px-4 sm:px-6 py-2 flex items-center justify-between gap-3 shrink-0">
          <span className="hidden sm:inline text-[11px] font-mono text-[#8b949e] truncate">
            Publicación web y repositorio GitHub
          </span>
          <div className="flex items-center gap-1.5 overflow-x-auto ml-auto">
            {(
              [
                { id: 'charlar', label: 'Charlar' },
                { id: 'compartir', label: 'Compartir' },
                { id: 'publicar', label: 'Publicar', dot: true },
                { id: 'versiones', label: 'Versiones' },
                { id: 'github', label: 'GitHub' },
              ] as Array<{
                id: PublishDrawerTab;
                label: string;
                dot?: boolean;
              }>
            ).map((item) => {
              const isSelected =
                publishDrawerOpen && publishDrawerTab === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => {
                    setPublishDrawerTab(item.id);
                    setPublishDrawerOpen(true);
                  }}
                  className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border transition-colors whitespace-nowrap cursor-pointer ${
                    isSelected
                      ? 'bg-[#21262d] text-white border-[#58a6ff]'
                      : item.id === 'publicar'
                        ? 'bg-[#161b22] text-white border-[#30363d] hover:bg-[#21262d]'
                        : 'bg-[#0d1117] text-[#c9d1d9] border-[#30363d] hover:bg-[#161b22] hover:text-white'
                  }`}
                >
                  {item.dot && (
                    <span className="w-1.5 h-1.5 rounded-full bg-[#3fb950]" />
                  )}
                  {item.id === 'github' && (
                    <GitBranch className="w-3 h-3 text-[#58a6ff]" />
                  )}
                  <span>{item.label}</span>
                </button>
              );
            })}
          </div>
        </div>

        <main className="flex-1 p-4 sm:p-6 max-w-7xl w-full mx-auto space-y-6">
          {errorBanner && (
            <div
              role="alert"
              className="flex items-center justify-between gap-4 p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
            >
              <div className="flex items-center gap-2.5">
                <AlertCircle className="w-4 h-4 shrink-0" />
                <span>{errorBanner}</span>
              </div>
              <button
                type="button"
                onClick={() => setErrorBanner(null)}
                className="text-xs font-medium underline cursor-pointer"
              >
                Ocultar
              </button>
            </div>
          )}

          {/* OVERVIEW TAB */}
          {activeTab === 'overview' && (
            <div className="space-y-6">
              {/* Brand Hero Banner in GitHub Dark */}
              <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
                <div>
                  <h1 className="font-display text-3xl sm:text-4xl font-extrabold tracking-tight text-white">
                    sistemobile DC 🔥
                  </h1>
                  <p className="mt-1.5 text-sm text-[#8b949e]">
                    Nube de datos en PostgreSQL, escáner Solaris 1.618 Pro, AI Photo Studio y respaldos automáticos en GitHub y Bóveda.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setActiveTab('profile')}
                  className="inline-flex items-center gap-3 px-4 py-2 bg-[#0d1117] border border-[#30363d] rounded-full hover:border-[#58a6ff] transition-colors cursor-pointer self-start sm:self-auto shrink-0"
                >
                  {renderAvatarCircle('w-9 h-9')}
                  <div className="text-left">
                    <p className="text-xs font-semibold text-white">
                      {profileName}
                    </p>
                    <p className="text-[11px] font-mono text-[#58a6ff] truncate max-w-[260px]">
                      {cloudUser?.linkedAccount || 'msn@msn.com · scaner18@msndigital.com'} · Abrir perfil
                    </p>
                  </div>
                </button>
              </div>

              {/* 4-Column KPI Strip */}
              <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8b949e]">
                    Colecciones
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                    {loadingData ? '—' : summary.collectionsCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8b949e]">
                    Tablas lógicas en Cloud SQL
                  </p>
                </div>

                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8b949e]">
                    Registros totales
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                    {loadingData ? '—' : summary.recordsCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8b949e]">
                    Documentos JSONB indexados
                  </p>
                </div>

                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8b949e]">
                    Registros activos
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                    {loadingData ? '—' : summary.activeRecordsCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8b949e]">
                    En estado operativo vigente
                  </p>
                </div>

                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5">
                  <p className="text-xs font-medium text-[#8b949e]">
                    Fuentes vinculadas
                  </p>
                  <p className="mt-2 font-display text-2xl font-bold text-white tabular-nums">
                    {loadingData ? '—' : summary.sourcesCount}
                  </p>
                  <p className="mt-1 text-xs text-[#8b949e]">
                    Orígenes registrados
                  </p>
                </div>
              </div>

              {/* Starter Setup Card when workspace is empty */}
              {!loadingData &&
                collections.length === 0 &&
                sources.length === 0 && (
                  <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 sm:p-8 flex flex-col md:flex-row md:items-center justify-between gap-6">
                    <div className="max-w-xl">
                      <h2 className="font-display text-xl font-semibold text-white">
                        Inicializa tu Nube de Datos Sistemobile
                      </h2>
                      <p className="mt-2 text-sm text-[#8b949e] leading-relaxed">
                        Tu base de datos PostgreSQL está lista y vacía. Puedes crear la estructura inicial vinculada a{' '}
                        <span className="font-mono text-xs text-[#f0f6fc]">
                          https://sistemobile.ai.studio/
                        </span>{' '}
                        con 3 colecciones base (Dispositivos, Telemetría y Módulos) o definir tu primera colección manualmente.
                      </p>
                    </div>
                    <div className="flex flex-wrap items-center gap-3 shrink-0">
                      <button
                        type="button"
                        onClick={handleBootstrap}
                        disabled={bootstrapping}
                        className="inline-flex items-center gap-2 px-4 py-2.5 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
                      >
                        <Sparkles className="w-4 h-4" />
                        <span>
                          {bootstrapping
                            ? 'Inicializando...'
                            : 'Cargar estructura Sistemobile'}
                        </span>
                      </button>
                      <button
                        type="button"
                        onClick={() => {
                          setEditingCollection(null);
                          setShowCollectionModal(true);
                        }}
                        className="px-4 py-2.5 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                      >
                        Crear colección manual
                      </button>
                    </div>
                  </div>
                )}

              {/* Collections & Recent Records Grid */}
              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6">
                <div className="lg:col-span-5 bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#30363d] flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-white">
                      Colecciones activas
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('collections')}
                      className="text-xs font-medium text-[#58a6ff] hover:underline cursor-pointer"
                    >
                      Administrar
                    </button>
                  </div>
                  {collections.length === 0 ? (
                    <div className="p-6 text-sm text-[#8b949e]">
                      Aún no hay colecciones creadas.
                    </div>
                  ) : (
                    <div className="divide-y divide-[#30363d]">
                      {collections.slice(0, 5).map((col) => (
                        <button
                          key={col.id}
                          type="button"
                          onClick={() => {
                            setFilterCollectionId(col.id);
                            setActiveTab('explorer');
                          }}
                          className="w-full px-5 py-3.5 text-left hover:bg-[#21262d]/60 transition-colors flex items-center justify-between gap-4 cursor-pointer"
                        >
                          <div className="min-w-0">
                            <p className="text-sm font-medium text-white truncate">
                              {col.name}
                            </p>
                            <p className="text-xs text-[#8b949e] mt-0.5 truncate">
                              {col.category} · {col.schemaFields.length} campos
                            </p>
                          </div>
                          <span className="text-sm font-mono font-medium text-[#f0f6fc] tabular-nums shrink-0">
                            {col.recordCount}
                          </span>
                        </button>
                      ))}
                    </div>
                  )}
                </div>

                <div className="lg:col-span-7 bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden">
                  <div className="px-5 py-4 border-b border-[#30363d] flex items-center justify-between">
                    <h2 className="font-display text-base font-semibold text-white">
                      Registros recientes
                    </h2>
                    <button
                      type="button"
                      onClick={() => setActiveTab('explorer')}
                      className="text-xs font-medium text-[#58a6ff] hover:underline cursor-pointer"
                    >
                      Ver explorador
                    </button>
                  </div>

                  {records.length === 0 ? (
                    <div className="p-6 text-sm text-[#8b949e] flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                      <span>No hay registros almacenados todavía.</span>
                      {collections.length > 0 && (
                        <button
                          type="button"
                          onClick={() => setShowImportModal(true)}
                          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-white bg-[#1f6feb] rounded-lg hover:bg-[#388bfd] cursor-pointer self-start"
                        >
                          <Upload className="w-3.5 h-3.5" />
                          <span>Importar primer lote</span>
                        </button>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#30363d] text-xs font-medium text-[#8b949e] bg-[#0d1117]">
                            <th className="py-2.5 px-4">Clave</th>
                            <th className="py-2.5 px-4">Colección</th>
                            <th className="py-2.5 px-4">Estado</th>
                            <th className="py-2.5 px-4 text-right">Actualizado</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#30363d] text-sm">
                          {records.slice(0, 6).map((rec) => (
                            <tr
                              key={rec.id}
                              onClick={() => {
                                setSelectedRecord(rec);
                                setActiveTab('explorer');
                              }}
                              className="h-10 hover:bg-[#21262d]/60 cursor-pointer"
                            >
                              <td className="px-4 py-2 font-mono text-xs font-medium text-white">
                                {rec.recordKey}
                              </td>
                              <td className="px-4 py-2 text-xs text-[#8b949e]">
                                {rec.collectionName}
                              </td>
                              <td className="px-4 py-2">
                                <StatusBadge status={rec.status} />
                              </td>
                              <td className="px-4 py-2 text-xs text-[#8b949e] text-right tabular-nums">
                                {formatShortDate(rec.updatedAt)}
                              </td>
                            </tr>
                          ))}
                        </tbody>
                      </table>
                    </div>
                  )}
                </div>
              </div>
            </div>
          )}

          {/* COLLECTIONS TAB */}
          {activeTab === 'collections' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Colecciones de Datos
                  </h1>
                  <p className="text-sm text-[#8b949e] mt-0.5">
                    Administra estructuras relacionales y esquemas JSONB en PostgreSQL.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => {
                    setEditingCollection(null);
                    setShowCollectionModal(true);
                  }}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Nueva colección</span>
                </button>
              </div>

              {collections.length === 0 ? (
                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-10 text-center space-y-4">
                  <Database className="w-8 h-8 text-[#8b949e] mx-auto" />
                  <div>
                    <p className="text-base font-semibold text-white">
                      Sin colecciones definidas
                    </p>
                    <p className="text-sm text-[#8b949e] mt-1">
                      Crea una colección nueva o carga la estructura sugerida de Sistemobile.
                    </p>
                  </div>
                  <div className="flex justify-center gap-3">
                    <button
                      type="button"
                      onClick={handleBootstrap}
                      disabled={bootstrapping}
                      className="px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer"
                    >
                      Cargar estructura Sistemobile
                    </button>
                  </div>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
                  {collections.map((col) => (
                    <div
                      key={col.id}
                      className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 flex flex-col justify-between"
                    >
                      <div>
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs text-[#8b949e]">
                              {col.category} ·{' '}
                              <span className="tabular-nums">
                                {col.recordCount} registros
                              </span>
                            </p>
                            <h3 className="mt-1 font-display text-base font-semibold text-white truncate">
                              {col.name}
                            </h3>
                          </div>
                          <div className="flex items-center gap-1 shrink-0">
                            <button
                              type="button"
                              aria-label="Editar colección"
                              onClick={() => {
                                setEditingCollection(col);
                                setShowCollectionModal(true);
                              }}
                              className="p-1.5 text-[#8b949e] hover:text-white rounded-md hover:bg-[#21262d] cursor-pointer"
                            >
                              <Pencil className="w-3.5 h-3.5" />
                            </button>
                            <button
                              type="button"
                              aria-label="Eliminar colección"
                              onClick={() => handleDeleteCollection(col.id)}
                              className="p-1.5 text-[#8b949e] hover:text-[#ff7b72] rounded-md hover:bg-[#f85149]/10 cursor-pointer"
                            >
                              <Trash2 className="w-3.5 h-3.5" />
                            </button>
                          </div>
                        </div>

                        <p className="mt-2.5 text-sm text-[#8b949e] line-clamp-2">
                          {col.description || 'Sin descripción registrada.'}
                        </p>

                        <div className="mt-4 pt-3 border-t border-[#30363d] text-xs text-[#8b949e] space-y-1">
                          <p className="truncate font-mono text-[#f0f6fc]">
                            {col.sourceOrigin}
                          </p>
                          <p className="tabular-nums">
                            {col.schemaFields.length} campos:{' '}
                            {col.schemaFields
                              .slice(0, 3)
                              .map((f) => f.name)
                              .join(', ') || 'libre'}
                            {col.schemaFields.length > 3 ? '...' : ''}
                          </p>
                        </div>
                      </div>

                      <div className="mt-4 pt-3 border-t border-[#30363d] flex items-center justify-between">
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCollectionId(col.id);
                            setActiveTab('explorer');
                          }}
                          className="text-xs font-semibold text-[#58a6ff] hover:underline cursor-pointer"
                        >
                          Explorar registros
                        </button>
                        <button
                          type="button"
                          onClick={() => {
                            setFilterCollectionId(col.id);
                            setShowImportModal(true);
                          }}
                          className="text-xs font-medium text-[#8b949e] hover:text-white cursor-pointer"
                        >
                          Importar datos
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          )}

          {/* EXPLORER TAB */}
          {activeTab === 'explorer' && (
            <div className="space-y-5">
              <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                <div className="flex flex-wrap items-center gap-3">
                  <div className="relative">
                    <Search className="w-4 h-4 text-[#8b949e] absolute left-3 top-1/2 -translate-y-1/2" />
                    <input
                      type="search"
                      value={searchQuery}
                      onChange={(e) => setSearchQuery(e.target.value)}
                      placeholder="Buscar por clave, etiqueta o JSON..."
                      className="pl-9 pr-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg w-64 focus:outline-none focus:border-[#58a6ff]"
                    />
                  </div>

                  <select
                    value={filterCollectionId}
                    onChange={(e) =>
                      setFilterCollectionId(
                        e.target.value === 'all' ? 'all' : Number(e.target.value),
                      )
                    }
                    className="px-3 py-2 text-sm text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg"
                  >
                    <option value="all">Todas las colecciones</option>
                    {collections.map((c) => (
                      <option key={c.id} value={c.id}>
                        {c.name}
                      </option>
                    ))}
                  </select>

                  <div className="flex items-center gap-1 p-1 bg-[#161b22] border border-[#30363d] rounded-lg">
                    {[
                      { id: 'all', label: 'Todos' },
                      { id: 'active', label: 'Activos' },
                      { id: 'pending', label: 'Pendientes' },
                      { id: 'archived', label: 'Archivados' },
                    ].map((opt) => (
                      <button
                        key={opt.id}
                        type="button"
                        onClick={() => setFilterStatus(opt.id)}
                        className={`px-3 py-1 text-xs font-medium rounded-md transition-colors cursor-pointer whitespace-nowrap ${
                          filterStatus === opt.id
                            ? 'bg-[#21262d] text-white'
                            : 'text-[#8b949e] hover:text-white'
                        }`}
                      >
                        {opt.label}
                      </button>
                    ))}
                  </div>
                </div>

                <div className="flex items-center gap-2 shrink-0">
                  <button
                    type="button"
                    disabled={filteredRecords.length === 0}
                    onClick={() =>
                      exportRecordsToCsv(
                        filteredRecords,
                        `sistemobile-registros-${Date.now()}.csv`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg hover:bg-[#21262d] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>CSV</span>
                  </button>
                  <button
                    type="button"
                    disabled={filteredRecords.length === 0}
                    onClick={() =>
                      exportRecordsToJson(
                        filteredRecords,
                        `sistemobile-registros-${Date.now()}.json`,
                      )
                    }
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#161b22] border border-[#30363d] rounded-lg hover:bg-[#21262d] disabled:opacity-50 cursor-pointer"
                  >
                    <Download className="w-3.5 h-3.5" />
                    <span>JSON</span>
                  </button>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
                <div
                  className={`${
                    selectedRecord ? 'lg:col-span-7' : 'lg:col-span-12'
                  } bg-[#161b22] border border-[#30363d] rounded-xl overflow-hidden`}
                >
                  {filteredRecords.length === 0 ? (
                    <div className="p-10 text-center space-y-3">
                      <p className="text-sm font-medium text-white">
                        No hay registros que coincidan con el filtro actual
                      </p>
                      <p className="text-xs text-[#8b949e]">
                        Crea un registro nuevo o importa un archivo JSON/CSV de Sistemobile.
                      </p>
                      {collections.length > 0 && (
                        <div className="pt-2 flex justify-center gap-2">
                          <button
                            type="button"
                            onClick={() => {
                              setEditingRecord(null);
                              setShowRecordModal(true);
                            }}
                            className="px-3.5 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer"
                          >
                            Crear registro
                          </button>
                          <button
                            type="button"
                            onClick={() => setShowImportModal(true)}
                            className="px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                          >
                            Importar JSON / CSV
                          </button>
                        </div>
                      )}
                    </div>
                  ) : (
                    <div className="overflow-x-auto">
                      <table className="w-full text-left border-collapse">
                        <thead>
                          <tr className="border-b border-[#30363d] bg-[#0d1117] text-xs font-medium text-[#8b949e]">
                            <th className="py-2.5 px-4">Clave</th>
                            <th className="py-2.5 px-4">Colección</th>
                            <th className="py-2.5 px-4">Estado</th>
                            <th className="py-2.5 px-4">Etiquetas</th>
                            <th className="py-2.5 px-4 text-right">Actualizado</th>
                            <th className="py-2.5 px-4 text-right">Acciones</th>
                          </tr>
                        </thead>
                        <tbody className="divide-y divide-[#30363d] text-sm">
                          {filteredRecords.map((rec) => {
                            const isSelected = selectedRecord?.id === rec.id;
                            return (
                              <tr
                                key={rec.id}
                                onClick={() => setSelectedRecord(rec)}
                                className={`h-10 cursor-pointer transition-colors ${
                                  isSelected
                                    ? 'bg-[#1f6feb]/15'
                                    : 'hover:bg-[#21262d]/60'
                                }`}
                              >
                                <td className="px-4 py-2 font-mono text-xs font-semibold text-white whitespace-nowrap">
                                  {rec.recordKey}
                                </td>
                                <td className="px-4 py-2 text-xs text-[#8b949e] whitespace-nowrap">
                                  {rec.collectionName}
                                </td>
                                <td className="px-4 py-2 whitespace-nowrap">
                                  <StatusBadge status={rec.status} />
                                </td>
                                <td className="px-4 py-2 text-xs text-[#8b949e] max-w-[180px] truncate">
                                  {rec.tags.join(' · ') || '—'}
                                </td>
                                <td className="px-4 py-2 text-xs text-[#8b949e] text-right tabular-nums whitespace-nowrap">
                                  {formatShortDate(rec.updatedAt)}
                                </td>
                                <td
                                  className="px-4 py-2 text-right whitespace-nowrap"
                                  onClick={(e) => e.stopPropagation()}
                                >
                                  <button
                                    type="button"
                                    aria-label="Editar registro"
                                    onClick={() => {
                                      setEditingRecord(rec);
                                      setShowRecordModal(true);
                                    }}
                                    className="p-1 text-[#8b949e] hover:text-white cursor-pointer"
                                  >
                                    <Pencil className="w-3.5 h-3.5" />
                                  </button>
                                  <button
                                    type="button"
                                    aria-label="Eliminar registro"
                                    onClick={() => handleDeleteRecord(rec.id)}
                                    className="p-1 text-[#8b949e] hover:text-[#ff7b72] ml-1 cursor-pointer"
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
                  )}
                </div>

                {selectedRecord && (
                  <div className="lg:col-span-5 bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4">
                    <div className="flex items-start justify-between gap-3 pb-3 border-b border-[#30363d]">
                      <div className="min-w-0">
                        <p className="text-xs text-[#8b949e]">
                          {selectedRecord.collectionName} · ID{' '}
                          <span className="tabular-nums">
                            #{selectedRecord.id}
                          </span>
                        </p>
                        <h3 className="font-mono text-base font-semibold text-white mt-0.5 truncate">
                          {selectedRecord.recordKey}
                        </h3>
                      </div>
                      <button
                        type="button"
                        onClick={() => setSelectedRecord(null)}
                        aria-label="Cerrar detalle"
                        className="p-1 text-[#8b949e] hover:text-white cursor-pointer"
                      >
                        <X className="w-4 h-4" />
                      </button>
                    </div>

                    <div className="flex items-center justify-between text-xs">
                      <StatusBadge status={selectedRecord.status} />
                      <span className="text-[#8b949e] tabular-nums">
                        {formatShortDate(selectedRecord.updatedAt)}
                      </span>
                    </div>

                    <div>
                      <p className="text-xs font-medium text-[#f0f6fc] mb-1.5">
                        Payload JSONB almacenado
                      </p>
                      <pre className="p-3.5 bg-[#0d1117] border border-[#30363d] text-[#a5d6ff] rounded-lg text-xs font-mono overflow-x-auto max-h-72">
                        {JSON.stringify(selectedRecord.payload, null, 2)}
                      </pre>
                    </div>

                    <div className="text-xs text-[#8b949e] space-y-1">
                      <p>
                        Origen:{' '}
                        <span className="font-mono text-[#f0f6fc]">
                          {selectedRecord.sourceUrl}
                        </span>
                      </p>
                      <p>
                        Etiquetas:{' '}
                        <span className="text-[#f0f6fc]">
                          {selectedRecord.tags.join(' · ') || 'Sin etiquetas'}
                        </span>
                      </p>
                    </div>

                    <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-2">
                      <button
                        type="button"
                        onClick={() => {
                          setEditingRecord(selectedRecord);
                          setShowRecordModal(true);
                        }}
                        className="px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                      >
                        Editar JSON
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteRecord(selectedRecord.id)}
                        className="px-3.5 py-2 text-xs font-medium text-[#ff7b72] bg-[#f85149]/10 border border-[#f85149]/30 rounded-lg hover:bg-[#f85149]/20 cursor-pointer"
                      >
                        Eliminar
                      </button>
                    </div>
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AIRPORT BOTS TAB */}
          {activeTab === 'airport' && <AirportBotsPanel />}

          {/* ACCESS COMPUTERS TAB */}
          {activeTab === 'computers' && <AccessComputersPanel />}

          {/* SOURCES TAB */}
          {activeTab === 'sources' && (
            <div className="space-y-5">
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
                <div>
                  <h1 className="font-display text-xl font-bold text-white">
                    Fuentes y Nodos Externos
                  </h1>
                  <p className="text-sm text-[#8b949e] mt-0.5">
                    Registra portales origen como{' '}
                    <span className="font-mono text-xs text-[#f0f6fc]">
                      https://sistemobile.ai.studio/
                    </span>{' '}
                    y controla su historial de sincronización manual o por lotes.
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => setShowSourceModal(true)}
                  className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer self-start"
                >
                  <Plus className="w-4 h-4" />
                  <span>Registrar fuente</span>
                </button>
              </div>

              {sources.length === 0 ? (
                <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-8 text-center space-y-3">
                  <Globe className="w-7 h-7 text-[#8b949e] mx-auto" />
                  <p className="text-sm font-medium text-white">
                    No hay fuentes registradas
                  </p>
                  <p className="text-xs text-[#8b949e] max-w-md mx-auto">
                    Agrega https://sistemobile.ai.studio/ o tus endpoints de datos para mantener trazabilidad sobre el origen de cada lote importado.
                  </p>
                </div>
              ) : (
                <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                  {sources.map((src) => {
                    const validHref = safeExternalUrl(src.endpointUrl);
                    return (
                      <div
                        key={src.id}
                        className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4"
                      >
                        <div className="flex items-start justify-between gap-3">
                          <div className="min-w-0">
                            <p className="text-xs text-[#8b949e]">
                              {src.sourceType} ·{' '}
                              {src.syncStatus === 'synced'
                                ? 'Sincronizado'
                                : 'Configurado'}
                            </p>
                            <h3 className="font-display text-base font-semibold text-white mt-0.5 truncate">
                              {src.name}
                            </h3>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleDeleteSource(src.id)}
                            aria-label="Eliminar fuente"
                            className="p-1.5 text-[#8b949e] hover:text-[#ff7b72] rounded-md hover:bg-[#f85149]/10 cursor-pointer"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>

                        <div className="flex items-center justify-between gap-2 px-3 py-2 bg-[#0d1117] border border-[#30363d] rounded-lg">
                          <span className="font-mono text-xs text-[#f0f6fc] truncate">
                            {src.endpointUrl}
                          </span>
                          {validHref && (
                            <a
                              href={validHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              className="inline-flex items-center gap-1 text-xs font-medium text-[#58a6ff] hover:underline shrink-0"
                            >
                              <span>Abrir</span>
                              <ExternalLink className="w-3 h-3" />
                            </a>
                          )}
                        </div>

                        {src.notes && (
                          <p className="text-xs text-[#8b949e] leading-relaxed">
                            {src.notes}
                          </p>
                        )}

                        <div className="pt-3 border-t border-[#30363d] flex items-center justify-between gap-3 text-xs">
                          <span className="text-[#8b949e] tabular-nums">
                            Última actualización:{' '}
                            {formatShortDate(src.lastSyncedAt)}
                          </span>
                          <div className="flex items-center gap-2">
                            <button
                              type="button"
                              onClick={() => handleMarkSourceSynced(src.id)}
                              className="inline-flex items-center gap-1 px-2.5 py-1.5 font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                            >
                              <RefreshCw className="w-3 h-3" />
                              <span>Marcar al día</span>
                            </button>
                            {collections.length > 0 && (
                              <button
                                type="button"
                                onClick={() => setShowImportModal(true)}
                                className="px-2.5 py-1.5 font-medium text-white bg-[#1f6feb] rounded-lg hover:bg-[#388bfd] cursor-pointer"
                              >
                                Importar lote
                              </button>
                            )}
                          </div>
                        </div>
                      </div>
                    );
                  })}
                </div>
              )}
            </div>
          )}

          {/* SOLARIS 1.618 PRO TAB */}
          {activeTab === 'solaris' && (
            <SolarisScannerPanel
              onWorkspaceChanged={fetchAllWorkspaceData}
              onNavigateToVault={() => setActiveTab('vault')}
            />
          )}

          {/* AI PHOTO STUDIO TAB */}
          {activeTab === 'studio' && (
            <StudioPhotoPanel onWorkspaceChanged={fetchAllWorkspaceData} />
          )}

          {/* SYSTEM RECONSTRUCTION STUDIO TAB */}
          {activeTab === 'system-studio' && (
            <SystemStudioPanel
              messages={studioMessages}
              onMarkMessageApplied={handleMarkStudioMessageApplied}
              prompt={studioPrompt}
              onPromptChange={setStudioPrompt}
              model={studioModel}
              onModelChange={setStudioModel}
              attachments={studioAttachments}
              onAddAttachment={handleAddStudioAttachment}
              onRemoveAttachment={handleRemoveStudioAttachment}
              onSubmitPrompt={handleSubmitStudioPrompt}
              submitting={studioSubmitting}
              studioError={studioError}
              summary={summary}
              onWorkspaceChanged={fetchAllWorkspaceData}
              onNavigateToVault={() => setActiveTab('vault')}
            />
          )}

          {/* ATTACHED ARCHIVE TAB */}
          {activeTab === 'archive' && (
            <AttachedArchivePanel
              onWorkspaceChanged={fetchAllWorkspaceData}
              onOpenStudio={() => setActiveTab('studio')}
              onOpenSolaris={() => setActiveTab('solaris')}
            />
          )}

          {/* GITHUB & VAULT TAB */}
          {activeTab === 'vault' && (
            <GitHubVaultPanel
              collections={collections}
              onWorkspaceChanged={fetchAllWorkspaceData}
            />
          )}

          {/* SCHEMA TAB */}
          {activeTab === 'schema' && (
            <div className="space-y-6">
              <div>
                <h1 className="font-display text-xl font-bold text-white">
                  Arquitectura Relacional en Cloud SQL
                </h1>
                <p className="text-sm text-[#8b949e] mt-0.5">
                  Modelo PostgreSQL administrado con Drizzle ORM y verificación por cuenta.
                </p>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
                {[
                  {
                    table: 'users',
                    desc: 'Identidades sincronizadas de Firebase Auth, perfil y hash de bóveda.',
                    cols: [
                      'id: serial PK',
                      'uid: text UNIQUE NOT NULL',
                      'email: text NOT NULL',
                      'photo_url: text',
                      'linked_account: text',
                      'vault_passcode_hash: text',
                      'created_at: timestamp',
                    ],
                  },
                  {
                    table: 'data_collections',
                    desc: 'Colecciones lógicas y definición de campos dinámicos.',
                    cols: [
                      'id: serial PK',
                      'user_id: integer FK -> users.id',
                      'name: text NOT NULL',
                      'category: text NOT NULL',
                      'source_origin: text',
                      'schema_fields: jsonb',
                    ],
                  },
                  {
                    table: 'data_records',
                    desc: 'Registros estructurados en JSONB vinculados a colecciones.',
                    cols: [
                      'id: serial PK',
                      'user_id: integer FK -> users.id',
                      'collection_id: integer FK -> data_collections.id',
                      'record_key: text NOT NULL',
                      'status: text NOT NULL',
                      'payload: jsonb NOT NULL',
                    ],
                  },
                  {
                    table: 'data_sources',
                    desc: 'Registro de nodos y portales externos (Sistemobile).',
                    cols: [
                      'id: serial PK',
                      'user_id: integer FK -> users.id',
                      'name: text NOT NULL',
                      'endpoint_url: text NOT NULL',
                      'source_type: text NOT NULL',
                      'last_synced_at: timestamp',
                    ],
                  },
                  {
                    table: 'github_publications',
                    desc: 'Carpetas automáticas generadas al publicar análisis en GitHub.',
                    cols: [
                      'id: serial PK',
                      'user_id: integer FK -> users.id',
                      'repo_full_name: text NOT NULL',
                      'folder_path: text NOT NULL',
                      'backup_folder_id: integer FK -> vault_folders.id',
                      'files_manifest: jsonb',
                    ],
                  },
                  {
                    table: 'vault_folders / vault_files',
                    desc: 'Bóveda protegida por contraseña para respaldos automáticos.',
                    cols: [
                      'id: serial PK',
                      'folder_id: integer FK -> vault_folders.id',
                      'folder_path: text NOT NULL',
                      'file_name: text NOT NULL',
                      'checksum_sha256: text',
                      'content_text: text NOT NULL',
                    ],
                  },
                ].map((tbl) => (
                  <div
                    key={tbl.table}
                    className="bg-[#161b22] border border-[#30363d] rounded-xl p-5"
                  >
                    <h2 className="font-mono text-sm font-semibold text-white">
                      {tbl.table}
                    </h2>
                    <p className="text-xs text-[#8b949e] mt-1">{tbl.desc}</p>
                    <ul className="mt-4 space-y-1.5 border-t border-[#30363d] pt-3">
                      {tbl.cols.map((col) => (
                        <li
                          key={col}
                          className="font-mono text-xs text-[#a5d6ff]"
                        >
                          {col}
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* PROFILE TAB */}
          {activeTab === 'profile' && (
            <ProfilePanel
              cloudUser={cloudUser}
              firebaseUid={firebaseUser.uid}
              firebaseEmail={firebaseUser.email ?? ''}
              firebaseEmailVerified={firebaseUser.emailVerified}
              firebaseDisplayName={firebaseUser.displayName ?? ''}
              firebasePhotoUrl={firebaseUser.photoURL ?? ''}
              summary={summary}
              onProfileUpdated={(updated) => {
                setCloudUser(updated);
                setAvatarFailed(false);
              }}
              onSwitchGoogleAccount={handleSwitchGoogleAccount}
              onSignOut={handleSignOut}
            />
          )}
        </main>
      </div>

      {/* Modals */}
      {showCollectionModal && (
        <CollectionModal
          initial={editingCollection}
          onClose={() => {
            setShowCollectionModal(false);
            setEditingCollection(null);
          }}
          onSave={handleSaveCollection}
        />
      )}

      {showRecordModal && collections.length > 0 && (
        <RecordModal
          collections={collections}
          initial={editingRecord}
          defaultCollectionId={
            filterCollectionId === 'all' ? collections[0]?.id : filterCollectionId
          }
          onClose={() => {
            setShowRecordModal(false);
            setEditingRecord(null);
          }}
          onSave={handleSaveRecord}
        />
      )}

      {showImportModal && collections.length > 0 && (
        <BulkImportModal
          collections={collections}
          defaultCollectionId={
            filterCollectionId === 'all' ? collections[0]?.id : filterCollectionId
          }
          onClose={() => setShowImportModal(false)}
          onImport={handleBulkImport}
        />
      )}

      {showSourceModal && (
        <SourceModal
          onClose={() => setShowSourceModal(false)}
          onSave={handleCreateSource}
        />
      )}

      <PublishStudioDrawer
        open={publishDrawerOpen}
        activeTab={publishDrawerTab}
        onTabChange={setPublishDrawerTab}
        onClose={() => setPublishDrawerOpen(false)}
        summary={summary}
        userEmail={profileEmail}
        linkedAccount={cloudUser?.linkedAccount || ''}
        onWorkspaceChanged={fetchAllWorkspaceData}
        onOpenFullVault={() => setActiveTab('vault')}
        onOpenFullSystemStudio={() => setActiveTab('system-studio')}
        studioMessages={studioMessages}
        studioPrompt={studioPrompt}
        onStudioPromptChange={setStudioPrompt}
        studioModel={studioModel}
        onStudioModelChange={setStudioModel}
        studioAttachments={studioAttachments}
        onAddStudioAttachment={handleAddStudioAttachment}
        onRemoveStudioAttachment={handleRemoveStudioAttachment}
        onSubmitStudioPrompt={handleSubmitStudioPrompt}
        studioSubmitting={studioSubmitting}
        studioError={studioError}
      />
    </div>
  );
}
