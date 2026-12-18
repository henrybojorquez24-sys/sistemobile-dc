import { useEffect, useRef, useState, type FormEvent } from 'react';
import {
  Camera,
  CheckCircle2,
  Database,
  LogOut,
  Mail,
  RefreshCw,
  Save,
  Shield,
  UserCircle2,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type { CloudUser, WorkspaceSummary } from '../types/cloud.ts';

const MSNDIGITAL_EMAILS = ['msn@msn.com', 'scaner18@msndigital.com'] as const;
const DEFAULT_LINKED_ACCOUNTS = MSNDIGITAL_EMAILS.join(', ');

interface ProfilePanelProps {
  cloudUser: CloudUser | null;
  firebaseUid?: string;
  firebaseEmail: string;
  firebaseEmailVerified?: boolean;
  firebaseDisplayName: string;
  firebasePhotoUrl: string;
  summary: WorkspaceSummary;
  onProfileUpdated: (updatedUser: CloudUser) => void;
  onSwitchGoogleAccount: () => Promise<void>;
  onSignOut: () => Promise<void>;
}

function safeAvatarSrc(raw: string): string | null {
  const trimmed = raw.trim();
  if (!trimmed) return null;
  if (/^data:image\/(?:jpeg|png|webp);base64,[A-Za-z0-9+/=]+$/.test(trimmed)) {
    return trimmed;
  }
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol === 'http:' || parsed.protocol === 'https:') {
      return parsed.toString();
    }
    return null;
  } catch {
    return null;
  }
}

function resizeAvatarToDataUrl(file: File): Promise<string> {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const img = new Image();
      img.onload = () => {
        const size = 256;
        const canvas = document.createElement('canvas');
        canvas.width = size;
        canvas.height = size;
        const ctx = canvas.getContext('2d');
        if (!ctx) {
          reject(new Error('No se pudo procesar la foto de perfil.'));
          return;
        }
        const minSide = Math.min(img.width, img.height);
        const sx = (img.width - minSide) / 2;
        const sy = (img.height - minSide) / 2;
        ctx.drawImage(img, sx, sy, minSide, minSide, 0, 0, size, size);
        resolve(canvas.toDataURL('image/jpeg', 0.86));
      };
      img.onerror = () => reject(new Error('Imagen no válida.'));
      img.src = String(reader.result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo.'));
    reader.readAsDataURL(file);
  });
}

