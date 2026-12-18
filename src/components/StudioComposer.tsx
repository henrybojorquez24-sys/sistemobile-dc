import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type KeyboardEvent,
} from 'react';
import {
  ArrowUp,
  Camera,
  ChevronDown,
  FileCode2,
  FolderOpen,
  HardDrive,
  Loader2,
  Mic,
  MicOff,
  Plus,
  RefreshCw,
  Search,
  Upload,
  X,
} from 'lucide-react';
import {
  downloadGoogleDriveFileForStudio,
  listGoogleDriveFiles,
  type DriveFileSummary,
} from '../lib/firebase.ts';
import type { StudioAttachment, StudioModelId } from '../types/cloud.ts';

interface StudioComposerProps {
  prompt: string;
  onPromptChange: (value: string) => void;
  model: StudioModelId;
  onModelChange: (model: StudioModelId) => void;
  attachments: StudioAttachment[];
  onAddAttachment: (attachment: StudioAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  onSubmit: () => Promise<void> | void;
  submitting: boolean;
  variant?: 'sidebar' | 'workspace';
}

const MODEL_OPTIONS: Array<{ id: StudioModelId; label: string; shortLabel: string }> = [
  { id: 'gemini-4-hydrogen', label: 'Default · GAMETA 4 Hydrogen', shortLabel: 'Default · GAMETA' },
  { id: 'gemini-3.8-flash', label: 'GAMETA 3.8 Flash', shortLabel: 'GAMETA 3.8' },
  { id: 'gemini-3.5-flash-lite', label: 'GAMETA 3.5 Flash-Lite', shortLabel: 'GAMETA Lite' },
];

interface SpeechRecognitionAlternativeLike {
  transcript?: string;
}

interface SpeechRecognitionResultLike {
  0?: SpeechRecognitionAlternativeLike;
}

interface SpeechRecognitionEventLike {
  results?: ArrayLike<SpeechRecognitionResultLike>;
}

interface SpeechRecognitionLike {
  lang: string;
  interimResults: boolean;
  maxAlternatives: number;
  onresult: ((event: SpeechRecognitionEventLike) => void) | null;
  onerror: (() => void) | null;
  onend: (() => void) | null;
  start: () => void;
  stop: () => void;
}

type SpeechRecognitionCtor = new () => SpeechRecognitionLike;

function readFileAsAttachment(file: File): Promise<StudioAttachment> {
  return new Promise((resolve, reject) => {
    const id = `att-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
    if (
      file.type === 'image/jpeg' ||
      file.type === 'image/png' ||
      file.type === 'image/webp'
    ) {
      if (file.size > 4_000_000) {
        reject(new Error(`"${file.name}" supera el límite de 4 MB para imágenes.`));
        return;
      }
      const reader = new FileReader();
      reader.onload = () =>
        resolve({
          id,
          name: file.name,
          mimeType: file.type,
          source: 'upload',
          kind: 'image',
          dataUrl: String(reader.result),
          sizeBytes: file.size,
        });
      reader.onerror = () => reject(new Error(`No se pudo leer "${file.name}".`));
      reader.readAsDataURL(file);
      return;
    }

    if (file.size > 1_000_000) {
      reject(new Error(`"${file.name}" supera el límite de 1 MB para texto/código.`));
      return;
    }
    const reader = new FileReader();
    reader.onload = () =>
      resolve({
        id,
        name: file.name,
        mimeType: file.type || 'text/plain',
        source: 'upload',
        kind: 'text',
        textContent: String(reader.result).slice(0, 120_000),
        sizeBytes: file.size,
      });
    reader.onerror = () => reject(new Error(`No se pudo leer "${file.name}".`));
    reader.readAsText(file);
  });
}

export function StudioComposer({
  prompt,
  onPromptChange,
  model,
  onModelChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onSubmit,
  submitting,
  variant = 'sidebar',
}: StudioComposerProps) {
  const [menuOpen, setMenuOpen] = useState(false);
  const [modelMenuOpen, setModelMenuOpen] = useState(false);
  const [localError, setLocalError] = useState<string | null>(null);

  // Voice dictation state
  const [listening, setListening] = useState(false);
  const recognitionRef = useRef<SpeechRecognitionLike | null>(null);

  // Google Drive picker modal state
  const [driveModalOpen, setDriveModalOpen] = useState(false);
  const [driveFiles, setDriveFiles] = useState<DriveFileSummary[]>([]);
  const [driveSearch, setDriveSearch] = useState('');
  const [driveLoading, setDriveLoading] = useState(false);
  const [driveImportingId, setDriveImportingId] = useState<string | null>(null);
  const [driveError, setDriveError] = useState<string | null>(null);

  // Camera capture modal state
  const [cameraModalOpen, setCameraModalOpen] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const menuContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutsideClick = (ev: MouseEvent) => {
      if (
        menuContainerRef.current &&
        !menuContainerRef.current.contains(ev.target as Node)
      ) {
        setMenuOpen(false);
        setModelMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, []);

  const stopCameraStream = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
  }, []);

  useEffect(() => {
    return () => {
      stopCameraStream();
      recognitionRef.current?.stop();
    };
  }, [stopCameraStream]);

  const handleUploadSelection = async (files: FileList | null) => {
    if (!files || files.length === 0) return;
    setLocalError(null);
    for (const file of Array.from(files).slice(0, 4)) {
      try {
        const att = await readFileAsAttachment(file);
        onAddAttachment(att);
      } catch (err) {
        setLocalError(
          err instanceof Error ? err.message : 'Error al leer el archivo.',
        );
      }
    }
  };

  const loadDriveFiles = useCallback(async (search = '') => {
    setDriveLoading(true);
    setDriveError(null);
    try {
      const list = await listGoogleDriveFiles(search);
      setDriveFiles(list);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : 'No se pudo conectar con Google Drive.',
      );
    } finally {
      setDriveLoading(false);
    }
  }, []);

  const openGoogleDrivePicker = () => {
    setMenuOpen(false);
    setDriveModalOpen(true);
    void loadDriveFiles(driveSearch);
  };

  const handlePickDriveFile = async (file: DriveFileSummary) => {
    setDriveImportingId(file.id);
    setDriveError(null);
    try {
      const downloaded = await downloadGoogleDriveFileForStudio(file);
      onAddAttachment({
        id: `drive-${file.id}-${Date.now()}`,
        name: downloaded.name,
        mimeType: downloaded.mimeType,
        source: 'google_drive',
        kind: downloaded.kind,
        dataUrl: downloaded.dataUrl,
        textContent: downloaded.textContent,
      });
      setDriveModalOpen(false);
    } catch (err) {
      setDriveError(
        err instanceof Error
          ? err.message
          : 'No se pudo importar el archivo desde Google Drive.',
      );
    } finally {
      setDriveImportingId(null);
    }
  };

  const openCameraCapture = async () => {
    setMenuOpen(false);
    setCameraError(null);
    setCameraModalOpen(true);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Tu navegador no permite acceso a la cámara en este visor.');
      return;
    }
    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: {
          facingMode: 'environment',
          width: { ideal: 1280 },
          height: { ideal: 720 },
        },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
      }
    } catch (err) {
      setCameraError(
        err instanceof Error
          ? err.message
          : 'No se pudo acceder a la cámara del dispositivo.',
      );
    }
  };

  const handleSnapCameraPhoto = () => {
    const vid = videoRef.current;
    if (!vid || vid.videoWidth === 0) return;
    const canvas = document.createElement('canvas');
    const scale = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight));
    canvas.width = Math.round(vid.videoWidth * scale);
    canvas.height = Math.round(vid.videoHeight * scale);
    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.drawImage(vid, 0, 0, canvas.width, canvas.height);
    const dataUrl = canvas.toDataURL('image/jpeg', 0.88);
    onAddAttachment({
      id: `cam-${Date.now()}`,
      name: `camara-estudio-${new Date().toLocaleTimeString('es-ES').replace(/:/g, '-')}.jpg`,
      mimeType: 'image/jpeg',
      source: 'camera',
      kind: 'image',
      dataUrl,
    });
    stopCameraStream();
    setCameraModalOpen(false);
  };

  const toggleVoiceDictation = () => {
    setLocalError(null);
    if (listening) {
      recognitionRef.current?.stop();
      setListening(false);
      return;
    }

    const win = window as unknown as {
      SpeechRecognition?: SpeechRecognitionCtor;
      webkitSpeechRecognition?: SpeechRecognitionCtor;
    };
    const RecognitionCtor =
      win.SpeechRecognition || win.webkitSpeechRecognition;

    if (!RecognitionCtor) {
      setLocalError('El dictado por voz no está disponible en este navegador.');
      return;
    }

    const recognition = new RecognitionCtor();
    recognition.lang = 'es-MX';
    recognition.interimResults = false;
    recognition.maxAlternatives = 1;
    recognition.onresult = (event) => {
      const transcript = event.results?.[0]?.[0]?.transcript?.trim();
      if (transcript) {
        onPromptChange(prompt ? `${prompt} ${transcript}` : transcript);
      }
    };
    recognition.onerror = () => {
      setListening(false);
    };
    recognition.onend = () => {
      setListening(false);
    };
    recognitionRef.current = recognition;
    setListening(true);
    recognition.start();
  };

  const handleKeyDown = (e: KeyboardEvent<HTMLTextAreaElement>) => {
    if (e.key === 'Enter' && !e.shiftKey) {
      e.preventDefault();
      if (prompt.trim() && !submitting) {
        void onSubmit();
      }
    }
  };

  const activeModelMeta =
    MODEL_OPTIONS.find((m) => m.id === model) ?? MODEL_OPTIONS[0];

  const isSidebar = variant === 'sidebar';

  return (
    <div ref={menuContainerRef} className="relative">
      {/* + Attachment Popover (Upload files, Google Drive, Camera) */}
      {menuOpen && (
        <div
          role="menu"
          className="absolute bottom-full left-0 mb-2 w-56 rounded-xl bg-[#1a3488] border border-[#388bfd]/70 shadow-2xl p-1.5 z-30 space-y-0.5"
        >
          <button
            type="button"
            role="menuitem"
            onClick={() => {
              setMenuOpen(false);
              fileInputRef.current?.click();
            }}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-white rounded-lg hover:bg-[#2549b8] transition-colors cursor-pointer text-left"
          >
            <Upload className="w-4 h-4 shrink-0 text-[#93c5fd]" />
            <span>Upload files</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={openGoogleDrivePicker}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-white rounded-lg hover:bg-[#2549b8] transition-colors cursor-pointer text-left"
          >
            <HardDrive className="w-4 h-4 shrink-0 text-[#93c5fd]" />
            <span>Google Drive</span>
          </button>

          <button
            type="button"
            role="menuitem"
            onClick={() => void openCameraCapture()}
            className="w-full flex items-center gap-2.5 px-3 py-2 text-xs font-medium text-white rounded-lg hover:bg-[#2549b8] transition-colors cursor-pointer text-left"
          >
            <Camera className="w-4 h-4 shrink-0 text-[#93c5fd]" />
            <span>Camera</span>
          </button>
        </div>
      )}

      {/* Model Selector Popover */}
      {modelMenuOpen && (
        <div className="absolute bottom-full left-10 mb-2 w-56 rounded-xl bg-[#161b22] border border-[#30363d] shadow-2xl p-1.5 z-30 space-y-0.5">
          {MODEL_OPTIONS.map((opt) => (
            <button
              key={opt.id}
              type="button"
              onClick={() => {
                onModelChange(opt.id);
                setModelMenuOpen(false);
              }}
              className={`w-full flex items-center justify-between px-3 py-2 text-xs rounded-lg cursor-pointer text-left ${
                opt.id === model
                  ? 'bg-[#1f6feb]/20 text-white font-semibold'
                  : 'text-[#8b949e] hover:bg-[#21262d] hover:text-white'
              }`}
            >
              <span className="truncate">{opt.label}</span>
            </button>
          ))}
        </div>
      )}

      {/* Hidden File Input */}
      <input
        ref={fileInputRef}
        type="file"
        multiple
        accept="image/jpeg,image/png,image/webp,.json,.csv,.txt,.md,.ts,.tsx,.js,.jsx,.html,.sql"
        className="hidden"
        onChange={(e) => {
          void handleUploadSelection(e.target.files);
          e.target.value = '';
        }}
      />

      {localError && (
        <div className="mb-2 px-2.5 py-1.5 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-[11px] text-[#ff7b72] flex items-center justify-between gap-2">
          <span className="truncate">{localError}</span>
          <button
            type="button"
            onClick={() => setLocalError(null)}
            className="shrink-0 cursor-pointer"
          >
            <X className="w-3 h-3" />
          </button>
        </div>
      )}

      {/* Composer Surface */}
      <div
        className={`bg-[#0d1117] border border-[#30363d] focus-within:border-[#58a6ff] rounded-xl transition-colors ${
          isSidebar ? 'p-2.5' : 'p-3.5'
        }`}
      >
        {attachments.length > 0 && (
          <div className="flex flex-wrap gap-1.5 mb-2">
            {attachments.map((att) => (
              <span
                key={att.id}
                className="inline-flex items-center gap-1.5 px-2 py-1 rounded-md bg-[#161b22] border border-[#30363d] text-[11px] text-[#f0f6fc] max-w-[180px]"
              >
                {att.kind === 'image' ? (
                  <Camera className="w-3 h-3 text-[#58a6ff] shrink-0" />
                ) : (
                  <FileCode2 className="w-3 h-3 text-[#3fb950] shrink-0" />
                )}
                <span className="truncate">{att.name}</span>
                <button
                  type="button"
                  onClick={() => onRemoveAttachment(att.id)}
                  aria-label={`Quitar ${att.name}`}
                  className="text-[#8b949e] hover:text-[#ff7b72] cursor-pointer shrink-0"
                >
                  <X className="w-3 h-3" />
                </button>
              </span>
            ))}
          </div>
        )}

        <textarea
          rows={isSidebar ? 2 : 3}
          value={prompt}
          onChange={(e) => onPromptChange(e.target.value)}
          onKeyDown={handleKeyDown}
          placeholder={
            isSidebar
              ? 'Haz cambios, agrega funciones, reconstruye...'
              : 'Describe qué módulo, esquema Cloud SQL o interfaz quieres reconstruir en sistemobile DC 🔥...'
          }
          className={`w-full bg-transparent text-[#f0f6fc] placeholder-[#6e7681] resize-none focus:outline-none leading-relaxed ${
            isSidebar ? 'text-xs' : 'text-sm'
          }`}
        />

        <div className="mt-2 pt-1.5 flex items-center justify-between gap-2">
          <div className="flex items-center gap-1.5 min-w-0">
            <button
              type="button"
              onClick={() => {
                setMenuOpen((prev) => !prev);
                setModelMenuOpen(false);
              }}
              aria-label="Adjuntar archivos, Google Drive o cámara"
              title="Adjuntar archivos, Google Drive o cámara"
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors cursor-pointer shrink-0 ${
                menuOpen
                  ? 'bg-[#1f6feb] border-[#58a6ff] text-white'
                  : 'bg-[#161b22] border-[#30363d] text-[#f0f6fc] hover:bg-[#21262d]'
              }`}
            >
              {menuOpen ? (
                <X className="w-3.5 h-3.5" />
              ) : (
                <Plus className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => {
                setModelMenuOpen((prev) => !prev);
                setMenuOpen(false);
              }}
              className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#8b949e] hover:text-white rounded-lg hover:bg-[#161b22] cursor-pointer whitespace-nowrap truncate"
            >
              <span>{isSidebar ? activeModelMeta.shortLabel : activeModelMeta.label}</span>
              <ChevronDown className="w-3 h-3 shrink-0" />
            </button>
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={toggleVoiceDictation}
              aria-label="Dictado por voz"
              title={listening ? 'Detener dictado' : 'Dictar por voz'}
              className={`w-7 h-7 rounded-full flex items-center justify-center border transition-colors cursor-pointer ${
                listening
                  ? 'bg-[#f85149]/20 border-[#f85149] text-[#ff7b72]'
                  : 'bg-[#161b22] border-[#30363d] text-[#8b949e] hover:text-white hover:bg-[#21262d]'
              }`}
            >
              {listening ? (
                <MicOff className="w-3.5 h-3.5" />
              ) : (
                <Mic className="w-3.5 h-3.5" />
              )}
            </button>

            <button
              type="button"
              onClick={() => void onSubmit()}
              disabled={submitting || !prompt.trim()}
              aria-label="Reconstruir con el Estudio"
              title="Enviar al Estudio del Sistema"
              className="w-7 h-7 rounded-full flex items-center justify-center bg-[#1f6feb] hover:bg-[#388bfd] text-white disabled:opacity-40 transition-colors cursor-pointer"
            >
              {submitting ? (
                <Loader2 className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <ArrowUp className="w-3.5 h-3.5" />
              )}
            </button>
          </div>
        </div>
      </div>

      {/* Google Drive Picker Modal */}
      {driveModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[#30363d] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2">
                <HardDrive className="w-4 h-4 text-[#58a6ff]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Importar desde Google Drive
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setDriveModalOpen(false)}
                className="p-1 text-[#8b949e] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              <div className="flex gap-2">
                <div className="relative flex-1">
                  <Search className="w-3.5 h-3.5 text-[#8b949e] absolute left-3 top-1/2 -translate-y-1/2" />
                  <input
                    type="text"
                    value={driveSearch}
                    onChange={(e) => setDriveSearch(e.target.value)}
                    onKeyDown={(e) => {
                      if (e.key === 'Enter') {
                        e.preventDefault();
                        void loadDriveFiles(driveSearch);
                      }
                    }}
                    placeholder="Buscar archivo en tu Google Drive..."
                    className="w-full pl-8 pr-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                  />
                </div>
                <button
                  type="button"
                  onClick={() => void loadDriveFiles(driveSearch)}
                  disabled={driveLoading}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                >
                  <RefreshCw
                    className={`w-3.5 h-3.5 ${driveLoading ? 'animate-spin' : ''}`}
                  />
                  <span>Buscar</span>
                </button>
              </div>

              {driveError && (
                <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72] flex items-center justify-between gap-2">
                  <span>{driveError}</span>
                  <button
                    type="button"
                    onClick={() => void loadDriveFiles(driveSearch)}
                    className="px-2.5 py-1 rounded bg-[#21262d] text-white border border-[#30363d] hover:bg-[#30363d] shrink-0 cursor-pointer"
                  >
                    Conectar
                  </button>
                </div>
              )}

              <div className="border border-[#30363d] bg-[#0d1117] rounded-lg max-h-72 overflow-y-auto divide-y divide-[#30363d]">
                {driveLoading ? (
                  <div className="p-6 text-center text-xs text-[#8b949e]">
                    Cargando archivos de Google Drive...
                  </div>
                ) : driveFiles.length === 0 ? (
                  <div className="p-6 text-center text-xs text-[#8b949e]">
                    <FolderOpen className="w-5 h-5 mx-auto mb-1.5 text-[#6e7681]" />
                    <p>No se encontraron archivos con ese filtro.</p>
                  </div>
                ) : (
                  driveFiles.map((file) => (
                    <div
                      key={file.id}
                      className="px-3.5 py-2.5 flex items-center justify-between gap-3 hover:bg-[#161b22]"
                    >
                      <div className="min-w-0">
                        <p className="text-xs font-medium text-white truncate">
                          {file.name}
                        </p>
                        <p className="text-[11px] font-mono text-[#8b949e] truncate">
                          {file.mimeType}
                        </p>
                      </div>
                      <button
                        type="button"
                        disabled={driveImportingId === file.id}
                        onClick={() => void handlePickDriveFile(file)}
                        className="px-2.5 py-1.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-50 cursor-pointer shrink-0 whitespace-nowrap"
                      >
                        {driveImportingId === file.id
                          ? 'Cargando...'
                          : 'Adjuntar'}
                      </button>
                    </div>
                  ))
                )}
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Camera Capture Modal */}
      {cameraModalOpen && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-lg overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[#30363d] flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Camera className="w-4 h-4 text-[#58a6ff]" />
                <h3 className="font-display text-sm font-semibold text-white">
                  Capturar para el Estudio del Sistema
                </h3>
              </div>
              <button
                type="button"
                onClick={() => {
                  stopCameraStream();
                  setCameraModalOpen(false);
                }}
                className="p-1 text-[#8b949e] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4">
              {cameraError ? (
                <div className="p-4 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-xs text-[#ff7b72]">
                  {cameraError}
                </div>
              ) : (
                <div className="rounded-xl overflow-hidden bg-[#010409] border border-[#30363d] aspect-video">
                  <video
                    ref={videoRef}
                    autoPlay
                    playsInline
                    muted
                    className="w-full h-full object-cover"
                  />
                </div>
              )}

              <div className="flex justify-end gap-2">
                <button
                  type="button"
                  onClick={() => {
                    stopCameraStream();
                    setCameraModalOpen(false);
                  }}
                  className="px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                >
                  Cancelar
                </button>
                {!cameraError && (
                  <button
                    type="button"
                    onClick={handleSnapCameraPhoto}
                    className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer"
                  >
                    <Camera className="w-3.5 h-3.5" />
                    <span>Capturar y adjuntar</span>
                  </button>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
