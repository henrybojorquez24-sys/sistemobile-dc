import {
  useCallback,
  useEffect,
  useRef,
  useState,
  type DragEvent,
} from 'react';
import {
  CheckCircle2,
  Database,
  Download,
  ExternalLink,
  Film,
  Image as ImageIcon,
  SlidersHorizontal,
  Sparkles,
  Upload,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';

interface StudioPhotoPanelProps {
  onWorkspaceChanged: () => Promise<void>;
}

interface PresetOption {
  id: string;
  name: string;
  filter: string;
  swatchClass: string;
}

const PRESETS: PresetOption[] = [
  { id: 'original', name: 'Original', filter: 'none', swatchClass: 'bg-[#6e7681]' },
  {
    id: 'kawaii',
    name: 'Kawaii',
    filter: 'brightness(1.12) saturate(1.35) contrast(1.05) hue-rotate(-8deg)',
    swatchClass: 'bg-pink-400',
  },
  {
    id: 'studio',
    name: 'Studio Nítido',
    filter: 'contrast(1.18) brightness(1.06) saturate(1.12)',
    swatchClass: 'bg-[#f0f6fc]',
  },
  {
    id: 'glam',
    name: 'Glam Rojo',
    filter:
      'saturate(1.45) contrast(1.22) brightness(1.03) hue-rotate(8deg) sepia(0.08)',
    swatchClass: 'bg-red-500',
  },
  {
    id: 'choco',
    name: 'Choco-Orange Bob',
    filter:
      'sepia(0.28) hue-rotate(-12deg) saturate(1.32) brightness(1.07) contrast(1.08)',
    swatchClass: 'bg-orange-400',
  },
  {
    id: 'vnegra',
    name: 'Blusa V Negra',
    filter: 'contrast(1.28) brightness(0.92) saturate(0.85) sepia(0.05)',
    swatchClass: 'bg-[#010409] border border-[#6e7681]',
  },
];

function applyConvolutionSharpen(
  imageData: ImageData,
  kernel: number[],
  divisor = 1,
): ImageData {
  const { width, height, data } = imageData;
  const output = new ImageData(width, height);
  const kSize = Math.round(Math.sqrt(kernel.length));
  const half = Math.floor(kSize / 2);

  for (let y = 0; y < height; y++) {
    for (let x = 0; x < width; x++) {
      let r = 0;
      let g = 0;
      let b = 0;
      for (let ky = 0; ky < kSize; ky++) {
        for (let kx = 0; kx < kSize; kx++) {
          const px = Math.min(width - 1, Math.max(0, x + kx - half));
          const py = Math.min(height - 1, Math.max(0, y + ky - half));
          const idx = (py * width + px) * 4;
          const weight = kernel[ky * kSize + kx] / divisor;
          r += data[idx] * weight;
          g += data[idx + 1] * weight;
          b += data[idx + 2] * weight;
        }
      }
      const outIdx = (y * width + x) * 4;
      output.data[outIdx] = Math.min(255, Math.max(0, r));
      output.data[outIdx + 1] = Math.min(255, Math.max(0, g));
      output.data[outIdx + 2] = Math.min(255, Math.max(0, b));
      output.data[outIdx + 3] = data[outIdx + 3];
    }
  }
  return output;
}

function applyHistogramAutoLight(imageData: ImageData): ImageData {
  const src = imageData.data;
  const len = src.length;
  let rMin = 255;
  let rMax = 0;
  let gMin = 255;
  let gMax = 0;
  let bMin = 255;
  let bMax = 0;

  for (let i = 0; i < len; i += 4) {
    if (src[i] < rMin) rMin = src[i];
    if (src[i] > rMax) rMax = src[i];
    if (src[i + 1] < gMin) gMin = src[i + 1];
    if (src[i + 1] > gMax) gMax = src[i + 1];
    if (src[i + 2] < bMin) bMin = src[i + 2];
    if (src[i + 2] > bMax) bMax = src[i + 2];
  }

  const rSpan = rMax - rMin || 1;
  const gSpan = gMax - gMin || 1;
  const bSpan = bMax - bMin || 1;
  const output = new ImageData(imageData.width, imageData.height);

  for (let i = 0; i < len; i += 4) {
    const nr = ((src[i] - rMin) / rSpan) * 255;
    const ng = ((src[i + 1] - gMin) / gSpan) * 255;
    const nb = ((src[i + 2] - bMin) / bSpan) * 255;

    const r = 255 * Math.pow(nr / 255, 0.92) * 1.04;
    const g = 255 * Math.pow(ng / 255, 0.92) * 1.04;
    const b = 255 * Math.pow(nb / 255, 0.94) * 1.03;

    output.data[i] = Math.min(255, Math.max(0, r));
    output.data[i + 1] = Math.min(255, Math.max(0, g));
    output.data[i + 2] = Math.min(255, Math.max(0, b));
    output.data[i + 3] = src[i + 3];
  }

  return output;
}

async function enhanceImageOnCanvas(
  sourceDataUrl: string,
): Promise<{ dataUrl: string; width: number; height: number }> {
  return new Promise((resolve, reject) => {
    const img = new Image();
    img.crossOrigin = 'anonymous';
    img.onload = () => {
      const maxDim = 1600;
      const scale = Math.min(1, maxDim / Math.max(img.width, img.height));
      const canvas = document.createElement('canvas');
      canvas.width = Math.max(1, Math.round(img.width * scale));
      canvas.height = Math.max(1, Math.round(img.height * scale));

      const ctx = canvas.getContext('2d', { willReadFrequently: true });
      if (!ctx) {
        reject(new Error('No se pudo inicializar el contexto 2D del navegador.'));
        return;
      }

      ctx.drawImage(img, 0, 0, canvas.width, canvas.height);
      let imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      imgData = applyHistogramAutoLight(imgData);
      ctx.putImageData(imgData, 0, 0);

      imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      imgData = applyConvolutionSharpen(imgData, [0, -1, 0, -1, 5, -1, 0, -1, 0]);
      ctx.putImageData(imgData, 0, 0);

      resolve({
        dataUrl: canvas.toDataURL('image/jpeg', 0.92),
        width: canvas.width,
        height: canvas.height,
      });
    };
    img.onerror = () => reject(new Error('No se pudo decodificar la imagen seleccionada.'));
    img.src = sourceDataUrl;
  });
}

export function StudioPhotoPanel({ onWorkspaceChanged }: StudioPhotoPanelProps) {
  const [originalUrl, setOriginalUrl] = useState<string | null>(null);
  const [enhancedUrl, setEnhancedUrl] = useState<string | null>(null);
  const [dimensions, setDimensions] = useState<{ width: number; height: number } | null>(
    null,
  );
  const [fileName, setFileName] = useState<string>('estudio-imagen.jpg');
  const [processing, setProcessing] = useState(false);
  const [recordingVideo, setRecordingVideo] = useState(false);
  const [videoProgress, setVideoProgress] = useState(0);
  const [activePreset, setActivePreset] = useState<string>('original');
  const [splitPercent, setSplitPercent] = useState<number>(52);
  const [isDraggingOver, setIsDraggingOver] = useState(false);
  const [compareMode, setCompareMode] = useState(true);

  const [savingCloud, setSavingCloud] = useState(false);
  const [statusMessage, setStatusMessage] = useState<string | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const compareBoxRef = useRef<HTMLDivElement>(null);
  const videoCanvasRef = useRef<HTMLCanvasElement>(null);
  const draggingSliderRef = useRef(false);

  const currentFilter =
    PRESETS.find((preset) => preset.id === activePreset)?.filter ?? 'none';

  const loadFile = useCallback((file: File) => {
    if (!file.type.startsWith('image/')) {
      setErrorMessage('Selecciona un archivo de imagen válido (JPG, PNG o WEBP).');
      return;
    }
    setErrorMessage(null);
    setStatusMessage(null);
    setFileName(file.name);

    const reader = new FileReader();
    reader.onload = (ev) => {
      const result = ev.target?.result;
      if (typeof result === 'string') {
        setOriginalUrl(result);
        setEnhancedUrl(null);
        setDimensions(null);
        setSplitPercent(52);
      }
    };
    reader.readAsDataURL(file);
  }, []);

  const handleDrop = useCallback(
    (e: DragEvent<HTMLDivElement>) => {
      e.preventDefault();
      setIsDraggingOver(false);
      const file = e.dataTransfer.files?.[0];
      if (file) loadFile(file);
    },
    [loadFile],
  );

  useEffect(() => {
    const onPointerMove = (ev: MouseEvent | TouchEvent) => {
      if (!draggingSliderRef.current || !compareBoxRef.current) return;
      const rect = compareBoxRef.current.getBoundingClientRect();
      const clientX =
        'touches' in ev ? ev.touches[0]?.clientX ?? rect.left : ev.clientX;
      const pct = ((clientX - rect.left) / rect.width) * 100;
      setSplitPercent(Math.min(95, Math.max(5, pct)));
    };
    const stopDragging = () => {
      draggingSliderRef.current = false;
    };
    window.addEventListener('mousemove', onPointerMove);
    window.addEventListener('touchmove', onPointerMove, { passive: true });
    window.addEventListener('mouseup', stopDragging);
    window.addEventListener('touchend', stopDragging);
    return () => {
      window.removeEventListener('mousemove', onPointerMove);
      window.removeEventListener('touchmove', onPointerMove);
      window.removeEventListener('mouseup', stopDragging);
      window.removeEventListener('touchend', stopDragging);
    };
  }, []);

  const handleEnhance = async () => {
    if (!originalUrl) return;
    setProcessing(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const result = await enhanceImageOnCanvas(originalUrl);
      setEnhancedUrl(result.dataUrl);
      setDimensions({ width: result.width, height: result.height });
      setStatusMessage(
        `Mejora Canvas aplicada (${result.width}×${result.height} px, histograma + Sharpen 3×3).`,
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'No se pudo procesar la fotografía.',
      );
    } finally {
      setProcessing(false);
    }
  };

  const handleCreateVideo = async () => {
    const targetSrc = enhancedUrl || originalUrl;
    if (!targetSrc || !videoCanvasRef.current) return;

    if (typeof MediaRecorder === 'undefined') {
      setErrorMessage(
        'Tu navegador actual no soporta MediaRecorder para exportar video .webm.',
      );
      return;
    }

    setRecordingVideo(true);
    setVideoProgress(0);
    setErrorMessage(null);
    setStatusMessage(null);

    try {
      const img = new Image();
      img.crossOrigin = 'anonymous';
      img.src = targetSrc;
      await new Promise<void>((resolve, reject) => {
        img.onload = () => resolve();
        img.onerror = () => reject(new Error('No se pudo cargar la imagen para video.'));
      });

      const canvas = videoCanvasRef.current;
      const width = 1080;
      const height = 1440;
      canvas.width = width;
      canvas.height = height;
      const ctx = canvas.getContext('2d');
      if (!ctx) {
        throw new Error('Contexto Canvas no disponible para grabar video.');
      }

      const stream = canvas.captureStream(30);
      const preferredMime = MediaRecorder.isTypeSupported('video/webm;codecs=vp9')
        ? 'video/webm;codecs=vp9'
        : 'video/webm';
      const recorder = new MediaRecorder(stream, {
        mimeType: preferredMime,
        videoBitsPerSecond: 2_500_000,
      });

      const chunks: BlobPart[] = [];
      recorder.ondataavailable = (ev) => {
        if (ev.data.size > 0) chunks.push(ev.data);
      };

      const durationMs = 10_000;
      const startTime = performance.now();

      recorder.onstop = () => {
        const blob = new Blob(chunks, { type: 'video/webm' });
        const url = URL.createObjectURL(blob);
        const link = document.createElement('a');
        link.href = url;
        link.download = `sknr-portrait-${Date.now()}.webm`;
        link.click();
        URL.revokeObjectURL(url);
        setRecordingVideo(false);
        setVideoProgress(0);
        setStatusMessage('Video Ken Burns de 10 segundos exportado en .webm.');
      };

      recorder.start(100);

      const renderFrame = (now: number) => {
        const elapsed = now - startTime;
        const progress = Math.min(elapsed / durationMs, 1);
        setVideoProgress(progress);

        const zoom = 1 + progress * 0.18;
        const swayX = Math.sin(progress * Math.PI * 2 * 0.7) * 18;
        const swayY = Math.cos(progress * Math.PI * 2 * 0.5) * 12;

        const imgAspect = img.width / img.height;
        const canvasAspect = width / height;
        let drawW: number;
        let drawH: number;
        if (imgAspect > canvasAspect) {
          drawH = height * zoom;
          drawW = drawH * imgAspect;
        } else {
          drawW = width * zoom;
          drawH = drawW / imgAspect;
        }

        const drawX = (width - drawW) / 2 + swayX;
        const drawY = (height - drawH) / 2 + swayY + progress * -25;

        ctx.fillStyle = '#0d1117';
        ctx.fillRect(0, 0, width, height);
        ctx.save();
        ctx.filter = currentFilter !== 'none' ? currentFilter : 'none';
        ctx.drawImage(img, drawX, drawY, drawW, drawH);
        ctx.restore();

        if (progress < 1) {
          requestAnimationFrame(renderFrame);
        } else {
          recorder.stop();
        }
      };

      requestAnimationFrame(renderFrame);
    } catch (err) {
      setRecordingVideo(false);
      setVideoProgress(0);
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al generar video Ken Burns.',
      );
    }
  };

  const handleSaveToCloud = async () => {
    if (!originalUrl) return;
    setSavingCloud(true);
    setErrorMessage(null);
    setStatusMessage(null);
    try {
      const presetObj = PRESETS.find((p) => p.id === activePreset) ?? PRESETS[0];
      const res = await authFetch('/api/scanner/save-record', {
        method: 'POST',
        body: JSON.stringify({
          kind: 'studio',
          recordKey: `STUDIO-${Date.now()}`,
          tags: ['sknr-cod', 'photo-studio', presetObj.id],
          payload: {
            archivo: fileName,
            preset: presetObj.name,
            filtroCss: presetObj.filter,
            resolucion: dimensions
              ? `${dimensions.width}x${dimensions.height}`
              : 'original',
            operacion: enhancedUrl
              ? 'Histogram Stretch + Gamma 0.92 + Convolución Sharpen 3x3'
              : 'Vista previa sin convolución aplicada',
            origenModulo: 'bio.html / sknr.cod',
          },
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(data.error || 'No se pudo guardar en Cloud SQL.');
      }
      await onWorkspaceChanged();
      setStatusMessage(
        'Metadatos de procesamiento guardados en la colección "Estudio Fotográfico sknr.cod" en Cloud SQL.',
      );
    } catch (err) {
      setErrorMessage(
        err instanceof Error ? err.message : 'Error al guardar en Cloud SQL.',
      );
    } finally {
      setSavingCloud(false);
    }
  };

  return (
    <div className="space-y-6">
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col md:flex-row md:items-center justify-between gap-4">
        <div>
          <h1 className="font-display text-xl font-bold text-white">
            AI Photo Studio — sknr.cod
          </h1>
          <p className="text-sm text-[#8b949e] mt-1">
            Módulo integrado desde <span className="font-mono text-xs text-[#f0f6fc]">bio.html</span>: mejora fotográfica en Canvas con estiramiento de histograma, convolución Sharpen 3×3, comparador Antes/Después y exportación de video Ken Burns de 10 s.
          </p>
        </div>
        <a
          href="/assets/aistudio/bio_eeb054c8.html"
          target="_blank"
          rel="noopener noreferrer"
          className="inline-flex items-center gap-2 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] shrink-0 whitespace-nowrap"
        >
          <span>Abrir HTML original</span>
          <ExternalLink className="w-3.5 h-3.5" />
        </a>
      </div>

      {errorMessage && (
        <div
          role="alert"
          className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
        >
          {errorMessage}
        </div>
      )}

      {statusMessage && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{statusMessage}</span>
        </div>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Interactive Canvas Studio */}
        <div className="lg:col-span-7 bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4">
          {!originalUrl ? (
            <div
              onDragOver={(e) => {
                e.preventDefault();
                setIsDraggingOver(true);
              }}
              onDragLeave={() => setIsDraggingOver(false)}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className={`border-2 border-dashed rounded-xl p-10 text-center cursor-pointer transition-colors ${
                isDraggingOver
                  ? 'border-[#58a6ff] bg-[#1f6feb]/10'
                  : 'border-[#30363d] bg-[#0d1117] hover:border-[#6e7681] hover:bg-[#161b22]'
              }`}
            >
              <input
                ref={fileInputRef}
                type="file"
                accept="image/jpeg,image/png,image/webp"
                className="hidden"
                onChange={(e) => {
                  const file = e.target.files?.[0];
                  if (file) loadFile(file);
                }}
              />
              <Upload className="w-8 h-8 text-[#8b949e] mx-auto mb-3" />
              <p className="text-sm font-semibold text-white">
                Suelta tu foto aquí o haz clic para seleccionarla
              </p>
              <p className="text-xs text-[#8b949e] mt-1">
                JPG, PNG o WEBP · Procesamiento local directo en Canvas HTML5
              </p>
            </div>
          ) : (
            <>
              {/* Visual CSS Presets */}
              <div className="flex flex-wrap items-center gap-2">
                {PRESETS.map((preset) => {
                  const active = activePreset === preset.id;
                  return (
                    <button
                      key={preset.id}
                      type="button"
                      onClick={() => setActivePreset(preset.id)}
                      className={`inline-flex items-center gap-2 px-3 py-1.5 text-xs font-medium rounded-lg border cursor-pointer whitespace-nowrap transition-colors ${
                        active
                          ? 'bg-[#1f6feb] text-white border-[#388bfd]'
                          : 'bg-[#21262d] text-[#f0f6fc] border-[#30363d] hover:bg-[#30363d]'
                      }`}
                    >
                      <span
                        className={`w-2 h-2 rounded-full ${preset.swatchClass}`}
                      />
                      <span>{preset.name}</span>
                    </button>
                  );
                })}
              </div>

              {/* Before / After Viewport */}
              <div
                ref={compareBoxRef}
                onMouseDown={() => {
                  if (enhancedUrl && compareMode) draggingSliderRef.current = true;
                }}
                onTouchStart={() => {
                  if (enhancedUrl && compareMode) draggingSliderRef.current = true;
                }}
                className="relative rounded-xl overflow-hidden bg-[#010409] border border-[#30363d] aspect-[4/3] select-none"
                style={{ touchAction: 'none' }}
              >
                <img
                  src={originalUrl}
                  alt="Fotografía original"
                  className="absolute inset-0 w-full h-full object-contain"
                  style={{ filter: currentFilter }}
                  draggable={false}
                />

                {enhancedUrl && (
                  <div
                    className="absolute inset-0 overflow-hidden"
                    style={{ width: compareMode ? `${splitPercent}%` : '100%' }}
                  >
                    <img
                      src={enhancedUrl}
                      alt="Fotografía mejorada"
                      className="absolute inset-0 h-full object-contain"
                      style={{
                        filter: currentFilter,
                        width: compareBoxRef.current
                          ? `${compareBoxRef.current.clientWidth}px`
                          : '100%',
                        maxWidth: 'none',
                      }}
                      draggable={false}
                    />
                    <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#238636] border border-[#2ea043] text-white text-[11px] font-semibold">
                      DESPUÉS · Sharpen 3×3
                    </span>
                  </div>
                )}

                {!enhancedUrl && (
                  <span className="absolute top-3 left-3 px-2.5 py-1 rounded-md bg-[#0d1117]/90 border border-[#30363d] text-[#f0f6fc] text-[11px] font-medium">
                    ORIGINAL
                  </span>
                )}

                {enhancedUrl && compareMode && (
                  <>
                    <span className="absolute top-3 right-3 px-2.5 py-1 rounded-md bg-[#0d1117]/90 border border-[#30363d] text-[#f0f6fc] text-[11px] font-medium">
                      ANTES
                    </span>
                    <div
                      className="absolute top-0 bottom-0 w-px bg-[#f0f6fc]"
                      style={{ left: `${splitPercent}%` }}
                    />
                    <div
                      className="absolute top-1/2 -translate-y-1/2 -translate-x-1/2 w-8 h-8 rounded-full bg-[#161b22] text-white grid place-items-center shadow cursor-ew-resize border border-[#58a6ff]"
                      style={{ left: `${splitPercent}%` }}
                    >
                      <SlidersHorizontal className="w-3.5 h-3.5" />
                    </div>
                  </>
                )}

                {processing && (
                  <div className="absolute inset-0 bg-[#010409]/80 flex flex-col items-center justify-center text-white gap-2">
                    <p className="text-xs font-medium">
                      Aplicando convolución 3×3 y auto-contraste...
                    </p>
                  </div>
                )}
              </div>

              {/* Action Controls */}
              <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleEnhance}
                    disabled={processing || recordingVideo}
                    className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-50 cursor-pointer whitespace-nowrap"
                  >
                    <Sparkles className="w-3.5 h-3.5" />
                    <span>{enhancedUrl ? 'Re-mejorar foto' : 'Mejorar foto'}</span>
                  </button>

                  {enhancedUrl && (
                    <button
                      type="button"
                      onClick={() => setCompareMode((prev) => !prev)}
                      className="px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
                    >
                      {compareMode ? 'Solo resultado' : 'Comparar Antes/Después'}
                    </button>
                  )}

                  <button
                    type="button"
                    onClick={() => {
                      setOriginalUrl(null);
                      setEnhancedUrl(null);
                      setDimensions(null);
                    }}
                    className="px-3 py-2 text-xs font-medium text-[#8b949e] bg-[#21262d] border border-[#30363d] rounded-lg hover:text-[#f0f6fc] hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
                  >
                    Cambiar foto
                  </button>
                </div>

                <div className="flex flex-wrap items-center gap-2">
                  <button
                    type="button"
                    onClick={handleCreateVideo}
                    disabled={recordingVideo || processing}
                    className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] disabled:opacity-50 cursor-pointer whitespace-nowrap tabular-nums"
                  >
                    <Film className="w-3.5 h-3.5" />
                    <span>
                      {recordingVideo
                        ? `Generando ${Math.round(videoProgress * 100)}%`
                        : 'Video Ken Burns 10s'}
                    </span>
                  </button>

                  {enhancedUrl && (
                    <a
                      href={enhancedUrl}
                      download={`sknr-enhanced-${Date.now()}.jpg`}
                      className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] whitespace-nowrap"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>JPG</span>
                    </a>
                  )}
                </div>
              </div>

              <canvas ref={videoCanvasRef} className="hidden" />
            </>
          )}
        </div>

        {/* Right: Technical Pipeline & Cloud SQL Save */}
        <div className="lg:col-span-5 space-y-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4">
            <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
              <h2 className="font-display text-base font-semibold text-white">
                Pipeline sknr.cod (Canvas)
              </h2>
              <ImageIcon className="w-4 h-4 text-[#8b949e]" />
            </div>

            <dl className="space-y-3 text-xs">
              <div>
                <dt className="font-semibold text-white">
                  1. Auto-contraste por histograma
                </dt>
                <dd className="text-[#8b949e] mt-0.5">
                  Calcula mínimo/máximo por canal RGB y aplica corrección gamma 0.92 para recuperar luz en capturas subexpuestas.
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">
                  2. Convolución Sharpen 3×3
                </dt>
                <dd className="text-[#a5d6ff] mt-0.5 font-mono">
                  Kernel [0, -1, 0, -1, 5, -1, 0, -1, 0]
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">
                  3. Exportación Ken Burns (.webm)
                </dt>
                <dd className="text-[#8b949e] mt-0.5">
                  Canvas 1080×1440 a 30 fps con <span className="font-mono text-[#f0f6fc]">captureStream(30)</span> y MediaRecorder VP9 (zoom 1→1.18).
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">
                  4. Presets de vista previa
                </dt>
                <dd className="text-[#8b949e] mt-0.5">
                  Los estilos (Kawaii, Studio Nítido, Glam Rojo, Choco-Orange Bob, Blusa V Negra) aplican filtros visuales sin alterar el JPG base exportado.
                </dd>
              </div>
            </dl>

            <div className="pt-3 border-t border-[#30363d] flex items-center justify-between gap-3">
              <span className="text-xs text-[#8b949e] truncate">
                {originalUrl ? fileName : 'Carga una imagen para registrar'}
              </span>
              <button
                type="button"
                disabled={!originalUrl || savingCloud}
                onClick={handleSaveToCloud}
                className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-50 cursor-pointer whitespace-nowrap"
              >
                <Database className="w-3.5 h-3.5" />
                <span>
                  {savingCloud ? 'Guardando...' : 'Guardar en Cloud SQL'}
                </span>
              </button>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
}
