import { useCallback, useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  CheckCircle2,
  Database,
  ExternalLink,
  GitBranch,
  Grid,
  Scan,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface SolarisScannerPanelProps {
  onWorkspaceChanged: () => Promise<void>;
  onNavigateToVault: () => void;
}

interface SolarisAnalysisResult {
  componentTitle: string;
  category: string;
  phiResonanceScore: number;
  detectedElements: string[];
  ocrText?: string;
  technicalSummary: string;
  recommendations?: string[];
}

const PHI = 1.61803398875;

function formatVisibleModelName(modelId: string): string {
  if (modelId === 'gemini-4-hydrogen') return 'GAMETA 4 Hydrogen';
  if (modelId === 'gemini-3.8-flash') return 'GAMETA 3.8 Flash';
  if (modelId === 'gemini-3.5-flash-lite') return 'GAMETA 3.5 Flash-Lite';
  return modelId.replace(/gemini/gi, 'GAMETA');
}

export function SolarisScannerPanel({
  onWorkspaceChanged,
  onNavigateToVault,
}: SolarisScannerPanelProps) {
  const [cameraActive, setCameraActive] = useState(false);
  const [showGoldenGrid, setShowGoldenGrid] = useState(true);
  const [uploadedPreviewUrl, setUploadedPreviewUrl] = useState<string | null>(
    null,
  );
  const [focusPrompt, setFocusPrompt] = useState('');
  const [analyzing, setAnalyzing] = useState(false);
  const [savingRecord, setSavingRecord] = useState(false);
  const [activeModel, setActiveModel] = useState('gemini-4-hydrogen');
  const [phiScoreDisplay, setPhiScoreDisplay] = useState('1.618033');
  const [analysisResult, setAnalysisResult] =
    useState<SolarisAnalysisResult | null>(null);
  const [errorBanner, setErrorBanner] = useState<string | null>(null);
  const [savedSuccess, setSavedSuccess] = useState<string | null>(null);

  const [traceLogs, setTraceLogs] = useState<string[]>([
    '[SYSTEM]: Espiral de Fibonacci y retícula Phi 1.618 inicializadas.',
    '[READY]: Activa la cámara o carga una fotografía para ejecutar análisis real con Visión GAMETA.',
  ]);

  const videoRef = useRef<HTMLVideoElement>(null);
  const overlayCanvasRef = useRef<HTMLCanvasElement>(null);
  const viewportRef = useRef<HTMLDivElement>(null);
  const streamRef = useRef<MediaStream | null>(null);
  const fileInputRef = useRef<HTMLInputElement>(null);

  const appendLog = useCallback((line: string) => {
    const time = new Date().toLocaleTimeString('es-ES');
    setTraceLogs((prev) => [...prev.slice(-30), `[${time}] ${line}`]);
  }, []);

  const stopCamera = useCallback(() => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((track) => track.stop());
      streamRef.current = null;
    }
    if (videoRef.current) {
      videoRef.current.srcObject = null;
    }
    setCameraActive(false);
  }, []);

  const startCamera = useCallback(async () => {
    setErrorBanner(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      const msg =
        'Este navegador no expone cámara en vivo; puedes cargar una imagen directamente.';
      setErrorBanner(msg);
      appendLog(`[WARN]: ${msg}`);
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
      setUploadedPreviewUrl(null);
      setCameraActive(true);
      appendLog('[CAMERA]: Visor óptico conectado en tiempo real.');
    } catch (err) {
      const msg =
        err instanceof Error
          ? err.message
          : 'Permiso de cámara no disponible en este entorno.';
      setErrorBanner(
        `No se pudo acceder a la cámara (${msg}). Puedes cargar una fotografía para analizarla.`,
      );
      appendLog(`[WARN]: Cámara no disponible: ${msg}`);
    }
  }, [appendLog]);

  useEffect(() => {
    return () => {
      if (streamRef.current) {
        streamRef.current.getTracks().forEach((track) => track.stop());
      }
    };
  }, []);

  const drawGoldenOverlay = useCallback(() => {
    const canvas = overlayCanvasRef.current;
    const container = viewportRef.current;
    if (!canvas || !container) return;

    const w = container.clientWidth || 640;
    const h = container.clientHeight || 360;
    if (canvas.width !== w) canvas.width = w;
    if (canvas.height !== h) canvas.height = h;

    const ctx = canvas.getContext('2d');
    if (!ctx) return;
    ctx.clearRect(0, 0, w, h);

    if (!showGoldenGrid) return;

    const x1 = w / PHI;
    const y1 = h / PHI;

    ctx.strokeStyle = 'rgba(249, 115, 22, 0.55)';
    ctx.lineWidth = 1.5;
    ctx.beginPath();
    ctx.moveTo(w - x1, 0);
    ctx.lineTo(w - x1, h);
    ctx.moveTo(x1, 0);
    ctx.lineTo(x1, h);
    ctx.moveTo(0, h - y1);
    ctx.lineTo(w, h - y1);
    ctx.moveTo(0, y1);
    ctx.lineTo(w, y1);
    ctx.stroke();

    ctx.beginPath();
    ctx.strokeStyle = '#f97316';
    ctx.lineWidth = 2;
    ctx.arc(w / 2, h / 2, Math.min(w, h) / 3, 0, Math.PI * PHI);
    ctx.stroke();
  }, [showGoldenGrid]);

  useEffect(() => {
    drawGoldenOverlay();
    const handleResize = () => drawGoldenOverlay();
    window.addEventListener('resize', handleResize);
    return () => window.removeEventListener('resize', handleResize);
  }, [drawGoldenOverlay]);

  const handleFileUpload = (file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorBanner('Selecciona una imagen JPG, PNG o WEBP válida.');
      return;
    }
    stopCamera();
    setErrorBanner(null);
    setSavedSuccess(null);
    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string') {
        setUploadedPreviewUrl(result);
        appendLog(`[IMAGE]: Fotografía "${file.name}" cargada en el visor.`);
      }
    };
    reader.readAsDataURL(file);
  };

  const captureCurrentFrameAsDataUrl = async (): Promise<string> => {
    const captureCanvas = document.createElement('canvas');
    const ctx = captureCanvas.getContext('2d');
    if (!ctx) {
      throw new Error('Contexto Canvas no disponible para capturar fotograma.');
    }

    if (cameraActive && videoRef.current && videoRef.current.videoWidth > 0) {
      const vid = videoRef.current;
      const scale = Math.min(1, 1280 / Math.max(vid.videoWidth, vid.videoHeight));
      captureCanvas.width = Math.round(vid.videoWidth * scale);
      captureCanvas.height = Math.round(vid.videoHeight * scale);
      ctx.drawImage(vid, 0, 0, captureCanvas.width, captureCanvas.height);
      return captureCanvas.toDataURL('image/jpeg', 0.88);
    }

    if (uploadedPreviewUrl) {
      const img = new Image();
      img.src = uploadedPreviewUrl;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('No se pudo leer la imagen cargada.'));
      });
      const scale = Math.min(1, 1280 / Math.max(img.width, img.height));
      captureCanvas.width = Math.max(1, Math.round(img.width * scale));
      captureCanvas.height = Math.max(1, Math.round(img.height * scale));
      ctx.drawImage(img, 0, 0, captureCanvas.width, captureCanvas.height);
      return captureCanvas.toDataURL('image/jpeg', 0.88);
    }

    throw new Error(
      'Activa la cámara o carga una fotografía antes de ejecutar el análisis.',
    );
  };

  const handleAnalyzeFrame = async () => {
    setAnalyzing(true);
    setErrorBanner(null);
    setSavedSuccess(null);

    try {
      appendLog('[SOLARIS]: Capturando fotograma y aplicando retícula Phi 1.618...');
      const imageDataUrl = await captureCurrentFrameAsDataUrl();
      appendLog(`[LLM]: Enviando fotograma al servidor (${activeModel})...`);

      const res = await authFetch('/api/scanner/analyze', {
        method: 'POST',
        body: JSON.stringify({
          imageDataUrl,
          focusPrompt: focusPrompt.trim() || undefined,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || 'El análisis de Visión GAMETA no pudo completarse.',
        );
      }

      const result = data.analysis as SolarisAnalysisResult;
      setActiveModel(data.model || 'gemini-4-hydrogen');
      setAnalysisResult(result);
      setPhiScoreDisplay(
        typeof result.phiResonanceScore === 'number'
          ? `${result.phiResonanceScore.toFixed(1)}%`
          : '1.618033',
      );
      appendLog(
        `[SUCCESS]: Detectado "${result.componentTitle}" (${result.category}) · Resonancia ${result.phiResonanceScore}%.`,
      );
      if (result.ocrText) {
        appendLog(`[OCR]: ${result.ocrText.slice(0, 140)}`);
      }
    } catch (err) {
      const msg =
        err instanceof Error ? err.message : 'Error al analizar fotograma.';
      setErrorBanner(msg);
      appendLog(`[ERROR]: ${msg}`);
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSaveAnalysisToCloud = async () => {
    if (!analysisResult) return;
    setSavingRecord(true);
    setErrorBanner(null);
    setSavedSuccess(null);
    try {
      const res = await authFetch('/api/scanner/save-record', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'solaris',
          recordKey: `SOLARIS-${Date.now()}`,
          tags: ['solaris-1618', analysisResult.category.toLowerCase()],
          payload: {
            ...analysisResult,
            modelo: activeModel,
            origenModulo: 'Gemini_Scanner_1.618_Pro.html',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo guardar en Cloud SQL.');
      }
      await onWorkspaceChanged();
      setSavedSuccess(
        'Escaneo guardado en la colección "Escaneos Solaris 1.618 Pro" en Cloud SQL.',
      );
      appendLog('[CLOUD SQL]: Resultado persistido en PostgreSQL.');
    } catch (err) {
      setErrorBanner(
        err instanceof Error ? err.message : 'Error al guardar en Cloud SQL.',
      );
    } finally {
      setSavingRecord(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-white">
            SOLARIS 1.618 PRO — Escáner Óptico GAMETA
          </h1>
          <p className="text-sm text-[#8b949e] mt-1">
            Módulo óptico integrado en{' '}
            <span className="font-mono text-xs text-[#f0f6fc]">Sistemobile DC</span>:
            visor óptico con retícula áurea (PHI 1.6180339), inspección multimodal real en servidor y persistencia directa en Cloud SQL y Bóveda.
          </p>
        </div>
        <a
          href="/assets/aistudio/Gemini_Scanner_1.618_Pro_c2aa57c9.html"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] shrink-0 whitespace-nowrap"
        >
          <span>Abrir HTML original</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {errorBanner && (
        <div
          role="alert"
          className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
        >
          {errorBanner}
        </div>
      )}

      {savedSuccess && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 shrink-0" />
            <span>{savedSuccess}</span>
          </div>
          <button
            type="button"
            onClick={onNavigateToVault}
            className="inline-flex items-center gap-1.5 text-xs font-semibold text-[#58a6ff] hover:text-[#79c0ff] underline cursor-pointer"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>Ir a publicar en GitHub y Bóveda</span>
          </button>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Optical Viewport + Controls */}
        <div className="lg:col-span-7 bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4">
          <div
            ref={viewportRef}
            className="relative w-full h-[360px] bg-[#010409] rounded-xl overflow-hidden border border-[#30363d] flex items-center justify-center"
          >
            <video
              ref={videoRef}
              autoPlay
              playsInline
              muted
              className={`absolute inset-0 w-full h-full object-cover ${
                cameraActive ? 'block' : 'hidden'
              }`}
            />

            {!cameraActive && uploadedPreviewUrl && (
              <img
                src={uploadedPreviewUrl}
                alt="Fotografía para análisis Solaris"
                className="absolute inset-0 w-full h-full object-contain"
              />
            )}

            {!cameraActive && !uploadedPreviewUrl && (
              <div className="relative z-10 text-center px-6 space-y-2">
                <Camera className="w-8 h-8 text-[#6e7681] mx-auto" />
                <p className="text-sm font-medium text-[#f0f6fc]">
                  Visor en espera
                </p>
                <p className="text-xs text-[#8b949e]">
                  Inicia la cámara en vivo o carga una foto de PCB, componente o interfaz.
                </p>
              </div>
            )}

            <canvas
              ref={overlayCanvasRef}
              className="absolute inset-0 w-full h-full pointer-events-none z-10"
            />

            {/* Clean HUD telemetry */}
            <div className="absolute top-3 left-3 right-3 flex justify-between gap-3 pointer-events-none z-20">
              <div className="bg-[#0d1117]/90 border border-[#30363d] rounded-lg px-3 py-1.5 backdrop-blur-sm">
                <p className="text-[10px] uppercase tracking-wider text-[#8b949e]">
                  Resonancia Phi
                </p>
                <p className="text-xs font-mono font-semibold text-orange-400 tabular-nums">
                  {phiScoreDisplay}
                </p>
              </div>
              <div className="bg-[#0d1117]/90 border border-[#30363d] rounded-lg px-3 py-1.5 backdrop-blur-sm text-right">
                <p className="text-[10px] uppercase tracking-wider text-[#8b949e]">
                  Modelo Activo
                </p>
                <p className="text-xs font-mono font-semibold text-[#f0f6fc]">
                  {formatVisibleModelName(activeModel)}
                </p>
              </div>
            </div>
          </div>

          {/* Optional Focus Prompt */}
          <div>
            <label className="block text-xs font-medium text-[#f0f6fc] mb-1.5">
              Enfoque de inspección (opcional)
            </label>
            <input
              type="text"
              value={focusPrompt}
              onChange={(e) => setFocusPrompt(e.target.value)}
              placeholder="Ej. Identificar conectores SATA, PCB o contraste de interfaz UI..."
              className="w-full px-3.5 py-2 text-sm bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <input
            ref={fileInputRef}
            type="file"
            accept="image/jpeg,image/png,image/webp"
            className="hidden"
            onChange={(e) => {
              const file = e.target.files?.[0];
              if (file) handleFileUpload(file);
            }}
          />

          {/* Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <button
              type="button"
              onClick={cameraActive ? stopCamera : startCamera}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
            >
              {cameraActive ? (
                <>
                  <CameraOff className="w-3.5 h-3.5" />
                  <span>Detener cámara</span>
                </>
              ) : (
                <>
                  <Camera className="w-3.5 h-3.5" />
                  <span>Activar cámara</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => fileInputRef.current?.click()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
            >
              <Upload className="w-3.5 h-3.5" />
              <span>Subir imagen</span>
            </button>

            <button
              type="button"
              onClick={() => {
                setShowGoldenGrid((prev) => !prev);
                appendLog(
                  `[HUD]: Capa áurea ${!showGoldenGrid ? 'activada' : 'desactivada'}.`,
                );
              }}
              className={`inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap ${
                showGoldenGrid
                  ? 'bg-[#1f6feb] text-white border-[#388bfd]'
                  : 'bg-[#21262d] text-[#f0f6fc] border-[#30363d] hover:bg-[#30363d]'
              }`}
            >
              <Grid className="w-3.5 h-3.5" />
              <span>Capa Áurea</span>
            </button>

            <button
              type="button"
              disabled={analyzing || (!cameraActive && !uploadedPreviewUrl)}
              onClick={handleAnalyzeFrame}
              className="ml-auto inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-50 cursor-pointer whitespace-nowrap"
            >
              <Scan className="w-3.5 h-3.5" />
              <span>{analyzing ? 'Analizando...' : 'Escanear y Analizar'}</span>
            </button>
          </div>
        </div>

        {/* Right: Solaris Reasoning Console & Structured Results */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-3">
            <h2 className="font-display text-sm font-semibold text-white">
              Traza de Razonamiento Solaris
            </h2>
            <pre className="p-3.5 bg-[#010409] border border-[#30363d] text-[#a5d6ff] rounded-lg text-xs font-mono h-40 overflow-y-auto whitespace-pre-wrap leading-relaxed">
              {traceLogs.join('\n')}
            </pre>
          </div>

          {analysisResult && (
            <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4">
              <div className="flex items-start justify-between gap-3 border-b border-[#30363d] pb-3">
                <div className="min-w-0">
                  <p className="text-xs text-[#8b949e]">
                    {analysisResult.category}
                  </p>
                  <h3 className="font-display text-base font-semibold text-white">
                    {analysisResult.componentTitle}
                  </h3>
                </div>
                <span className="font-mono text-xs font-semibold text-orange-400 tabular-nums shrink-0">
                  Phi {analysisResult.phiResonanceScore}%
                </span>
              </div>

              <p className="text-xs text-[#f0f6fc] leading-relaxed">
                {analysisResult.technicalSummary}
              </p>

              {analysisResult.detectedElements.length > 0 && (
                <div>
                  <p className="text-xs font-semibold text-white mb-1.5">
                    Elementos detectados
                  </p>
                  <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
                    {analysisResult.detectedElements.map((item) => (
                      <li key={item}>{item}</li>
                    ))}
                  </ul>
                </div>
              )}

              {analysisResult.ocrText && (
                <div>
                  <p className="text-xs font-semibold text-white mb-1">
                    OCR extraído
                  </p>
                  <p className="p-2.5 bg-[#0d1117] border border-[#30363d] rounded-lg font-mono text-xs text-[#a5d6ff] whitespace-pre-wrap">
                    {analysisResult.ocrText}
                  </p>
                </div>
              )}

              {analysisResult.recommendations &&
                analysisResult.recommendations.length > 0 && (
                  <div>
                    <p className="text-xs font-semibold text-white mb-1.5">
                      Recomendaciones
                    </p>
                    <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
                      {analysisResult.recommendations.map((rec) => (
                        <li key={rec}>{rec}</li>
                      ))}
                    </ul>
                  </div>
                )}

              <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-2">
                <button
                  type="button"
                  disabled={savingRecord}
                  onClick={handleSaveAnalysisToCloud}
                  className="inline-flex items-center gap-1.5 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <Database className="w-3.5 h-3.5" />
                  <span>
                    {savingRecord
                      ? 'Guardando...'
                      : 'Guardar análisis en Cloud SQL'}
                  </span>
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}
