import { useState } from 'react';
import {
  CheckCircle2,
  Cpu,
  Database,
  Download,
  ExternalLink,
  FileText,
  HardDrive,
  Layers,
  Link2,
  Scan,
  Sparkles,
} from 'lucide-react';
import {
  ARTERYPAY_SOLARIS_SPEC,
  ATTACHED_FILES_MANIFEST,
  HDD_ARCHITECTURE_SPEC,
  META_AI_SHARE_URL,
} from '../data/attachedArtifacts.ts';
import { authFetch } from '../lib/firebase.ts';

interface AttachedArchivePanelProps {
  onWorkspaceChanged: () => Promise<void>;
  onOpenStudio: () => void;
  onOpenSolaris: () => void;
}

function safeExternalUrl(raw: string): string | null {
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

export function AttachedArchivePanel({
  onWorkspaceChanged,
  onOpenStudio,
  onOpenSolaris,
}: AttachedArchivePanelProps) {
  const [syncing, setSyncing] = useState(false);
  const [syncMessage, setSyncMessage] = useState<string | null>(null);
  const [syncError, setSyncError] = useState<string | null>(null);

  const metaAiHref = safeExternalUrl(META_AI_SHARE_URL);

  const handleImportAllToCloudSql = async () => {
    setSyncing(true);
    setSyncError(null);
    setSyncMessage(null);
    try {
      const res = await authFetch('/api/workspace/import-attached', {
        method: 'POST',
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || 'No se pudieron sincronizar los archivos en Cloud SQL.',
        );
      }
      await onWorkspaceChanged();
      setSyncMessage(
        data.createdRecords > 0 || data.createdCollections > 0
          ? `Sincronización completada: ${data.createdCollections} colecciones y ${data.createdRecords} registros creados en PostgreSQL.`
          : 'Los 5 archivos integrados y sus especificaciones ya se encuentran almacenados en Cloud SQL.',
      );
    } catch (err) {
      setSyncError(
        err instanceof Error ? err.message : 'Error al sincronizar en Cloud SQL.',
      );
    } finally {
      setSyncing(false);
    }
  };

  const handleDownloadHddJson = () => {
    const blob = new Blob([JSON.stringify(HDD_ARCHITECTURE_SPEC, null, 2)], {
      type: 'application/json;charset=utf-8',
    });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = 'hdd_arquitectura.json';
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header + 1-Click Cloud SQL Sync */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <h1 className="font-display text-xl font-bold text-white">
            Archivos Integrados del Proyecto
          </h1>
          <p className="text-sm text-[#8b949e] mt-1">
            Los 5 archivos adjuntos están integrados como módulos ejecutables, especificaciones técnicas e insumos en Cloud SQL (Photo Studio, Solaris 1.618 Pro, Arquitectura HDD 2.5&quot; SATA, Scanner-Script Arterypay/Solaris y referencia Meta AI).
          </p>
        </div>
        <button
          type="button"
          onClick={handleImportAllToCloudSql}
          disabled={syncing}
          className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer shrink-0 whitespace-nowrap self-start lg:self-auto"
        >
          <Database className="w-4 h-4" />
          <span>
            {syncing
              ? 'Sincronizando en Cloud SQL...'
              : 'Sincronizar los 5 archivos en Cloud SQL'}
          </span>
        </button>
      </div>

      {syncError && (
        <div
          role="alert"
          className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
        >
          {syncError}
        </div>
      )}

      {syncMessage && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{syncMessage}</span>
        </div>
      )}

      {/* 5 Files Manifest Grid */}
      <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
        {ATTACHED_FILES_MANIFEST.map((file) => (
          <div
            key={file.id}
            className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 flex flex-col justify-between gap-4"
          >
            <div>
              <div className="flex items-center justify-between gap-2 text-xs text-[#8b949e]">
                <span>{file.category}</span>
                <span className="font-mono text-[#a5d6ff]">{file.format}</span>
              </div>
              <h2 className="mt-1.5 font-display text-base font-semibold text-white">
                {file.originalName}
              </h2>
              <p className="mt-2 text-xs text-[#8b949e] leading-relaxed">
                {file.description}
              </p>
            </div>

            <div className="pt-3 border-t border-[#30363d] flex items-center justify-between gap-2">
              <a
                href={file.publicPath}
                target="_blank"
                rel="noopener noreferrer"
                className="inline-flex items-center gap-1 text-xs font-medium text-[#58a6ff] hover:text-[#79c0ff]"
              >
                <FileText className="w-3.5 h-3.5" />
                <span>Ver archivo</span>
                <ExternalLink className="w-3 h-3" />
              </a>

              {file.targetTab === 'studio' && (
                <button
                  type="button"
                  onClick={onOpenStudio}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer whitespace-nowrap"
                >
                  <Sparkles className="w-3.5 h-3.5" />
                  <span>Abrir Studio</span>
                </button>
              )}

              {file.targetTab === 'solaris' && (
                <button
                  type="button"
                  onClick={onOpenSolaris}
                  className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer whitespace-nowrap"
                >
                  <Scan className="w-3.5 h-3.5" />
                  <span>Abrir Escáner</span>
                </button>
              )}
            </div>
          </div>
        ))}
      </div>

      {/* Interactive Viewer 1: HDD 2.5" SATA Architecture JSON */}
      <section className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-5">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-[#30363d] pb-4">
          <div className="flex items-start gap-3">
            <HardDrive className="w-5 h-5 text-[#58a6ff] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {HDD_ARCHITECTURE_SPEC.componente}
              </h2>
              <p className="text-xs font-mono text-[#8b949e] mt-0.5">
                Imagen origen: {HDD_ARCHITECTURE_SPEC.id_imagen} · Archivo: hdd_x5f_arquitectura.json
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={handleDownloadHddJson}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer self-start sm:self-auto whitespace-nowrap"
          >
            <Download className="w-3.5 h-3.5" />
            <span>Descargar JSON</span>
          </button>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-3 gap-5">
          {/* Arquitectura Física */}
          <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e]">
              Arquitectura Física
            </h3>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="font-semibold text-white">Carcasa</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.carcasa}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">
                  PCB ({HDD_ARCHITECTURE_SPEC.arquitectura_fisica.pcb.color})
                </dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.pcb.ubicacion} ·{' '}
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.pcb.funcion}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Motor Spindle</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.motor_spindle.tipo} ·{' '}
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.motor_spindle.rpm_tipico}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Internos sellados</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_fisica.internos_no_visibles.join(
                    ' · ',
                  )}
                </dd>
              </div>
            </dl>
          </div>

          {/* Arquitectura Lógica */}
          <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e] flex items-center gap-1.5">
              <Cpu className="w-3.5 h-3.5" />
              <span>Arquitectura Lógica</span>
            </h3>
            <dl className="space-y-2.5 text-xs">
              <div>
                <dt className="font-semibold text-white">Interfaz</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_logica.interfaz}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Controlador</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_logica.controlador}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Sectores</dt>
                <dd className="font-mono text-[#a5d6ff]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_logica.sectores}
                </dd>
              </div>
              <div>
                <dt className="font-semibold text-white">Firmware</dt>
                <dd className="text-[#8b949e]">
                  {HDD_ARCHITECTURE_SPEC.arquitectura_logica.firmware.join(' · ')}
                </dd>
              </div>
            </dl>
          </div>

          {/* Puntos Clave de Inspección Óptica */}
          <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-4 space-y-3">
            <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e]">
              Puntos Clave en Fotografía
            </h3>
            <div className="space-y-2.5">
              {HDD_ARCHITECTURE_SPEC.puntos_clave_foto.map((pt) => (
                <div
                  key={pt.nombre}
                  className="p-2.5 bg-[#161b22] border border-[#30363d] rounded-lg text-xs"
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="font-semibold text-white">
                      {pt.nombre}
                    </span>
                    <span className="font-mono text-[11px] text-[#8b949e]">
                      {pt.posicion}
                    </span>
                  </div>
                  <p className="text-[#8b949e] mt-0.5">{pt.descripcion}</p>
                </div>
              ))}
            </div>
          </div>
        </div>
      </section>

      {/* Interactive Viewer 2: Arterypay UI & Solaris + Meta AI Reference */}
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        <section className="lg:col-span-8 bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-5">
          <div className="flex items-start gap-3 border-b border-[#30363d] pb-4">
            <Layers className="w-5 h-5 text-[#58a6ff] mt-0.5 shrink-0" />
            <div>
              <h2 className="font-display text-lg font-bold text-white">
                {ARTERYPAY_SOLARIS_SPEC.title}
              </h2>
              <p className="text-xs text-[#8b949e] mt-1">
                {ARTERYPAY_SOLARIS_SPEC.summary}
              </p>
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-5">
            <div className="space-y-3">
              <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e]">
                Componentes Clave Identificados
              </h3>
              {ARTERYPAY_SOLARIS_SPEC.keyComponents.map((comp) => (
                <div
                  key={comp.name}
                  className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg text-xs"
                >
                  <p className="font-semibold text-white">{comp.name}</p>
                  <p className="text-[#8b949e] mt-0.5">{comp.detail}</p>
                </div>
              ))}
            </div>

            <div className="space-y-4">
              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e] mb-2">
                  Semántica de Estados (Status States)
                </h3>
                <div className="space-y-2">
                  {ARTERYPAY_SOLARIS_SPEC.statusSemantics.map((item) => (
                    <div
                      key={item.tone}
                      className="flex items-center justify-between gap-3 p-2.5 bg-[#0d1117] border border-[#30363d] rounded-lg text-xs"
                    >
                      <span className="font-semibold text-white">
                        {item.tone}
                      </span>
                      <span className="text-[#8b949e] text-right">
                        {item.meaning}
                      </span>
                    </div>
                  ))}
                </div>
              </div>

              <div>
                <h3 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e] mb-2">
                  Recomendaciones de Implementación
                </h3>
                <ul className="space-y-1.5 text-xs text-[#8b949e] list-disc pl-4">
                  {ARTERYPAY_SOLARIS_SPEC.recommendations.map((rec) => (
                    <li key={rec}>{rec}</li>
                  ))}
                </ul>
              </div>
            </div>
          </div>
        </section>

        <section className="lg:col-span-4 bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-4">
          <div className="flex items-center gap-2 border-b border-[#30363d] pb-3">
            <Link2 className="w-4 h-4 text-[#58a6ff]" />
            <h2 className="font-display text-base font-semibold text-white">
              Referencia Meta AI (Copied text)
            </h2>
          </div>

          <p className="text-xs text-[#8b949e] leading-relaxed">
            Enlace compartido vinculado a los diseños y análisis de Scanner-Script sobre Arterypay UI y Solaris.
          </p>

          <div className="p-3 bg-[#0d1117] border border-[#30363d] rounded-lg font-mono text-xs text-[#a5d6ff] break-all">
            {META_AI_SHARE_URL}
          </div>

          {metaAiHref && (
            <a
              href={metaAiHref}
              target="_blank"
              rel="noopener noreferrer"
              className="w-full inline-flex items-center justify-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043]"
            >
              <span>Abrir enlace compartido Meta AI</span>
              <ExternalLink className="w-3.5 h-3.5" />
            </a>
          )}
        </section>
      </div>
    </div>
  );
}
