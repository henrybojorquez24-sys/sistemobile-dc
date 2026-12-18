import {
  ArrowRight,
  CheckCircle2,
  Cloud,
  Database,
  ExternalLink,
  FileSpreadsheet,
  FlaskConical,
  FolderGit2,
  Layers,
  ShieldCheck,
  Sparkles,
  UserCircle2,
} from 'lucide-react';

interface LandingViewProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

const SXCANER_COMPANY_MODULES: Array<{ name: string; isDemo?: boolean }> = [
  { name: 'Sistemobile' },
  { name: 'MSN correo digital SXcaner' },
  { name: 'WWsmobile' },
  { name: 'Mobile Store pendiente', isDemo: true },
  { name: 'Aeropuerto de bots' },
  { name: 'GAMETA' },
  { name: 'sxim AI' },
];

export function LandingView({
  onSignIn,
  isSigningIn,
  authError,
}: LandingViewProps) {
  return (
    <div className="min-h-screen bg-[#0d1117] text-[#f0f6fc] flex flex-col">
      {/* Top Bar Contract: 3 zones separated by gap-8 */}
      <header className="w-full bg-[#010409] border-b border-[#30363d]">
        <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between gap-8">
          <a
            href="#top"
            className="font-display text-xl sm:text-2xl font-extrabold tracking-tight text-white whitespace-nowrap shrink-0"
          >
            sistemobile DC 🔥
          </a>

          <nav className="hidden md:flex items-center gap-6 text-sm font-medium text-[#8b949e]">
            <a
              href="#puertas-nube"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Puertas en la Nube
            </a>
            <a
              href="#arquitectura"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Arquitectura
            </a>
            <a
              href="#colecciones"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Colecciones
            </a>
            <a
              href="#integracion"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Integración
            </a>
            <a
              href="#seguridad"
              className="hover:text-white transition-colors whitespace-nowrap shrink-0"
            >
              Seguridad
            </a>
          </nav>

          <div className="flex items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={onSignIn}
              disabled={isSigningIn}
              title="Entrar al perfil registrado (msn@msn.com / scaner18@msndigital.com)"
              aria-label="Entrar al perfil de cuenta"
              className="inline-flex items-center gap-2.5 pl-1.5 pr-3.5 py-1.5 text-sm font-medium text-white bg-[#161b22] border border-[#30363d] rounded-full hover:border-[#58a6ff] hover:bg-[#21262d] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f81f7] transition-colors disabled:opacity-60 whitespace-nowrap shrink-0 cursor-pointer"
            >
              <span className="w-7 h-7 rounded-full bg-[#21262d] border border-[#30363d] grid place-items-center text-[#f0f6fc]">
                <UserCircle2 className="w-4 h-4" />
              </span>
              <span>{isSigningIn ? 'Conectando...' : 'Entrar al perfil'}</span>
            </button>
          </div>
        </div>
      </header>

      <main id="top" className="flex-1">
        {/* Hero */}
        <section className="max-w-7xl mx-auto px-6 pt-14 pb-12 lg:pt-20 lg:pb-16">
          <div className="grid grid-cols-1 lg:grid-cols-12 gap-12 items-stretch">
            <div className="lg:col-span-7 flex flex-col justify-center">
              <div className="font-display text-4xl sm:text-6xl font-extrabold tracking-tight text-white leading-none mb-4">
                sistemobile DC 🔥
              </div>
              <p className="text-sm font-medium text-[#58a6ff] mb-3">
                Nube de Datos Relacional · Cloud SQL PostgreSQL
              </p>
              <h1 className="font-display text-3xl sm:text-4xl font-bold tracking-tight text-[#f0f6fc] leading-[1.15] text-balance max-w-2xl">
                Centraliza, escanea y respalda tus datos de Sistemobile en la nube.
              </h1>
              <p className="mt-5 text-base text-[#8b949e] leading-relaxed max-w-xl">
                Organiza colecciones operativas, valida esquemas en PostgreSQL, importa lotes JSON o CSV provenientes de{' '}
                <span className="font-mono text-sm text-[#f0f6fc]">
                  sistemobile.ai.studio
                </span>{' '}
                y accede al instante desde tu perfil registrado de cuenta.
              </p>

              {authError && (
                <div
                  role="alert"
                  className="mt-6 p-3.5 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72] max-w-xl"
                >
                  {authError}
                </div>
              )}

              <div className="mt-8 flex flex-wrap items-center gap-4">
                <button
                  type="button"
                  onClick={onSignIn}
                  disabled={isSigningIn}
                  className="inline-flex items-center gap-2.5 px-6 py-3 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[#2f81f7] transition-colors disabled:opacity-60 cursor-pointer whitespace-nowrap"
                >
                  <span>
                    {isSigningIn
                      ? 'Verificando acceso...'
                      : 'Entrar con cuenta registrada'}
                  </span>
                  <ArrowRight className="w-4 h-4" />
                </button>
                <a
                  href="#puertas-nube"
                  className="px-5 py-3 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] transition-colors whitespace-nowrap"
                >
                  Ver puertas en la nube
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between bg-[#161b22] border border-[#30363d] rounded-xl p-6">
              <div>
                <div className="flex items-center justify-between gap-2 pb-4 border-b border-[#30363d]">
                  <span className="text-sm font-semibold text-white">
                    Estructura de la Nube de Datos
                  </span>
                  <span className="text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40 shrink-0">
                    Vista previa · DEMO
                  </span>
                </div>
                <div className="mt-5 space-y-4">
                  <div className="flex items-start gap-3">
                    <Database className="w-4 h-4 text-[#58a6ff] mt-1 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#f0f6fc]">
                        Tablas relacionales persistentes
                      </p>
                      <p className="text-xs text-[#8b949e] mt-0.5 leading-relaxed">
                        users, data_collections, data_records, data_sources, github_publications y bóveda.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <FileSpreadsheet className="w-4 h-4 text-[#58a6ff] mt-1 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#f0f6fc]">
                        Importación masiva JSON y CSV
                      </p>
                      <p className="text-xs text-[#8b949e] mt-0.5 leading-relaxed">
                        Carga directa desde archivos exportados o payloads pegados de Sistemobile.
                      </p>
                    </div>
                  </div>
                  <div className="flex items-start gap-3">
                    <Layers className="w-4 h-4 text-[#58a6ff] mt-1 shrink-0" />
                    <div>
                      <p className="text-sm font-medium text-[#f0f6fc]">
                        Módulos Solaris 1.618 & Estudio Sistemobile DC
                      </p>
                      <p className="text-xs text-[#8b949e] mt-0.5 leading-relaxed">
                        Visión GAMETA, Photo Studio Canvas y publicación directa en GitHub con respaldo en bóveda.
                      </p>
                    </div>
                  </div>
                </div>
              </div>

              <div className="mt-6 pt-4 border-t border-[#30363d] flex items-center justify-between text-xs text-[#8b949e]">
                <span>Origen principal configurado</span>
                <span className="font-mono text-[#f0f6fc] truncate max-w-[220px]">
                  https://sistemobile.ai.studio/
                </span>
              </div>
            </div>
          </div>
        </section>

        {/* Two Cloud Gates Section (Public Live View) */}
        <section
          id="puertas-nube"
          className="border-t border-[#30363d] bg-[#0b1017] py-14"
        >
          <div className="max-w-7xl mx-auto px-6 space-y-6">
            <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-3">
              <div>
                <p className="text-xs font-mono text-[#58a6ff] uppercase tracking-wider">
                  Accesos directos en Sistemobile DC
                </p>
                <h2 className="font-display text-2xl font-bold text-white mt-1">
                  Puertas claras dentro de la nube
                </h2>
              </div>
              <p className="text-xs text-[#8b949e] max-w-md">
                Enlaces externos publicados verificados y seguimiento informativo del ecosistema; cualquier módulo pendiente o estado interno no en vivo se indica como DEMO.
              </p>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 items-stretch">
              {/* Puerta 1: SCL Laboratorio AI */}
              <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                      <FlaskConical className="w-3.5 h-3.5" />
                      <span>Nube de Sistemobile DC</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                      Publicado / Real
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white">
                    SCL Laboratorio AI
                  </h3>

                  <p className="text-sm text-[#8b949e] leading-relaxed">
                    Laboratorio de inteligencia artificial científica y agentes integrado en la nube de Sistemobile DC.
                  </p>
                </div>

                <div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center gap-3">
                  <a
                    href="https://scl-laboratorio-ai-882973753409.us-west1.run.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] transition-colors"
                  >
                    <span>Abrir SCL Laboratorio AI</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>

                  <a
                    href="https://aistudio.google.com/u/2/apps/54422994-b7f5-48ea-a87d-2c528435cf90?showPreview=true&showAssistant=true"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:border-[#58a6ff] hover:bg-[#30363d] transition-colors"
                  >
                    <span>Abrir SCL en el editor</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                </div>
              </article>

              {/* Puerta 2: Sxcaner.company — seguimiento en la nube */}
              <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                      <Cloud className="w-3.5 h-3.5" />
                      <span>Ecosistema SXcaner</span>
                    </span>
                    <div className="flex items-center gap-1.5">
                      <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                        Publicado
                      </span>
                      <span className="text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40">
                        Seguimiento · DEMO
                      </span>
                    </div>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white">
                    Sxcaner.company — seguimiento en la nube
                  </h3>

                  <p className="text-sm text-[#8b949e] leading-relaxed">
                    Puerta consolidada en la nube con acceso directo a Sxcaner.company y listado de componentes contenidos:
                  </p>

                  <ul className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1">
                    {SXCANER_COMPANY_MODULES.map((mod) => (
                      <li
                        key={mod.name}
                        className="flex items-center justify-between gap-2 px-3 py-1.5 rounded-lg bg-[#0d1117] border border-[#30363d] text-xs text-[#f0f6fc]"
                      >
                        <span className="inline-flex items-center gap-1.5 min-w-0">
                          <CheckCircle2
                            className={`w-3.5 h-3.5 shrink-0 ${
                              mod.isDemo ? 'text-[#d29922]' : 'text-[#3fb950]'
                            }`}
                          />
                          <span className="truncate">{mod.name}</span>
                        </span>
                        {mod.isDemo && (
                          <span className="text-[10px] font-mono font-semibold text-[#d29922] px-1.5 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40 shrink-0">
                            DEMO
                          </span>
                        )}
                      </li>
                    ))}
                  </ul>
                </div>

                <div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="https://sxcaner-company.ai.studio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] transition-colors"
                  >
                    <span>Abrir Sxcaner.company</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <span className="text-[11px] font-mono text-[#8b949e]">
                    sxcaner-company.ai.studio
                  </span>
                </div>
              </article>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-6 items-stretch">
              {/* Puerta 3: GAMETA */}
              <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                      <Database className="w-3.5 h-3.5" />
                      <span>Nube conectada</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                      Publicado
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white">
                    GAMETA
                  </h3>

                  <p className="text-sm text-[#8b949e] leading-relaxed">
                    Nube de datos conectada del ecosistema, con identidad, agentes, memoria y sincronización.
                  </p>
                </div>

                <div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="https://gameta.ai.studio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] transition-colors"
                  >
                    <span>Abrir GAMETA</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <span className="text-[11px] font-mono text-[#8b949e]">
                    gameta.ai.studio
                  </span>
                </div>
              </article>

              {/* Puerta 4: GitHublack-sx */}
              <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                      <FolderGit2 className="w-3.5 h-3.5" />
                      <span>Bóveda GitHub</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                      Publicado
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white">
                    GitHublack-sx
                  </h3>

                  <p className="text-sm text-[#8b949e] leading-relaxed">
                    Bóveda visual de GitHub para conectar repositorios, explorar archivos y operar el ecosistema.
                  </p>
                </div>

                <div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="https://githublack-sx-269350978225.us-east1.run.app"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] transition-colors"
                  >
                    <span>Abrir GitHublack-sx</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <span className="text-[11px] font-mono text-[#8b949e] truncate max-w-[180px]">
                    githublack-sx · run.app
                  </span>
                </div>
              </article>

              {/* Puerta 6: GAMETA Browser */} <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors"><div className="space-y-3"><div className="flex flex-wrap items-center justify-between gap-2"><span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/30"><Sparkles className="w-3.5 h-3.5" /><span>Navegador GAMETA</span></span><span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">Publicado</span></div><h3 className="font-display text-xl font-bold text-white">GAMETA Browser</h3><p className="text-sm text-[#8b949e] leading-relaxed">GAMETA Browser del ecosistema.</p></div><div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center justify-between gap-3"><a href="https://gameta-browser.ai.studio" target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] hover:bg-[#2ea043] border border-[#2ea043]/60 rounded-lg transition-colors"><span>Abrir GAMETA Browser</span><ExternalLink className="w-3.5 h-3.5" /></a><span className="text-[11px] font-mono text-[#8b949e] truncate max-w-[180px]">gameta-browser.ai.studio</span></div></article> {/* Puerta 5: Studio Minomus */}
              <article className="bg-[#161b22] border border-[#30363d] hover:border-[#58a6ff]/70 rounded-xl p-6 flex flex-col justify-between gap-5 transition-colors">
                <div className="space-y-3">
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span className="inline-flex items-center gap-1.5 text-xs font-mono text-[#58a6ff] px-2.5 py-1 rounded bg-[#1f6feb]/15 border border-[#58a6ff]/40">
                      <Sparkles className="w-3.5 h-3.5" />
                      <span>Estudio creativo</span>
                    </span>
                    <span className="text-[11px] font-semibold text-[#3fb950] px-2.5 py-0.5 rounded bg-[#238636]/20 border border-[#2ea043]/40">
                      Publicado
                    </span>
                  </div>

                  <h3 className="font-display text-xl font-bold text-white">
                    Studio Minomus
                  </h3>

                  <p className="text-sm text-[#8b949e] leading-relaxed">
                    Estudio creativo GAMETA Minomus para crear, explorar y publicar con agentes.
                  </p>
                </div>

                <div className="pt-4 border-t border-[#30363d] flex flex-wrap items-center justify-between gap-3">
                  <a
                    href="https://studio-minomus.ai.studio"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="inline-flex items-center gap-2 px-4 py-2.5 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] transition-colors"
                  >
                    <span>Abrir Studio Minomus</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </a>
                  <span className="text-[11px] font-mono text-[#8b949e]">
                    studio-minomus.ai.studio
                  </span>
                </div>
              </article>
            </div>
          </div>
        </section>

        {/* Capabilities Grid */}
        <section
          id="arquitectura"
          className="border-t border-[#30363d] bg-[#010409] py-16"
        >
          <div className="max-w-7xl mx-auto px-6">
            <div className="max-w-2xl mb-10">
              <h2 className="font-display text-2xl font-bold text-white">
                Diseñado para operación continua y trazabilidad completa
              </h2>
              <p className="mt-2 text-sm text-[#8b949e]">
                Cada espacio de trabajo aísla tus colecciones, publicaciones y respaldos por cuenta autenticada.
              </p>
            </div>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
              <div
                id="colecciones"
                className="p-6 rounded-xl border border-[#30363d] bg-[#161b22]"
              >
                <Layers className="w-5 h-5 text-[#58a6ff] mb-3" />
                <h3 className="text-base font-semibold text-white">
                  01. Colecciones y Esquemas
                </h3>
                <p className="mt-2 text-sm text-[#8b949e] leading-relaxed">
                  Agrupa dispositivos, telemetría, hardware PCB y análisis de visión con definiciones de columnas tipadas.
                </p>
              </div>

              <div
                id="integracion"
                className="p-6 rounded-xl border border-[#30363d] bg-[#161b22]"
              >
                <FileSpreadsheet className="w-5 h-5 text-[#58a6ff] mb-3" />
                <h3 className="text-base font-semibold text-white">
                  02. GitHub y Bóveda Segura
                </h3>
                <p className="mt-2 text-sm text-[#8b949e] leading-relaxed">
                  Crea carpetas automáticas en GitHub y guarda automáticamente la copia de seguridad en la bóveda protegida.
                </p>
              </div>

              <div
                id="seguridad"
                className="p-6 rounded-xl border border-[#30363d] bg-[#161b22]"
              >
                <ShieldCheck className="w-5 h-5 text-[#58a6ff] mb-3" />
                <h3 className="text-base font-semibold text-white">
                  03. Perfil de Cuenta Verificado
                </h3>
                <p className="mt-2 text-sm text-[#8b949e] leading-relaxed">
                  Accede con tu cuenta registrada (<span className="font-mono text-[#f0f6fc]">msn@msn.com</span> / <span className="font-mono text-[#f0f6fc]">scaner18@msndigital.com</span>) y administra tu foto circular y credenciales desde el perfil.
                </p>
              </div>
            </div>
          </div>
        </section>
      </main>

      <footer className="border-t border-[#30363d] bg-[#010409]">
        <div className="max-w-7xl mx-auto px-6 py-5 flex flex-col sm:flex-row items-center justify-between gap-4 text-xs text-[#8b949e]">
          <span className="font-semibold text-white">
            sistemobile DC 🔥 · Nube de datos en PostgreSQL
          </span>
          <span>Autenticación SXcaner · cuenta registrada · Datos persistentes por usuario</span>
        </div>
      </footer>
    </div>
  );
}
