import { useState, useMemo, useEffect, useRef } from 'react';
import {
  Bot,
  Check,
  Copy,
  ExternalLink,
  Filter,
  FolderGit2,
  Layers,
  Menu,
  Plane,
  Search,
  Settings,
  Wrench,
  X,
} from 'lucide-react';
import {
  ECOSYSTEM_PROJECTS,
  type EcosystemProject,
} from '../data/ecosystemProjects.ts';

export interface BotCatalogItem {
  id: string;
  name: string;
  category: string;
  description: string;
  targetAudience: string;
  exampleTasks: string[];
  compatibleTools: string[];
  status: 'Demo / por conectar' | 'Demo';
}

const BOT_CATALOG: BotCatalogItem[] = [
  {
    id: 'atencion-cliente',
    name: 'Bot de Atención al Cliente',
    category: 'Soporte y Atención',
    description:
      'Asistente conversacional 24/7 para resolver preguntas frecuentes, guiar usuarios y derivar casos complejos a agentes humanos.',
    targetAudience: 'Empresas de e-commerce, servicios y portales de atención.',
    exampleTasks: [
      'Responder FAQs de envíos y garantías',
      'Consultar estatus de pedidos',
      'Derivar tickets a soporte humano',
    ],
    compatibleTools: [
      'Chat web',
      'WhatsApp/mensajería',
      'Correo',
      'Formularios',
      'Base de datos/colecciones',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'ventas-cotizaciones',
    name: 'Bot de Ventas y Cotizaciones',
    category: 'Comercial',
    description:
      'Califica leads, recopila requerimientos del cliente y genera propuestas o cotizaciones preliminares de forma interactiva.',
    targetAudience: 'Equipos comerciales, inmobiliarias y agencias B2B.',
    exampleTasks: [
      'Calificar presupuesto y necesidades del cliente',
      'Generar estimaciones rápidas de servicios',
      'Agendar llamadas de demostración',
    ],
    compatibleTools: [
      'Chat web',
      'WhatsApp/mensajería',
      'Catálogo/inventario',
      'Formularios',
      'Base de datos/colecciones',
      'Enlaces externos',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'soporte-tecnico',
    name: 'Bot de Soporte Técnico',
    category: 'TI y Operaciones',
    description:
      'Diagnostica incidencias técnicas paso a paso, revisa manuales y recopila logs o capturas para el equipo de ingeniería.',
    targetAudience: 'Empresas SaaS, soporte de TI y fabricantes de hardware.',
    exampleTasks: [
      'Guía de solución de errores comunes',
      'Recopilación de reportes y capturas',
      'Escalamiento a guardias de sistemas',
    ],
    compatibleTools: [
      'Chat web',
      'Documentos y OCR',
      'Base de datos/colecciones',
      'Notificaciones',
      'Enlaces externos',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'reservas-citas',
    name: 'Bot de Reservas y Citas',
    category: 'Agenda y Servicios',
    description:
      'Gestiona la disponibilidad en tiempo real, confirma citas, envía recordatorios automáticos y reagenda sesiones.',
    targetAudience: 'Clínicas, salones de belleza, consultorios y asesores.',
    exampleTasks: [
      'Agendar citas según horario disponible',
      'Enviar confirmaciones por correo o chat',
      'Reagendar o cancelar citas',
    ],
    compatibleTools: [
      'Chat web',
      'WhatsApp/mensajería',
      'Calendario',
      'Correo',
      'Notificaciones',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'cobranza-recordatorios',
    name: 'Bot de Cobranza y Recordatorios',
    category: 'Finanzas y Operaciones',
    description:
      'Envía notificaciones amistosas de pago próximo, comparte estados de cuenta y facilita enlaces de pago seguro.',
    targetAudience: 'Departamentos de finanzas, escuelas y prestadores de servicios.',
    exampleTasks: [
      'Recordatorios de facturas vencidas',
      'Envío de ligas de pago',
      'Registro de comprobantes',
    ],
    compatibleTools: [
      'WhatsApp/mensajería',
      'Correo',
      'Base de datos/colecciones',
      'Documentos y OCR',
      'Notificaciones',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'inventario-catalogo',
    name: 'Bot de Inventario y Catálogo',
    category: 'Logística y Comercio',
    description:
      'Consulta stock disponible, características de productos, ubicaciones de almacén y tiempos de entrega estimados.',
    targetAudience: 'Bodegas, distribuidores y tiendas minoristas.',
    exampleTasks: [
      'Verificar existencia de artículos por SKU',
      'Recomendar productos alternativos',
      'Consultar sucursales con stock',
    ],
    compatibleTools: [
      'Catálogo/inventario',
      'Chat web',
      'Base de datos/colecciones',
      'Imágenes',
      'Reportes',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'escaneo-documentos',
    name: 'Bot de Escaneo y Documentos (OCR)',
    category: 'Procesamiento IA',
    description:
      'Extrae texto y datos estructurados de facturas, identificaciones y contratos para validación automática.',
    targetAudience: 'Áreas legales, recursos humanos y administración.',
    exampleTasks: [
      'Extraer datos de facturas PDF o imagen',
      'Validar campos clave en contratos',
      'Clasificar documentos fiscales',
    ],
    compatibleTools: [
      'Documentos y OCR',
      'Imágenes',
      'Base de datos/colecciones',
      'Reportes',
      'Correo',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'correo-notificaciones',
    name: 'Bot de Correo y Notificaciones',
    category: 'Comunicaciones',
    description:
      'Redacta correos personalizados, envía boletines informativos y gestiona alertas multicanal según eventos del sistema.',
    targetAudience: 'Equipos de marketing, operaciones y gerencia.',
    exampleTasks: [
      'Redactar respuestas y comunicados',
      'Enviar alertas automáticas de incidencias',
      'Resumir hilos de correo largos',
    ],
    compatibleTools: ['Correo', 'Notificaciones', 'Chat web', 'Documentos y OCR'],
    status: 'Demo / por conectar',
  },
  {
    id: 'reportes-analisis',
    name: 'Bot de Reportes y Análisis de Datos',
    category: 'Inteligencia de Negocio',
    description:
      'Analiza métricas de la base de datos, genera resúmenes ejecutivos y responde preguntas sobre el rendimiento operativo.',
    targetAudience: 'Directivos, analistas y gerentes de proyecto.',
    exampleTasks: [
      'Resumen de registros activos y pendientes',
      'Análisis de tendencias por fecha',
      'Generación de reportes tabulares',
    ],
    compatibleTools: [
      'Reportes',
      'Base de datos/colecciones',
      'Documentos y OCR',
      'Enlaces externos',
    ],
    status: 'Demo / por conectar',
  },
  {
    id: 'automatizacion-interna',
    name: 'Bot de Automatización Interna',
    category: 'Productividad',
    description:
      'Orquesta tareas rutinarias entre diferentes áreas, asigna pendientes y sincroniza flujos de trabajo.',
    targetAudience: 'Equipos de operaciones y gestión interna.',
    exampleTasks: [
      'Crear tareas automáticas por eventos',
      'Sincronizar avisos entre canales',
      'Verificar estados de procesos',
    ],
    compatibleTools: [
      'Notificaciones',
      'Base de datos/colecciones',
      'Correo',
      'Formularios',
      'Calendario',
    ],
    status: 'Demo / por conectar',
  },
];

const ALL_TOOLS_LIST = [
  'Chat web',
  'WhatsApp/mensajería',
  'Correo',
  'Calendario',
  'Formularios',
  'Catálogo/inventario',
  'Documentos y OCR',
  'Base de datos/colecciones',
  'Reportes',
  'Notificaciones',
  'Voz',
  'Imágenes',
  'Enlaces externos',
];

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

export function AirportBotsPanel() {
  const [searchQuery, setSearchQuery] = useState('');
  const [selectedCategory, setSelectedCategory] = useState<string>('all');
  const [selectedBotId, setSelectedBotId] = useState<string | null>(null);
  const [selectedTools, setSelectedTools] = useState<Record<string, boolean>>({});
  const [copiedSummary, setCopiedSummary] = useState(false);

  // Ecosystem card menu & settings state
  const [openMenuCardId, setOpenMenuCardId] = useState<string | null>(null);
  const [copiedLinkId, setCopiedLinkId] = useState<string | null>(null);
  const [settingsProject, setSettingsProject] = useState<EcosystemProject | null>(
    null,
  );
  const [localCardNotes, setLocalCardNotes] = useState<Record<string, string>>(
    () => {
      try {
        const raw = localStorage.getItem('sistemobile_ecosystem_notes_v1');
        return raw ? (JSON.parse(raw) as Record<string, string>) : {};
      } catch {
        return {};
      }
    },
  );
  const [noteSavedFeedback, setNoteSavedFeedback] = useState(false);

  const cardsContainerRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const handleOutside = (e: MouseEvent) => {
      if (
        cardsContainerRef.current &&
        !cardsContainerRef.current.contains(e.target as Node)
      ) {
        setOpenMenuCardId(null);
      }
    };
    document.addEventListener('mousedown', handleOutside);
    return () => document.removeEventListener('mousedown', handleOutside);
  }, []);

  const categories = useMemo(() => {
    const set = new Set(BOT_CATALOG.map((b) => b.category));
    return ['all', ...Array.from(set)];
  }, []);

  const filteredBots = useMemo(() => {
    const q = searchQuery.trim().toLowerCase();
    return BOT_CATALOG.filter((bot) => {
      if (selectedCategory !== 'all' && bot.category !== selectedCategory) {
        return false;
      }
      if (!q) return true;
      const inName = bot.name.toLowerCase().includes(q);
      const inDesc = bot.description.toLowerCase().includes(q);
      const inAud = bot.targetAudience.toLowerCase().includes(q);
      const inTasks = bot.exampleTasks.some((t) => t.toLowerCase().includes(q));
      return inName || inDesc || inAud || inTasks;
    });
  }, [searchQuery, selectedCategory]);

  const selectedBot = useMemo(() => {
    return BOT_CATALOG.find((b) => b.id === selectedBotId) || null;
  }, [selectedBotId]);

  const activeToolsCount = useMemo(() => {
    return Object.values(selectedTools).filter(Boolean).length;
  }, [selectedTools]);

  const toggleTool = (toolName: string) => {
    setSelectedTools((prev) => ({
      ...prev,
      [toolName]: !prev[toolName],
    }));
  };

  const getQuotationSummaryText = () => {
    if (!selectedBot) return '';
    const chosenTools = Object.entries(selectedTools)
      .filter(([, v]) => v)
      .map(([k]) => k);

    return [
      `--- COTIZACIÓN DE BOT (AEROPUERTO DE BOTS) ---`,
      `Bot seleccionado: ${selectedBot.name} (${selectedBot.category})`,
      `Estado: Demo / por conectar`,
      `Herramientas anexadas: ${chosenTools.length > 0 ? chosenTools.join(', ') : 'Ninguna seleccionada'}`,
      `Modelo de costos: Cotización según proyecto`,
      `Nota: El costo depende del alcance, integraciones y soporte requeridos.`,
      `----------------------------------------------`,
    ].join('\n');
  };

  const handleCopySummary = async () => {
    const text = getQuotationSummaryText();
    if (!text) return;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedSummary(true);
      setTimeout(() => setCopiedSummary(false), 2000);
    } catch {
      // Ignore
    }
  };

  const handleCopyProjectLink = async (project: EcosystemProject) => {
    try {
      await navigator.clipboard.writeText(project.url);
      setCopiedLinkId(project.id);
      setTimeout(() => setCopiedLinkId(null), 1800);
    } catch {
      // Ignore
    }
  };

  const handleSaveCardNote = (projectId: string, note: string) => {
    const next = { ...localCardNotes, [projectId]: note };
    setLocalCardNotes(next);
    try {
      localStorage.setItem(
        'sistemobile_ecosystem_notes_v1',
        JSON.stringify(next),
      );
    } catch {
      // Ignore
    }
    setNoteSavedFeedback(true);
    setTimeout(() => setNoteSavedFeedback(false), 1800);
  };

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-3xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1f6feb]/15 border border-[#58a6ff]/40 text-xs font-mono text-[#58a6ff]">
            <Plane className="w-3.5 h-3.5" />
            <span>✈️ Aeropuerto de bots · Gestión y Catálogo</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            ✈️ Aeropuerto de bots / Gestión
          </h1>
          <p className="text-sm text-[#8b949e] leading-relaxed">
            Accesos reales publicados del ecosistema Sistemobile en categoría{' '}
            <span className="text-white font-semibold">Gestión</span> y catálogo
            de bots configurables para cotización por proyecto.
          </p>
        </div>

        <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-4 shrink-0 lg:w-72 space-y-1.5">
          <p className="text-xs font-semibold text-white">
            Resumen del Panel
          </p>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8b949e]">Apps publicadas (Real):</span>
            <span className="font-mono font-bold text-[#3fb950]">
              {ECOSYSTEM_PROJECTS.length}
            </span>
          </div>
          <div className="flex items-center justify-between text-xs">
            <span className="text-[#8b949e]">Catálogo bots (DEMO):</span>
            <span className="font-mono font-bold text-[#d29922]">
              {BOT_CATALOG.length}
            </span>
          </div>
        </div>
      </div>

      {/* Published Ecosystem Cards (Real / Gestión) */}
      <section ref={cardsContainerRef} className="space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Proyectos Publicados del Ecosistema — Categoría Gestión
            </h2>
            <p className="text-xs text-[#8b949e] mt-0.5">
              Enlaces reales verificados y publicados. Usa ⚙️ Ajustes o el menú
              ☰ en cada tarjeta para abrir, copiar el enlace o ver el repositorio
              cuando exista.
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-1 rounded bg-[#238636]/20 border border-[#2ea043]/40 self-start sm:self-auto shrink-0">
            Publicado / Real
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 xl:grid-cols-4 gap-4">
          {ECOSYSTEM_PROJECTS.map((item) => {
            const validHref = safeExternalUrl(item.url);
            const secondaryHref = item.secondaryUrl
              ? safeExternalUrl(item.secondaryUrl)
              : null;
            const repoHref = item.repo
              ? safeExternalUrl(`https://github.com/${item.repo}`)
              : null;
            const isMenuOpen = openMenuCardId === item.id;
            const justCopied = copiedLinkId === item.id;

            return (
              <div
                key={item.id}
                className="relative bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-4 flex flex-col justify-between gap-4 transition-colors"
              >
                <div className="space-y-2.5">
                  {/* Top Row: Badges & Action Buttons */}
                  <div className="flex items-start justify-between gap-2">
                    <div className="flex flex-wrap items-center gap-1.5">
                      <span className="text-[10px] font-mono text-[#a5d6ff] px-2 py-0.5 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                        {item.category}
                      </span>
                      <span className="text-[10px] font-semibold text-[#3fb950] px-2 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                        {item.statusLabel}
                      </span>
                    </div>

                    <div className="flex items-center gap-1 shrink-0 relative">
                      <button
                        type="button"
                        onClick={() => {
                          setOpenMenuCardId(null);
                          setSettingsProject(item);
                        }}
                        title="Ajustes de la tarjeta"
                        aria-label={`Ajustes de ${item.name}`}
                        className="inline-flex items-center gap-1 px-2 py-1 text-[11px] font-medium text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-md hover:border-[#58a6ff] hover:bg-[#21262d] cursor-pointer"
                      >
                        <Settings className="w-3 h-3 text-[#8b949e]" />
                        <span>⚙️ Ajustes</span>
                      </button>

                      <button
                        type="button"
                        onClick={() =>
                          setOpenMenuCardId((prev) =>
                            prev === item.id ? null : item.id,
                          )
                        }
                        title="Menú de opciones"
                        aria-label={`Menú de ${item.name}`}
                        aria-expanded={isMenuOpen}
                        className="inline-flex items-center justify-center w-7 h-7 text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-md hover:border-[#58a6ff] hover:bg-[#21262d] cursor-pointer"
                      >
                        <Menu className="w-3.5 h-3.5" />
                      </button>

                      {isMenuOpen && (
                        <div
                          role="menu"
                          className="absolute right-0 top-8 w-52 rounded-lg bg-[#0d1117] border border-[#30363d] shadow-2xl p-1.5 z-30 space-y-1"
                        >
                          {validHref && (
                            <a
                              href={validHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              role="menuitem"
                              onClick={() => setOpenMenuCardId(null)}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-[#f0f6fc] rounded hover:bg-[#21262d]"
                            >
                              <span>Abrir</span>
                              <ExternalLink className="w-3 h-3 text-[#58a6ff]" />
                            </a>
                          )}

                          {secondaryHref && (
                            <a
                              href={secondaryHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              role="menuitem"
                              onClick={() => setOpenMenuCardId(null)}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-[#a5d6ff] rounded hover:bg-[#21262d]"
                            >
                              <span>{item.secondaryLabel || 'Abrir editor'}</span>
                              <ExternalLink className="w-3 h-3 text-[#58a6ff]" />
                            </a>
                          )}

                          <button
                            type="button"
                            role="menuitem"
                            onClick={() => {
                              void handleCopyProjectLink(item);
                              setOpenMenuCardId(null);
                            }}
                            className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-[#f0f6fc] rounded hover:bg-[#21262d] cursor-pointer text-left"
                          >
                            <span>Copiar enlace</span>
                            <Copy className="w-3 h-3 text-[#8b949e]" />
                          </button>

                          {repoHref && (
                            <a
                              href={repoHref}
                              target="_blank"
                              rel="noopener noreferrer"
                              role="menuitem"
                              onClick={() => setOpenMenuCardId(null)}
                              className="w-full flex items-center justify-between gap-2 px-2.5 py-1.5 text-xs text-[#a5d6ff] rounded hover:bg-[#21262d]"
                            >
                              <span>Ver repositorio</span>
                              <FolderGit2 className="w-3 h-3 text-[#3fb950]" />
                            </a>
                          )}
                        </div>
                      )}
                    </div>
                  </div>

                  {/* Card Title & Subtitle */}
                  <div>
                    <h3 className="font-display text-base font-bold text-white flex items-center gap-1.5">
                      <span>{item.emoji}</span>
                      <span className="truncate">{item.name}</span>
                    </h3>
                    {item.subtitle && (
                      <p className="text-[11px] font-medium text-[#a5d6ff] mt-0.5 leading-snug">
                        {item.subtitle}
                      </p>
                    )}
                    <p className="text-xs text-[#8b949e] mt-1 leading-relaxed">
                      {item.description}
                    </p>
                  </div>

                  {item.containedModules && item.containedModules.length > 0 && (
                    <div className="flex flex-wrap gap-1 pt-0.5">
                      {item.containedModules.map((mod) => {
                        const isPendingDemo = mod
                          .toLowerCase()
                          .includes('pendiente');
                        return (
                          <span
                            key={mod}
                            className={`text-[10px] px-1.5 py-0.5 rounded border ${
                              isPendingDemo
                                ? 'text-[#d29922] bg-[#d29922]/15 border-[#d29922]/40 font-semibold'
                                : 'text-[#c9d1d9] bg-[#0d1117] border-[#30363d]'
                            }`}
                          >
                            {isPendingDemo ? `${mod} · DEMO` : mod}
                          </span>
                        );
                      })}
                    </div>
                  )}

                  {item.specialBadge && (
                    <div>
                      <span className="inline-block text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40">
                        {item.specialBadge}
                      </span>
                    </div>
                  )}
                </div>

                {/* Card Footer: Clickable URL & Repo reference */}
                <div className="pt-3 border-t border-[#30363d] space-y-2">
                  {validHref && (
                    <a
                      href={validHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#0d1117] border border-[#30363d] hover:border-[#58a6ff] text-[11px] font-mono text-[#58a6ff] group"
                    >
                      <span className="truncate">
                        {item.primaryLabel || item.url}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  )}

                  {secondaryHref && (
                    <a
                      href={secondaryHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-2.5 py-1.5 rounded-lg bg-[#010409] border border-[#30363d] hover:border-[#58a6ff] text-[11px] font-medium text-[#a5d6ff] group"
                    >
                      <span className="truncate">
                        {item.secondaryLabel || 'Abrir en el editor'}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0 group-hover:translate-x-0.5 transition-transform" />
                    </a>
                  )}

                  {item.internalAssetPath && (
                    <a
                      href={item.internalAssetPath}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 px-2.5 py-1 rounded bg-[#010409] border border-[#30363d] text-[10px] font-mono text-[#8b949e] hover:text-white"
                    >
                      <span className="truncate">
                        Asset local: {item.internalAssetPath}
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}

                  {repoHref && item.repo && (
                    <a
                      href={repoHref}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="flex items-center justify-between gap-2 text-[11px] font-mono text-[#8b949e] hover:text-[#3fb950]"
                    >
                      <span className="truncate flex items-center gap-1">
                        <FolderGit2 className="w-3 h-3 shrink-0" />
                        <span className="truncate">{item.repo}</span>
                      </span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  )}

                  {justCopied && (
                    <p className="text-[11px] text-[#3fb950] flex items-center gap-1">
                      <Check className="w-3 h-3" />
                      <span>Enlace copiado al portapapeles</span>
                    </p>
                  )}
                </div>
              </div>
            );
          })}
        </div>
      </section>

      {/* Catalog & Configurator Section (Demo / por conectar) */}
      <div className="pt-4 border-t border-[#30363d] space-y-4">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2">
          <div>
            <h2 className="font-display text-lg font-bold text-white">
              Catálogo de Bots y Herramientas Anexables
            </h2>
            <p className="text-xs text-[#8b949e]">
              Plantillas de configuración para cotizar según proyecto (sin conexión activa de backend).
            </p>
          </div>
          <span className="text-[11px] font-semibold text-[#d29922] px-2.5 py-1 rounded bg-[#d29922]/15 border border-[#d29922]/40 self-start sm:self-auto">
            DEMO / por conectar
          </span>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
          {/* Left: Search & Bot Cards */}
          <div className="lg:col-span-8 space-y-5">
            <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-4 flex flex-col sm:flex-row gap-3 items-center justify-between">
              <div className="relative flex-1 w-full">
                <Search className="w-4 h-4 text-[#8b949e] absolute left-3 top-1/2 -translate-y-1/2" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Buscar bots por nombre, tareas o funciones..."
                  className="w-full pl-9 pr-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] placeholder-[#6e7681] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                />
              </div>

              <div className="flex items-center gap-2 w-full sm:w-auto shrink-0">
                <Filter className="w-3.5 h-3.5 text-[#8b949e]" />
                <select
                  value={selectedCategory}
                  onChange={(e) => setSelectedCategory(e.target.value)}
                  className="w-full sm:w-auto px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                >
                  <option value="all">Todas las categorías</option>
                  {categories
                    .filter((c) => c !== 'all')
                    .map((cat) => (
                      <option key={cat} value={cat}>
                        {cat}
                      </option>
                    ))}
                </select>
              </div>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              {filteredBots.map((bot) => {
                const isSelected = selectedBotId === bot.id;
                return (
                  <div
                    key={bot.id}
                    onClick={() => setSelectedBotId(bot.id)}
                    className={`bg-[#161b22] border rounded-xl p-5 space-y-3 cursor-pointer transition-all flex flex-col justify-between ${
                      isSelected
                        ? 'border-[#58a6ff] bg-[#1f6feb]/10 shadow-lg'
                        : 'border-[#30363d] hover:border-[#8b949e]'
                    }`}
                  >
                    <div className="space-y-2">
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex items-center gap-2">
                          <div className="w-8 h-8 rounded-lg bg-[#0d1117] border border-[#30363d] flex items-center justify-center shrink-0">
                            <Bot className="w-4 h-4 text-[#58a6ff]" />
                          </div>
                          <div>
                            <span className="text-[10px] font-mono text-[#8b949e]">
                              {bot.category}
                            </span>
                            <h3 className="font-display text-sm font-bold text-white leading-tight">
                              {bot.name}
                            </h3>
                          </div>
                        </div>
                        <span className="text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40 shrink-0">
                          {bot.status}
                        </span>
                      </div>

                      <p className="text-xs text-[#8b949e] leading-relaxed line-clamp-2">
                        {bot.description}
                      </p>

                      <div className="pt-1">
                        <p className="text-[11px] font-medium text-white mb-1">
                          Ejemplos de tareas:
                        </p>
                        <ul className="space-y-1 pl-3 text-[11px] text-[#8b949e] list-disc">
                          {bot.exampleTasks.slice(0, 2).map((t) => (
                            <li key={t} className="truncate">
                              {t}
                            </li>
                          ))}
                        </ul>
                      </div>
                    </div>

                    <div className="pt-3 border-t border-[#30363d] flex items-center justify-between text-xs">
                      <span className="text-[#58a6ff] font-medium">
                        {isSelected ? 'Bot seleccionado' : 'Seleccionar bot'}
                      </span>
                      <span className="font-mono text-[11px] text-[#8b949e]">
                        {bot.compatibleTools.length} herramientas
                      </span>
                    </div>
                  </div>
                );
              })}
            </div>
          </div>

          {/* Right: Quotation & Tool Anexing Configurator */}
          <div className="lg:col-span-4 space-y-5 lg:sticky lg:top-6">
            <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-5">
              <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
                <div className="flex items-center gap-2">
                  <Wrench className="w-4 h-4 text-[#58a6ff]" />
                  <h2 className="font-display text-base font-semibold text-white">
                    Configurador y Cotización
                  </h2>
                </div>
                <span className="text-[10px] font-mono text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40">
                  DEMO
                </span>
              </div>

              {selectedBot ? (
                <div className="space-y-4">
                  <div className="p-3.5 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-white">
                        {selectedBot.name}
                      </span>
                      <span className="text-[10px] text-[#58a6ff] font-mono">
                        {selectedBot.category}
                      </span>
                    </div>
                    <p className="text-xs text-[#8b949e] leading-relaxed">
                      {selectedBot.targetAudience}
                    </p>
                  </div>

                  <div className="space-y-2">
                    <div className="flex items-center justify-between">
                      <label className="text-xs font-medium text-white flex items-center gap-1.5">
                        <Layers className="w-3.5 h-3.5 text-[#58a6ff]" />
                        <span>Anexar herramientas ({activeToolsCount})</span>
                      </label>
                      <span className="text-[11px] text-[#8b949e]">
                        Compatibles
                      </span>
                    </div>

                    <div className="grid grid-cols-1 gap-1.5 max-h-56 overflow-y-auto pr-1">
                      {ALL_TOOLS_LIST.map((toolName) => {
                        const isCompatible =
                          selectedBot.compatibleTools.includes(toolName);
                        const isChecked = Boolean(selectedTools[toolName]);
                        return (
                          <button
                            key={toolName}
                            type="button"
                            onClick={() => toggleTool(toolName)}
                            className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs transition-colors cursor-pointer text-left border ${
                              isChecked
                                ? 'bg-[#1f6feb]/20 border-[#58a6ff] text-white font-medium'
                                : isCompatible
                                  ? 'bg-[#0d1117] border-[#30363d] text-[#f0f6fc] hover:border-[#8b949e]'
                                  : 'bg-[#0d1117]/50 border-[#30363d]/50 text-[#8b949e]/70'
                            }`}
                          >
                            <span className="truncate">{toolName}</span>
                            <div className="flex items-center gap-1.5 shrink-0">
                              {isCompatible && !isChecked && (
                                <span className="text-[9px] text-[#3fb950] font-mono">
                                  Sugerida
                                </span>
                              )}
                              <div
                                className={`w-4 h-4 rounded border flex items-center justify-center ${
                                  isChecked
                                    ? 'bg-[#1f6feb] border-[#58a6ff] text-white'
                                    : 'border-[#30363d] bg-[#161b22]'
                                }`}
                              >
                                {isChecked && <Check className="w-3 h-3" />}
                              </div>
                            </div>
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Quotation Summary Box */}
                  <div className="p-4 rounded-xl bg-[#0d1117] border border-[#30363d] space-y-3">
                    <div className="flex items-center justify-between border-b border-[#30363d] pb-2">
                      <span className="text-xs font-semibold text-white">
                        Estimación de Proyecto
                      </span>
                      <span className="text-xs font-mono font-bold text-[#3fb950]">
                        Cotización según proyecto
                      </span>
                    </div>

                    <p className="text-[11px] text-[#8b949e] leading-relaxed">
                      El costo depende del alcance, integraciones y soporte requeridos para conectar este bot a tus sistemas.
                    </p>

                    <button
                      type="button"
                      onClick={() => void handleCopySummary()}
                      className="w-full inline-flex items-center justify-center gap-2 px-3.5 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer"
                    >
                      {copiedSummary ? (
                        <>
                          <Check className="w-3.5 h-3.5 text-white" />
                          <span>Resumen copiado al portapapeles</span>
                        </>
                      ) : (
                        <>
                          <Copy className="w-3.5 h-3.5" />
                          <span>Copiar resumen de cotización</span>
                        </>
                      )}
                    </button>
                  </div>
                </div>
              ) : (
                <div className="p-8 text-center space-y-2 text-xs text-[#8b949e]">
                  <Bot className="w-8 h-8 mx-auto text-[#6e7681]" />
                  <p>
                    Selecciona un bot del catálogo para configurar sus herramientas y ver su cotización estimada.
                  </p>
                </div>
              )}
            </div>
          </div>
        </div>
      </div>

      {/* Card Settings Modal (⚙️ Ajustes) */}
      {settingsProject && (
        <div className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4">
          <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-md overflow-hidden shadow-2xl">
            <div className="px-5 py-4 border-b border-[#30363d] flex items-center justify-between gap-3">
              <div className="flex items-center gap-2 min-w-0">
                <Settings className="w-4 h-4 text-[#58a6ff] shrink-0" />
                <h3 className="font-display text-sm font-semibold text-white truncate">
                  Ajustes · {settingsProject.emoji} {settingsProject.name}
                </h3>
              </div>
              <button
                type="button"
                onClick={() => setSettingsProject(null)}
                aria-label="Cerrar ajustes"
                className="p-1 text-[#8b949e] hover:text-white cursor-pointer"
              >
                <X className="w-4 h-4" />
              </button>
            </div>

            <div className="p-5 space-y-4 text-xs">
              <div className="p-3 rounded-lg bg-[#0d1117] border border-[#30363d] space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="text-[#8b949e]">Categoría</span>
                  <span className="font-mono text-[#a5d6ff]">
                    {settingsProject.category}
                  </span>
                </div>
                <div className="flex items-center justify-between">
                  <span className="text-[#8b949e]">Estado</span>
                  <span className="font-semibold text-[#3fb950]">
                    {settingsProject.statusLabel}
                  </span>
                </div>
                <div className="pt-1">
                  <span className="text-[#8b949e] block mb-1">URL Real</span>
                  <p className="font-mono text-[#58a6ff] break-all">
                    {settingsProject.url}
                  </p>
                </div>
                {settingsProject.secondaryUrl && (
                  <div className="pt-1">
                    <span className="text-[#8b949e] block mb-1">
                      {settingsProject.secondaryLabel || 'Enlace secundario'}
                    </span>
                    <a
                      href={safeExternalUrl(settingsProject.secondaryUrl) || '#'}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="font-mono text-[#a5d6ff] hover:underline break-all inline-flex items-center gap-1"
                    >
                      <span>{settingsProject.secondaryLabel || settingsProject.secondaryUrl}</span>
                      <ExternalLink className="w-3 h-3 shrink-0" />
                    </a>
                  </div>
                )}
                {settingsProject.repo && (
                  <div className="pt-1">
                    <span className="text-[#8b949e] block mb-1">
                      Repositorio de referencia
                    </span>
                    <p className="font-mono text-[#f0f6fc]">
                      {settingsProject.repo}
                    </p>
                  </div>
                )}
              </div>

              <div>
                <label className="block text-[#8b949e] mb-1.5">
                  Nota local de gestión (solo navegador)
                </label>
                <textarea
                  rows={3}
                  value={localCardNotes[settingsProject.id] ?? ''}
                  onChange={(e) =>
                    handleSaveCardNote(settingsProject.id, e.target.value)
                  }
                  placeholder="Agrega observaciones operativas sobre este proyecto..."
                  className="w-full px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                />
                {noteSavedFeedback && (
                  <p className="text-[11px] text-[#3fb950] mt-1">
                    Nota guardada localmente.
                  </p>
                )}
              </div>

              <div className="flex flex-wrap items-center justify-end gap-2 pt-2 border-t border-[#30363d]">
                <button
                  type="button"
                  onClick={() => void handleCopyProjectLink(settingsProject)}
                  className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
                >
                  <Copy className="w-3.5 h-3.5" />
                  <span>Copiar enlace</span>
                </button>
                {safeExternalUrl(settingsProject.url) && (
                  <a
                    href={safeExternalUrl(settingsProject.url)!}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-1.5 px-3 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043]"
                  >
                    <span>Abrir proyecto</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                )}
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
}
