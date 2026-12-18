import { useState } from 'react';
import {
  Check,
  CheckCircle2,
  Code2,
  Copy,
  Cpu,
  Database,
  Download,
  GitBranch,
  Layers,
  Sparkles,
  Wrench,
} from 'lucide-react';
import { authFetch } from '../lib/firebase.ts';
import type {
  StudioAttachment,
  StudioChatMessage,
  StudioModelId,
  StudioRebuildBlueprint,
  WorkspaceSummary,
} from '../types/cloud.ts';
import { StudioComposer } from './StudioComposer.tsx';

interface SystemStudioPanelProps {
  messages: StudioChatMessage[];
  onMarkMessageApplied: (messageId: string) => void;
  prompt: string;
  onPromptChange: (value: string) => void;
  model: StudioModelId;
  onModelChange: (model: StudioModelId) => void;
  attachments: StudioAttachment[];
  onAddAttachment: (attachment: StudioAttachment) => void;
  onRemoveAttachment: (id: string) => void;
  onSubmitPrompt: () => Promise<void>;
  submitting: boolean;
  studioError: string | null;
  summary: WorkspaceSummary;
  onWorkspaceChanged: () => Promise<void>;
  onNavigateToVault: () => void;
}

const QUICK_REBUILD_PROMPTS = [
  'Reconstruir un módulo completo de inventario técnico con alertas y esquema en Cloud SQL',
  'Diseñar una colección de auditoría y telemetría en tiempo real con código React + Express',
  'Analizar los archivos adjuntos o de nube y generar su estructura en PostgreSQL',
];

function formatVisibleModelName(modelId?: string): string {
  const id = modelId || 'gemini-4-hydrogen';
  if (id === 'gemini-4-hydrogen') return 'GAMETA 4 Hydrogen';
  if (id === 'gemini-3.8-flash') return 'GAMETA 3.8 Flash';
  if (id === 'gemini-3.5-flash-lite') return 'GAMETA 3.5 Flash-Lite';
  return id.replace(/gemini/gi, 'GAMETA');
}

