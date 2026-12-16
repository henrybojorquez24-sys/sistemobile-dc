import { ArrowRight, Database, FileSpreadsheet, Layers, ShieldCheck, UserCircle2 } from 'lucide-react';

interface LandingViewProps {
  onSignIn: () => void;
  isSigningIn: boolean;
  authError: string | null;
}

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
        <section className="max-w-7xl mx-auto px-6 pt-16 pb-14 lg:pt-24 lg:pb-20">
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
                  href="#arquitectura"
                  className="px-5 py-3 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] transition-colors whitespace-nowrap"
                >
                  Explorar capacidades
                </a>
              </div>
            </div>

            <div className="lg:col-span-5 flex flex-col justify-between bg-[#161b22] border border-[#30363d] rounded-xl p-6">
              <div>
                <div className="flex items-center justify-between pb-4 border-b border-[#30363d]">
                  <span className="text-sm font-semibold text-white">
                    Estructura de la Nube de Datos
                  </span>
                  <span className="text-xs font-mono text-[#8b949e]">
                    PostgreSQL · Drizzle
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
                        Módulos Solaris 1.618 & AI Studio
                      </p>
                      <p className="text-xs text-[#8b949e] mt-0.5 leading-relaxed">
                        Visión Gemini, Photo Studio Canvas y publicación directa en GitHub con respaldo en bóveda.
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
          <span>Autenticación con Google · Datos persistentes por usuario</span>
        </div>
      </footer>
    </div>
  );
}