function formatDate(iso: string | undefined): string {
  if (!iso) return '—';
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

export function ProfilePanel({
  cloudUser,
  firebaseUid,
  firebaseEmail,
  firebaseEmailVerified,
  firebaseDisplayName,
  firebasePhotoUrl,
  summary,
  onProfileUpdated,
  onSwitchGoogleAccount,
  onSignOut,
}: ProfilePanelProps) {
  const effectivePhoto = cloudUser?.photoUrl || firebasePhotoUrl || '';
  const effectiveName = cloudUser?.displayName || firebaseDisplayName || '';
  const effectiveEmail = cloudUser?.email || firebaseEmail || '';

  const [displayName, setDisplayName] = useState(effectiveName);
  const [photoUrl, setPhotoUrl] = useState(effectivePhoto);
  const [linkedAccount, setLinkedAccount] = useState(
    cloudUser?.linkedAccount || DEFAULT_LINKED_ACCOUNTS,
  );
  const [bio, setBio] = useState(cloudUser?.bio || '');

  const [saving, setSaving] = useState(false);
  const [switching, setSwitching] = useState(false);
  const [saveMessage, setSaveMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [photoLoadFailed, setPhotoLoadFailed] = useState(false);

  const avatarInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    setDisplayName(cloudUser?.displayName || firebaseDisplayName || '');
    setPhotoUrl(cloudUser?.photoUrl || firebasePhotoUrl || '');
    setLinkedAccount(cloudUser?.linkedAccount || DEFAULT_LINKED_ACCOUNTS);
    setBio(cloudUser?.bio || '');
    setPhotoLoadFailed(false);
  }, [cloudUser, firebaseDisplayName, firebasePhotoUrl]);

  const validatedAvatarSrc = safeAvatarSrc(photoUrl);

  const initials = (displayName || effectiveEmail || 'SD')
    .trim()
    .slice(0, 2)
    .toUpperCase();

  const handleUploadAvatar = async (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Selecciona una imagen JPG, PNG o WEBP.');
      return;
    }
    setErrorMessage(null);
    try {
      const croppedDataUrl = await resizeAvatarToDataUrl(file);
      setPhotoUrl(croppedDataUrl);
      setPhotoLoadFailed(false);
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo cargar la foto.',
      );
    }
  };

  const persistProfile = async (overrideLinkedAccount?: string) => {
    setSaving(true);
    setErrorMessage(null);
    setSaveMessage(null);
    try {
      const nextLinked = (overrideLinkedAccount ?? linkedAccount).trim();
      const res = await authFetch('/api/me', {
        method: 'PATCH',
        body: JSON.stringify({
          displayName: displayName.trim(),
          photoUrl: photoUrl.trim(),
          linkedAccount: nextLinked,
          bio: bio.trim(),
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo actualizar el perfil.');
      }
      setLinkedAccount(data.user.linkedAccount || nextLinked);
      onProfileUpdated(data.user);
      setSaveMessage('Perfil actualizado y guardado en Cloud SQL.');
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al guardar el perfil.',
      );
    } finally {
      setSaving(false);
    }
  };

  const handleSave = async (e: FormEvent) => {
    e.preventDefault();
    await persistProfile();
  };

  const handleSelectMsnEmail = async (value: string) => {
    setLinkedAccount(value);
    await persistProfile(value);
  };

  const handleSwitchAccount = async () => {
    setSwitching(true);
    setErrorMessage(null);
    try {
      await onSwitchGoogleAccount();
    } catch (err) {
      setErrorMessage(
        err instanceof Error
          ? err.message
          : 'No se pudo cambiar de cuenta.',
      );
    } finally {
      setSwitching(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
        <div className="flex items-center gap-5 min-w-0">
          <div className="relative shrink-0">
            <div className="w-20 h-20 rounded-full overflow-hidden bg-[#0d1117] border-2 border-[#30363d] flex items-center justify-center">
              {validatedAvatarSrc && !photoLoadFailed ? (
                <img
                  src={validatedAvatarSrc}
                  alt={displayName || 'Foto de perfil'}
                  referrerPolicy="no-referrer"
                  onError={() => setPhotoLoadFailed(true)}
                  className="w-full h-full object-cover"
                />
              ) : (
                <span className="font-display text-xl font-bold text-white">
                  {initials}
                </span>
              )}
            </div>
            <button
              type="button"
              onClick={() => avatarInputRef.current?.click()}
              title="Cambiar foto circular de perfil"
              aria-label="Cambiar foto de perfil"
              className="absolute -bottom-1 -right-1 w-8 h-8 rounded-full bg-[#1f6feb] border-2 border-[#161b22] text-white grid place-items-center hover:bg-[#388bfd] cursor-pointer"
            >
              <Camera className="w-3.5 h-3.5" />
            </button>
            <input
              ref={avatarInputRef}
              type="file"
              accept="image/jpeg,image/png,image/webp"
              className="hidden"
              onChange={(e) => {
                const f = e.target.files?.[0];
                if (f) void handleUploadAvatar(f);
              }}
            />
          </div>

          <div className="min-w-0">
            <h1 className="font-display text-2xl font-bold text-white truncate">
              {displayName || 'Perfil Registrado'}
            </h1>
            <p className="text-sm font-mono text-[#58a6ff] truncate mt-0.5">
              {effectiveEmail}
            </p>
            <p className="text-xs text-[#8b949e] mt-1">
              msndigital:{' '}
              <span className="font-mono text-[#f0f6fc]">
                {linkedAccount || DEFAULT_LINKED_ACCOUNTS}
              </span>{' '}
              · Rol <span className="text-[#f0f6fc]">{cloudUser?.role || 'member'}</span>
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2.5 shrink-0">
          <button
            type="button"
            onClick={handleSwitchAccount}
            disabled={switching}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] disabled:opacity-50 cursor-pointer whitespace-nowrap"
          >
            <RefreshCw className="w-3.5 h-3.5" />
            <span>
              {switching ? 'Cambiando...' : 'Cambiar cuenta SXcaner'}
            </span>
          </button>
          <button
            type="button"
            onClick={() => void onSignOut()}
            className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#ff7b72] bg-[#f85149]/10 border border-[#f85149]/30 rounded-lg hover:bg-[#f85149]/20 cursor-pointer whitespace-nowrap"
          >
            <LogOut className="w-3.5 h-3.5" />
            <span>Cerrar sesión</span>
          </button>
        </div>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
        >
          {errorMessage}
        </div>
      )}

      {saveMessage && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{saveMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <form
          onSubmit={handleSave}
          className="lg:col-span-7 bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-4"
        >
          <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
            <h2 className="font-display text-base font-semibold text-white">
              Datos del Perfil Registrado
            </h2>
            <UserCircle2 className="w-4 h-4 text-[#8b949e]" />
          </div>

          {/* Quick selector for msndigital emails */}
          <div className="p-3.5 bg-[#0d1117] border border-[#30363d] rounded-lg space-y-2.5">
            <div className="flex items-center justify-between gap-2">
              <span className="text-xs font-medium text-[#f0f6fc]">
                Correos de cuenta en msndigital
              </span>
              <span className="text-[11px] text-[#8b949e]">
                Clic para activar y guardar
              </span>
            </div>
            <div className="flex flex-wrap gap-2">
              {MSNDIGITAL_EMAILS.map((emailOption) => {
                const isSelected = linkedAccount.includes(emailOption);
                return (
                  <button
                    key={emailOption}
                    type="button"
                    disabled={saving}
                    onClick={() => void handleSelectMsnEmail(emailOption)}
                    className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-mono rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                      isSelected
                        ? 'bg-[#1f6feb]/20 border-[#58a6ff] text-white'
                        : 'bg-[#21262d] border-[#30363d] text-[#8b949e] hover:text-white hover:bg-[#30363d]'
                    }`}
                  >
                    <Mail className="w-3 h-3 text-[#58a6ff]" />
                    <span>{emailOption}</span>
                  </button>
                );
              })}
              <button
                type="button"
                disabled={saving}
                onClick={() => void handleSelectMsnEmail(DEFAULT_LINKED_ACCOUNTS)}
                className={`inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer transition-colors whitespace-nowrap ${
                  linkedAccount === DEFAULT_LINKED_ACCOUNTS
                    ? 'bg-[#238636]/20 border-[#2ea043] text-[#3fb950]'
                    : 'bg-[#21262d] border-[#30363d] text-[#8b949e] hover:text-white hover:bg-[#30363d]'
                }`}
              >
                <span>Vincular ambos</span>
              </button>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Nombre visible
              </label>
              <input
                type="text"
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Tu nombre en sistemobile DC"
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Correo / Cuenta vinculada msndigital
              </label>
              <input
                type="text"
                value={linkedAccount}
                onChange={(e) => setLinkedAccount(e.target.value)}
                placeholder="msn@msn.com, scaner18@msndigital.com"
                className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              URL o foto circular de perfil (puedes subir imagen con el botón de cámara)
            </label>
            <input
              type="text"
              value={photoUrl}
              onChange={(e) => {
                setPhotoUrl(e.target.value);
                setPhotoLoadFailed(false);
              }}
              placeholder="https://... o sube una imagen desde tu dispositivo"
              className="w-full px-3 py-2 text-xs font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Notas del perfil / arquitectura
            </label>
            <textarea
              rows={3}
              value={bio}
              onChange={(e) => setBio(e.target.value)}
              placeholder="Ej. Cuentas msndigital: msn@msn.com y scaner18@msndigital.com"
              className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div className="pt-2 flex justify-end">
            <button
              type="submit"
              disabled={saving}
              className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer whitespace-nowrap"
            >
              <Save className="w-3.5 h-3.5" />
              <span>{saving ? 'Guardando...' : 'Guardar perfil'}</span>
            </button>
          </div>
        </form>

        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-4">
            <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
              <h2 className="font-display text-base font-semibold text-white">
                Registro de Cuenta en Cloud SQL
              </h2>
              <Shield className="w-4 h-4 text-[#58a6ff]" />
            </div>

            <dl className="space-y-3 text-xs">
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e] flex items-center gap-1.5">
                  <Mail className="w-3.5 h-3.5" />
                  <span>Correo de sesión</span>
                </dt>
                <dd className="font-mono text-[#f0f6fc] truncate max-w-[210px] flex items-center gap-1.5">
                  <span className="truncate">{effectiveEmail}</span>
                  {firebaseEmailVerified && (
                    <span
                      title="Correo verificado en Firebase"
                      className="text-[10px] font-sans font-semibold text-[#3fb950] shrink-0"
                    >
                      · Verificado
                    </span>
                  )}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e]">msndigital principal</dt>
                <dd className="font-mono text-[#a5d6ff] truncate max-w-[210px]">
                  msn@msn.com
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e]">msndigital secundario</dt>
                <dd className="font-mono text-[#a5d6ff] truncate max-w-[210px]">
                  scaner18@msndigital.com
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e]">ID en Cloud SQL</dt>
                <dd className="font-mono text-[#f0f6fc] tabular-nums">
                  #{cloudUser?.id ?? '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e]">UID Firebase</dt>
                <dd className="font-mono text-[#8b949e] truncate max-w-[190px]">
                  {cloudUser?.uid || firebaseUid || '—'}
                </dd>
              </div>
              <div className="flex items-center justify-between gap-3">
                <dt className="text-[#8b949e]">Fecha de registro</dt>
                <dd className="font-mono text-[#f0f6fc] tabular-nums">
                  {formatDate(cloudUser?.createdAt)}
                </dd>
              </div>
            </dl>

            <div className="pt-4 border-t border-[#30363d] grid grid-cols-2 gap-3">
              <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg">
                <p className="text-[11px] text-[#8b949e]">Colecciones</p>
                <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                  {summary.collectionsCount}
                </p>
              </div>
              <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg">
                <p className="text-[11px] text-[#8b949e]">Registros</p>
                <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                  {summary.recordsCount}
                </p>
              </div>
              <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg">
                <p className="text-[11px] text-[#8b949e]">Publicaciones GitHub</p>
                <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                  {summary.githubPublicationsCount ?? 0}
                </p>
              </div>
              <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg">
                <p className="text-[11px] text-[#8b949e]">Carpetas Bóveda</p>
                <p className="mt-1 font-display text-lg font-bold text-white tabular-nums">
                  {summary.vaultFoldersCount ?? 0}
                </p>
              </div>
            </div>

            <p className="text-[11px] text-[#8b949e] flex items-center gap-1.5 pt-1">
              <Database className="w-3.5 h-3.5 text-[#58a6ff] shrink-0" />
              <span>
                Tus cuentas msn@msn.com y scaner18@msndigital.com quedan asociadas a tu perfil persistente en PostgreSQL.
              </span>
            </p>
          </div>
        </div>
      </div>
    </div>
  );
}