export function SystemStudioPanel({
  messages,
  onMarkMessageApplied,
  prompt,
  onPromptChange,
  model,
  onModelChange,
  attachments,
  onAddAttachment,
  onRemoveAttachment,
  onSubmitPrompt,
  submitting,
  studioError,
  summary,
  onWorkspaceChanged,
  onNavigateToVault,
}: SystemStudioPanelProps) {
  const [applyingId, setApplyingId] = useState<string | null>(null);
  const [applyError, setApplyError] = useState<string | null>(null);
  const [applySuccess, setApplySuccess] = useState<string | null>(null);
  const [copiedKey, setCopiedKey] = useState<string | null>(null);

  const handleApplyBlueprint = async (
    messageId: string,
    blueprint: StudioRebuildBlueprint,
  ) => {
    setApplyingId(messageId);
    setApplyError(null);
    setApplySuccess(null);

    try {
      const res = await authFetch('/api/studio/apply-blueprint', {
        method: 'POST',
        body: JSON.stringify({
          blueprintTitle: blueprint.blueprintTitle,
          collectionsToCreate: blueprint.collectionsToCreate,
          sampleRecords: blueprint.sampleRecords,
          codeArtifacts: blueprint.codeArtifacts,
        }),
      });
      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        throw new Error(
          data.error || 'No se pudo aplicar la reconstrucción en Cloud SQL.',
        );
      }

      onMarkMessageApplied(messageId);
      await onWorkspaceChanged();
      setApplySuccess(
        `Sistema reconstruido en Cloud SQL: ${data.createdCollections} colecciones y ${data.createdRecords} registros creados.`,
      );
    } catch (err) {
      setApplyError(
        err instanceof Error
          ? err.message
          : 'Error al aplicar el plano en Cloud SQL.',
      );
    } finally {
      setApplyingId(null);
    }
  };

  const handleCopyCode = async (key: string, code: string) => {
    try {
      await navigator.clipboard.writeText(code);
      setCopiedKey(key);
      setTimeout(() => setCopiedKey(null), 1800);
    } catch {
      // Clipboard blocked in restricted frame
    }
  };

  const handleDownloadCode = (filePath: string, code: string) => {
    const fileName = filePath.split('/').pop() || 'reconstructed-module.ts';
    const blob = new Blob([code], { type: 'text/plain;charset=utf-8' });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    URL.revokeObjectURL(url);
  };

  return (
    <div className="space-y-6">
      {/* Header Telemetry Bar */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
        <div className="max-w-2xl">
          <div className="flex items-center gap-2 text-xs font-mono text-[#58a6ff] mb-1">
            <Cpu className="w-3.5 h-3.5" />
            <span>Estudio Integrado de Reconstrucción Autónoma</span>
          </div>
          <h1 className="font-display text-xl font-bold text-white">
            Estudio del Sistema — sistemobile DC 🔥
          </h1>
          <p className="text-sm text-[#8b949e] mt-1">
            Reconstruye colecciones en Cloud SQL, genera módulos TypeScript/React/Express y procesa archivos locales, de Google Drive o capturas de cámara en un solo lugar.
          </p>
        </div>

        <div className="flex flex-wrap items-center gap-3 shrink-0">
          <div className="px-3.5 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-xs">
            <span className="text-[#8b949e]">Colecciones: </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {summary.collectionsCount}
            </span>
          </div>
          <div className="px-3.5 py-2 rounded-lg bg-[#0d1117] border border-[#30363d] text-xs">
            <span className="text-[#8b949e]">Registros: </span>
            <span className="font-mono font-semibold text-white tabular-nums">
              {summary.recordsCount}
            </span>
          </div>
          <button
            type="button"
            onClick={onNavigateToVault}
            className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer whitespace-nowrap"
          >
            <GitBranch className="w-3.5 h-3.5" />
            <span>GitHub y Bóveda</span>
          </button>
        </div>
      </div>

      {(studioError || applyError) && (
        <div
          role="alert"
          className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]"
        >
          {studioError || applyError}
        </div>
      )}

      {applySuccess && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex items-center gap-2">
          <CheckCircle2 className="w-4 h-4 shrink-0" />
          <span>{applySuccess}</span>
        </div>
      )}

      {/* Conversation / Rebuild Blueprints Thread */}
      <div className="space-y-4">
        {messages.length === 0 ? (
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-8 space-y-5">
            <div className="max-w-xl">
              <h2 className="font-display text-lg font-semibold text-white flex items-center gap-2">
                <Wrench className="w-4 h-4 text-[#58a6ff]" />
                <span>¿Qué parte de tu sistema quieres reconstruir hoy?</span>
              </h2>
              <p className="text-xs text-[#8b949e] mt-1.5 leading-relaxed">
                Usa el botón <span className="font-mono text-white">+</span> abajo o en la barra lateral para adjuntar archivos locales, importar desde <span className="text-[#58a6ff]">Google Drive</span> o tomar una foto con la cámara, y pide cambios al Estudio.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              {QUICK_REBUILD_PROMPTS.map((suggestion) => (
                <button
                  key={suggestion}
                  type="button"
                  onClick={() => onPromptChange(suggestion)}
                  className="p-3.5 rounded-xl bg-[#0d1117] border border-[#30363d] hover:border-[#58a6ff] text-left text-xs text-[#f0f6fc] transition-colors cursor-pointer leading-relaxed"
                >
                  <Sparkles className="w-3.5 h-3.5 text-[#58a6ff] mb-2" />
                  <span>{suggestion}</span>
                </button>
              ))}
            </div>
          </div>
        ) : (
          messages.map((msg) => {
            if (msg.role === 'user') {
              return (
                <div
                  key={msg.id}
                  className="bg-[#161b22] border border-[#30363d] rounded-xl p-4 space-y-2.5"
                >
                  <div className="flex items-center justify-between text-[11px] text-[#8b949e]">
                    <span className="font-semibold text-[#58a6ff]">
                      Solicitud de Reconstrucción
                    </span>
                    <span className="font-mono">{formatVisibleModelName(msg.model)}</span>
                  </div>
                  <p className="text-sm text-white whitespace-pre-wrap leading-relaxed">
                    {msg.text}
                  </p>
                  {msg.attachments && msg.attachments.length > 0 && (
                    <div className="flex flex-wrap gap-2 pt-1">
                      {msg.attachments.map((att) => (
                        <div
                          key={att.id}
                          className="inline-flex items-center gap-1.5 px-2.5 py-1 rounded-md bg-[#0d1117] border border-[#30363d] text-xs text-[#a5d6ff]"
                        >
                          <span className="font-mono">{att.name}</span>
                          <span className="text-[10px] text-[#8b949e]">
                            ({att.source})
                          </span>
                        </div>
                      ))}
                    </div>
                  )}
                </div>
              );
            }

            const bp = msg.blueprint;
            return (
              <div
                key={msg.id}
                className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-5"
              >
                <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 border-b border-[#30363d] pb-3.5">
                  <div>
                    <p className="text-[11px] font-mono text-[#58a6ff]">
                      {formatVisibleModelName(msg.model)} · Estudio del Sistema
                    </p>
                    <h3 className="font-display text-lg font-bold text-white mt-0.5">
                      {bp?.blueprintTitle || 'Plano de Reconstrucción'}
                    </h3>
                  </div>

                  {bp &&
                    (bp.collectionsToCreate.length > 0 ||
                      bp.sampleRecords.length > 0 ||
                      bp.codeArtifacts.length > 0) && (
                      <button
                        type="button"
                        disabled={applyingId === msg.id || msg.appliedToCloud}
                        onClick={() => void handleApplyBlueprint(msg.id, bp)}
                        className="inline-flex items-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer whitespace-nowrap shrink-0"
                      >
                        <Database className="w-3.5 h-3.5" />
                        <span>
                          {msg.appliedToCloud
                            ? 'Aplicado en Cloud SQL'
                            : applyingId === msg.id
                              ? 'Reconstruyendo...'
                              : 'Aplicar reconstrucción en Cloud SQL'}
                        </span>
                      </button>
                    )}
                </div>

                <p className="text-sm text-[#f0f6fc] leading-relaxed whitespace-pre-wrap">
                  {bp?.assistantReply || msg.text}
                </p>

                {bp?.architectureSummary && (
                  <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-xs text-[#8b949e] leading-relaxed">
                    <span className="font-semibold text-white">Arquitectura: </span>
                    {bp.architectureSummary}
                  </div>
                )}

                {/* Proposed Cloud SQL Collections */}
                {bp && bp.collectionsToCreate.length > 0 && (
                  <div className="space-y-2.5">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e] flex items-center gap-1.5">
                      <Layers className="w-3.5 h-3.5 text-[#58a6ff]" />
                      <span>Colecciones y Esquemas Cloud SQL propuestos</span>
                    </h4>
                    <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                      {bp.collectionsToCreate.map((col) => (
                        <div
                          key={col.name}
                          className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-2"
                        >
                          <div className="flex items-center justify-between gap-2">
                            <span className="text-xs font-semibold text-white">
                              {col.name}
                            </span>
                            <span className="text-[11px] font-mono text-[#58a6ff]">
                              {col.category}
                            </span>
                          </div>
                          <p className="text-xs text-[#8b949e]">
                            {col.description}
                          </p>
                          <div className="flex flex-wrap gap-1.5 pt-1">
                            {col.schemaFields.map((f) => (
                              <span
                                key={f.name}
                                className="px-2 py-0.5 rounded bg-[#161b22] border border-[#30363d] font-mono text-[11px] text-[#a5d6ff]"
                              >
                                {f.name}: {f.type}
                              </span>
                            ))}
                          </div>
                        </div>
                      ))}
                    </div>
                  </div>
                )}

                {/* Generated Code Artifacts */}
                {bp && bp.codeArtifacts.length > 0 && (
                  <div className="space-y-3">
                    <h4 className="text-xs font-semibold uppercase tracking-wide text-[#8b949e] flex items-center gap-1.5">
                      <Code2 className="w-3.5 h-3.5 text-[#3fb950]" />
                      <span>Módulos de Código Reconstruidos</span>
                    </h4>
                    {bp.codeArtifacts.map((artifact) => {
                      const key = `${msg.id}-${artifact.filePath}`;
                      return (
                        <div
                          key={key}
                          className="rounded-lg border border-[#30363d] bg-[#010409] overflow-hidden"
                        >
                          <div className="px-3.5 py-2 bg-[#0d1117] border-b border-[#30363d] flex items-center justify-between gap-3">
                            <div className="min-w-0">
                              <p className="text-xs font-mono font-semibold text-white truncate">
                                {artifact.filePath}
                              </p>
                              <p className="text-[11px] text-[#8b949e] truncate">
                                {artifact.summary}
                              </p>
                            </div>
                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() =>
                                  void handleCopyCode(key, artifact.code)
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded hover:bg-[#30363d] cursor-pointer"
                              >
                                {copiedKey === key ? (
                                  <>
                                    <Check className="w-3 h-3 text-[#3fb950]" />
                                    <span>Copiado</span>
                                  </>
                                ) : (
                                  <>
                                    <Copy className="w-3 h-3" />
                                    <span>Copiar</span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() =>
                                  handleDownloadCode(
                                    artifact.filePath,
                                    artifact.code,
                                  )
                                }
                                className="inline-flex items-center gap-1 px-2.5 py-1 text-[11px] font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded hover:bg-[#30363d] cursor-pointer"
                              >
                                <Download className="w-3 h-3" />
                                <span>Descargar</span>
                              </button>
                            </div>
                          </div>
                          <pre className="p-3.5 text-xs font-mono text-[#a5d6ff] overflow-x-auto max-h-80 leading-relaxed">
                            {artifact.code}
                          </pre>
                        </div>
                      );
                    })}
                  </div>
                )}

                {bp && bp.nextSteps.length > 0 && (
                  <div className="pt-2 border-t border-[#30363d]">
                    <p className="text-xs font-semibold text-white mb-1.5">
                      Próximos pasos recomendados
                    </p>
                    <ul className="space-y-1 text-xs text-[#8b949e] list-disc pl-4">
                      {bp.nextSteps.map((step) => (
                        <li key={step}>{step}</li>
                      ))}
                    </ul>
                  </div>
                )}
              </div>
            );
          })
        )}
      </div>

      {/* Main Workspace Studio Composer */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-4">
        <StudioComposer
          prompt={prompt}
          onPromptChange={onPromptChange}
          model={model}
          onModelChange={onModelChange}
          attachments={attachments}
          onAddAttachment={onAddAttachment}
          onRemoveAttachment={onRemoveAttachment}
          onSubmit={onSubmitPrompt}
          submitting={submitting}
          variant="workspace"
        />
      </div>
    </div>
  );
}
