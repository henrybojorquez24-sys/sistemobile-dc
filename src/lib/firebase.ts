import { initializeApp, getApps, getApp } from 'firebase/app';
import {
  getAuth,
  GoogleAuthProvider,
  onAuthStateChanged,
  signInWithPopup,
  signOut,
  type User,
} from 'firebase/auth';
import firebaseConfig from '../../firebase-applet-config.json';

const app = getApps().length ? getApp() : initializeApp(firebaseConfig);
export const auth = getAuth(app);
export const googleAuthProvider = new GoogleAuthProvider();
googleAuthProvider.addScope('https://www.googleapis.com/auth/drive.readonly');

// In-memory cache only (never localStorage/sessionStorage)
let cachedDriveAccessToken: string | null = null;

onAuthStateChanged(auth, (user: User | null) => {
  if (!user) {
    cachedDriveAccessToken = null;
  }
});

export { onAuthStateChanged, type User };

export const subscribeToAuthState = (
  callback: (user: User | null) => void,
) => onAuthStateChanged(auth, callback);

export const signInWithGoogle = async (
  forceAccountSelect = false,
): Promise<User | null> => {
  const provider = new GoogleAuthProvider();
  provider.addScope('https://www.googleapis.com/auth/drive.readonly');
  if (forceAccountSelect) {
    provider.setCustomParameters({ prompt: 'select_account' });
  }

  try {
    const result = await signInWithPopup(auth, provider);
    const credential = GoogleAuthProvider.credentialFromResult(result);
    if (credential?.accessToken) {
      cachedDriveAccessToken = credential.accessToken;
    }
    return result.user;
  } catch (error) {
    const code = (error as { code?: string })?.code;
    if (
      code === 'auth/popup-closed-by-user' ||
      code === 'auth/cancelled-popup-request'
    ) {
      return null;
    }
    if (code === 'auth/popup-blocked') {
      throw new Error(
        'El navegador bloqueó la ventana emergente de Google. Permite las ventanas emergentes e inténtalo de nuevo.',
      );
    }
    if (code === 'auth/unauthorized-domain') {
      throw new Error(
        'Este dominio aún no está autorizado en Firebase Authentication (local-keyword-h74w7).',
      );
    }
    throw error;
  }
};

export const logOut = async () => {
  cachedDriveAccessToken = null;
  await signOut(auth);
};

export const getDriveAccessToken = (): string | null => cachedDriveAccessToken;

export const requestDriveAccessToken = async (): Promise<string> => {
  if (cachedDriveAccessToken) {
    return cachedDriveAccessToken;
  }
  const result = await signInWithPopup(auth, googleAuthProvider);
  const credential = GoogleAuthProvider.credentialFromResult(result);
  if (!credential?.accessToken) {
    throw new Error(
      'No se recibió el permiso de acceso a Google Drive. Intenta iniciar sesión nuevamente.',
    );
  }
  cachedDriveAccessToken = credential.accessToken;
  return cachedDriveAccessToken;
};

export interface DriveFileSummary {
  id: string;
  name: string;
  mimeType: string;
  size?: string;
  modifiedTime?: string;
  webViewLink?: string;
}

export async function listGoogleDriveFiles(
  searchTerm = '',
): Promise<DriveFileSummary[]> {
  const token = await requestDriveAccessToken();
  const baseQuery = "trashed = false and mimeType != 'application/vnd.google-apps.folder'";
  const escapedSearch = searchTerm.trim().replace(/['\\]/g, '\\$&');
  const q = escapedSearch
    ? `${baseQuery} and name contains '${escapedSearch}'`
    : baseQuery;

  const params = new URLSearchParams({
    pageSize: '25',
    orderBy: 'modifiedTime desc',
    q,
    fields: 'files(id,name,mimeType,size,modifiedTime,webViewLink)',
  });

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files?${params.toString()}`,
    {
      headers: { Authorization: `Bearer ${token}` },
    },
  );

  if (res.status === 401 || res.status === 403) {
    cachedDriveAccessToken = null;
    throw new Error(
      'La sesión de Google Drive expiró o requiere permiso. Vuelve a conectar Google Drive.',
    );
  }

  if (!res.ok) {
    const err = await res.json().catch(() => ({}));
    throw new Error(
      err?.error?.message || 'No se pudieron listar los archivos de Google Drive.',
    );
  }

  const data = (await res.json()) as { files?: DriveFileSummary[] };
  return data.files ?? [];
}

export async function downloadGoogleDriveFileForStudio(
  file: DriveFileSummary,
): Promise<{
  name: string;
  mimeType: string;
  kind: 'image' | 'text';
  dataUrl?: string;
  textContent?: string;
}> {
  const token = await requestDriveAccessToken();
  const isGoogleDoc = file.mimeType.startsWith('application/vnd.google-apps.');

  if (isGoogleDoc) {
    const exportMime =
      file.mimeType === 'application/vnd.google-apps.spreadsheet'
        ? 'text/csv'
        : 'text/plain';
    const res = await fetch(
      `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
        file.id,
      )}/export?mimeType=${encodeURIComponent(exportMime)}`,
      { headers: { Authorization: `Bearer ${token}` } },
    );
    if (!res.ok) {
      throw new Error(`No se pudo exportar "${file.name}" desde Google Drive.`);
    }
    const text = (await res.text()).slice(0, 120_000);
    return {
      name: file.name,
      mimeType: exportMime,
      kind: 'text',
      textContent: text,
    };
  }

  const res = await fetch(
    `https://www.googleapis.com/drive/v3/files/${encodeURIComponent(
      file.id,
    )}?alt=media`,
    { headers: { Authorization: `Bearer ${token}` } },
  );

  if (!res.ok) {
    throw new Error(`No se pudo descargar "${file.name}" desde Google Drive.`);
  }

  if (
    file.mimeType === 'image/jpeg' ||
    file.mimeType === 'image/png' ||
    file.mimeType === 'image/webp'
  ) {
    const blob = await res.blob();
    if (blob.size > 4_000_000) {
      throw new Error('La imagen de Google Drive supera el límite de 4 MB.');
    }
    const dataUrl = await new Promise<string>((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('No se pudo leer la imagen.'));
      reader.readAsDataURL(blob);
    });
    return {
      name: file.name,
      mimeType: file.mimeType,
      kind: 'image',
      dataUrl,
    };
  }

  const text = (await res.text()).slice(0, 120_000);
  return {
    name: file.name,
    mimeType: file.mimeType || 'text/plain',
    kind: 'text',
    textContent: text,
  };
}

export async function authFetch(
  input: string,
  init: RequestInit = {},
): Promise<Response> {
  await auth.authStateReady();
  const user = auth.currentUser;
  if (!user) {
    throw new Error('Debes iniciar sesión para realizar esta acción.');
  }
  const token = await user.getIdToken();
  const headers = new Headers(init.headers);
  headers.set('Authorization', `Bearer ${token}`);
  if (typeof init.body === 'string' && !headers.has('Content-Type')) {
    headers.set('Content-Type', 'application/json');
  }
  return fetch(input, { ...init, headers });
}
