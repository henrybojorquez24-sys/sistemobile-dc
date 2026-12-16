import { useState, useEffect, type FormEvent } from 'react';
import {
  BarChart3,
  Check,
  ExternalLink,
  Laptop,
  Plus,
  Trash2,
} from 'lucide-react';

export interface VirtualComputer {
  id: string;
  name: string;
  socialNetwork: 'Telegram' | 'WhatsApp' | 'Facebook' | 'Instagram';
  email: string;
  accessUrl: string;
  createdAt: string;
  status: 'Demo / por conectar';
}

const STORAGE_KEY = 'sistemobile_virtual_computers_v1';

const INITIAL_COMPUTER: VirtualComputer = {
  id: 'comp-1',
  name: 'Computadora 1',
  socialNetwork: 'Telegram',
  email: 'computadora1@SIMusa.ai',
  accessUrl: 'https://aistudio.google.com/apps/7647fb88-0c14-4b71-8345-7e48c5977e17?showPreview=true',
  createdAt: new Date().toISOString(),
  status: 'Demo / por conectar',
};

function formatSimEmail(input: string): string {
  const trimmed = input.trim().toLowerCase();
  if (!trimmed) return 'bot@SIMusa.ai';
  if (trimmed.includes('@')) {
    const parts = trimmed.split('@');
    const local = parts[0] || 'bot';
    return `${local}@SIMusa.ai`;
  }
  return `${trimmed}@SIMusa.ai`;
}

export function AccessComputersPanel() {
  const [computers, setComputers] = useState<VirtualComputer[]>(() => {
    try {
      const raw = localStorage.getItem(STORAGE_KEY);
      if (raw) {
        const parsed = JSON.parse(raw);
        if (Array.isArray(parsed) && parsed.length > 0) {
          return parsed as VirtualComputer[];
        }
      }
    } catch {
      // fallback
    }
    return [INITIAL_COMPUTER];
  });

  const [newName, setNewName] = useState('');
  const [newNetwork, setNewNetwork] = useState<VirtualComputer['socialNetwork']>('WhatsApp');
  const [newEmail, setNewEmail] = useState('');
  const [errorMsg, setErrorMsg] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(computers));
    } catch {
      // Ignore
    }
  }, [computers]);

  const handleAddComputer = (e: FormEvent) => {
    e.preventDefault();
    setErrorMsg(null);
    setSuccessMsg(null);

    const nameTrim = newName.trim() || `Computadora ${computers.length + 1}`;
    const formattedEmail = formatSimEmail(newEmail || nameTrim);

    const newComp: VirtualComputer = {
      id: `comp-${Date.now()}`,
      name: nameTrim,
      socialNetwork: newNetwork,
      email: formattedEmail,
      accessUrl: 'https://aistudio.google.com/apps/7647fb88-0c14-4b71-8345-7e48c5977e17?showPreview=true',
      createdAt: new Date().toISOString(),
      status: 'Demo / por conectar',
    };

    setComputers((prev) => [newComp, ...prev]);
    setNewName('');
    setNewEmail('');
    setSuccessMsg(`Computadora "${nameTrim}" creada con éxito (Demo / por conectar).`);
    setTimeout(() => setSuccessMsg(null), 3000);
  };

  const handleDeleteComputer = (id: string) => {
    setComputers((prev) => prev.filter((c) => c.id !== id));
  };

  const handleUpdateName = (id: string, name: string) => {
    setComputers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, name } : c)),
    );
  };

  const handleUpdateNetwork = (id: string, socialNetwork: VirtualComputer['socialNetwork']) => {
    setComputers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, socialNetwork } : c)),
    );
  };

  const handleUpdateEmail = (id: string, emailInput: string) => {
    const formatted = formatSimEmail(emailInput);
    setComputers((prev) =>
      prev.map((c) => (c.id === id ? { ...c, email: formatted } : c)),
    );
  };

  // Daily statistics based on local creation dates
  const statsByDate = computers.reduce((acc: Record<string, number>, comp) => {
    const dateStr = comp.createdAt.slice(0, 10);
    acc[dateStr] = (acc[dateStr] || 0) + 1;
    return acc;
  }, {});

  const statEntries = Object.entries(statsByDate).sort((a, b) => b[0].localeCompare(a[0]));

  return (
    <div className="space-y-8 pb-12">
      {/* Header Banner */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 flex flex-col lg:flex-row lg:items-center justify-between gap-6">
        <div className="max-w-2xl space-y-2">
          <div className="inline-flex items-center gap-2 px-3 py-1 rounded-full bg-[#1f6feb]/15 border border-[#58a6ff]/40 text-xs font-mono text-[#58a6ff]">
            <Laptop className="w-3.5 h-3.5" />
            <span>Infraestructura Virtual · Demo / por conectar</span>
          </div>
          <h1 className="font-display text-2xl font-bold text-white">
            💻 Computadoras de acceso
          </h1>
          <p className="text-sm text-[#8b949e] leading-relaxed">
            Gestiona las computadoras virtuales asignadas para la operación de tus bots en redes sociales (Telegram, WhatsApp, Facebook e Instagram) con dominios seguros @SIMusa.ai.
          </p>
        </div>

        <div className="bg-[#0d1117] border border-[#30363d] rounded-xl p-4 shrink-0 lg:w-72 space-y-1">
          <p className="text-xs font-semibold text-white flex items-center gap-1.5">
            <BarChart3 className="w-3.5 h-3.5 text-[#3fb950]" />
            <span>Estado del Sistema (Nube)</span>
          </p>
          <p className="text-xs text-[#8b949e]">
            Total activas: <span className="font-mono text-white font-bold">{computers.length}</span>
          </p>
          <span className="inline-block text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40 mt-1">
            Demo / por conectar
          </span>
        </div>
      </div>

      {errorMsg && (
        <div className="p-4 bg-[#f85149]/10 border border-[#f85149]/40 rounded-xl text-sm text-[#ff7b72]">
          {errorMsg}
        </div>
      )}

      {successMsg && (
        <div className="p-4 bg-[#238636]/15 border border-[#2ea043]/40 rounded-xl text-sm text-[#3fb950] flex items-center gap-2">
          <Check className="w-4 h-4 shrink-0" />
          <span>{successMsg}</span>
        </div>
      )}

      {/* Add Computer Form */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
          <h2 className="font-display text-base font-semibold text-white flex items-center gap-2">
            <Plus className="w-4 h-4 text-[#58a6ff]" />
            <span>Registrar nueva computadora virtual</span>
          </h2>
          <span className="text-xs font-mono text-[#8b949e]">Dominio @SIMusa.ai</span>
        </div>

        <form onSubmit={handleAddComputer} className="grid grid-cols-1 md:grid-cols-4 gap-4 items-end">
          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Nombre de la computadora
            </label>
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Ej. Computadora Soporte 2"
              className="w-full px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Red social asignada
            </label>
            <select
              value={newNetwork}
              onChange={(e) => setNewNetwork(e.target.value as VirtualComputer['socialNetwork'])}
              className="w-full px-3 py-2 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            >
              <option value="Telegram">Telegram</option>
              <option value="WhatsApp">WhatsApp</option>
              <option value="Facebook">Facebook</option>
              <option value="Instagram">Instagram</option>
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Correo (@SIMusa.ai)
            </label>
            <input
              type="text"
              value={newEmail}
              onChange={(e) => setNewEmail(e.target.value)}
              placeholder="Ej. bot-soporte"
              className="w-full px-3 py-2 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <button
            type="submit"
            className="inline-flex items-center justify-center gap-2 px-4 py-2 text-xs font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] cursor-pointer whitespace-nowrap"
          >
            <Plus className="w-3.5 h-3.5" />
            <span>Agregar otra computadora</span>
          </button>
        </form>
      </div>

      {/* Computers List / Cards */}
      <div className="space-y-4">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-bold text-white">
            Computadoras Virtuales Registradas ({computers.length})
          </h2>
          <span className="text-xs font-mono text-[#8b949e]">
            Almacenamiento local (Demo / por conectar)
          </span>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">
          {computers.map((comp) => (
            <div
              key={comp.id}
              className="bg-[#161b22] border border-[#30363d] rounded-xl p-5 space-y-4 flex flex-col justify-between"
            >
              <div className="space-y-3">
                <div className="flex items-start justify-between gap-2">
                  <div className="flex items-center gap-2.5">
                    <div className="w-9 h-9 rounded-lg bg-[#0d1117] border border-[#30363d] flex items-center justify-center shrink-0">
                      <Laptop className="w-4 h-4 text-[#58a6ff]" />
                    </div>
                    <div>
                      <input
                        type="text"
                        value={comp.name}
                        onChange={(e) => handleUpdateName(comp.id, e.target.value)}
                        className="font-display text-sm font-bold text-white bg-transparent border-b border-transparent hover:border-[#30363d] focus:border-[#58a6ff] focus:outline-none px-1 py-0.5 w-full"
                      />
                      <span className="text-[10px] font-mono text-[#8b949e] px-1">
                        ID: {comp.id}
                      </span>
                    </div>
                  </div>

                  <span className="text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40 shrink-0">
                    {comp.status}
                  </span>
                </div>

                <div className="space-y-2 pt-1 text-xs">
                  <div>
                    <label className="block text-[11px] text-[#8b949e] mb-1">
                      Red social asignada:
                    </label>
                    <select
                      value={comp.socialNetwork}
                      onChange={(e) =>
                        handleUpdateNetwork(
                          comp.id,
                          e.target.value as VirtualComputer['socialNetwork'],
                        )
                      }
                      className="w-full px-2.5 py-1.5 text-xs bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                    >
                      <option value="Telegram">Telegram</option>
                      <option value="WhatsApp">WhatsApp</option>
                      <option value="Facebook">Facebook</option>
                      <option value="Instagram">Instagram</option>
                    </select>
                  </div>

                  <div>
                    <label className="block text-[11px] text-[#8b949e] mb-1">
                      Correo virtual (@SIMusa.ai):
                    </label>
                    <input
                      type="text"
                      value={comp.email}
                      onChange={(e) => handleUpdateEmail(comp.id, e.target.value)}
                      onBlur={(e) => handleUpdateEmail(comp.id, e.target.value)}
                      className="w-full px-2.5 py-1.5 text-xs font-mono bg-[#0d1117] border border-[#30363d] text-[#f0f6fc] rounded-lg focus:outline-none focus:border-[#58a6ff]"
                    />
                  </div>
                </div>
              </div>

              <div className="pt-3 border-t border-[#30363d] flex items-center justify-between gap-2">
                <a
                  href={comp.accessUrl}
                  target="_blank"
                  rel="noopener noreferrer"
                  className="inline-flex items-center gap-1.5 text-xs font-medium text-[#58a6ff] hover:underline truncate"
                >
                  <span className="truncate">Abrir acceso virtual</span>
                  <ExternalLink className="w-3.5 h-3.5 shrink-0" />
                </a>

                {computers.length > 1 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteComputer(comp.id)}
                    aria-label="Eliminar computadora"
                    className="p-1.5 text-[#8b949e] hover:text-[#ff7b72] rounded-md hover:bg-[#f85149]/10 cursor-pointer shrink-0"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ))}
        </div>
      </div>

      {/* Daily Statistics Section */}
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl p-6 space-y-4">
        <div className="flex items-center justify-between border-b border-[#30363d] pb-3">
          <div className="flex items-center gap-2">
            <BarChart3 className="w-4 h-4 text-[#58a6ff]" />
            <h2 className="font-display text-base font-semibold text-white">
              Estadísticas diarias (Sistemobile Data Cloud)
            </h2>
          </div>
          <span className="text-xs font-mono text-[#d29922]">Demo / por conectar</span>
        </div>

        <p className="text-xs text-[#8b949e] leading-relaxed">
          Registro diario local de creación de computadoras para optimizar el almacenamiento en la nube sin saturar la plataforma.
        </p>

        {statEntries.length === 0 ? (
          <div className="p-6 text-center text-xs text-[#8b949e] bg-[#0d1117] border border-[#30363d] rounded-lg">
            No hay registros estadísticos disponibles.
          </div>
        ) : (
          <div className="overflow-x-auto border border-[#30363d] rounded-lg bg-[#0d1117]">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-[#30363d] bg-[#161b22] text-xs font-medium text-[#8b949e]">
                  <th className="py-2.5 px-4">Fecha (Día)</th>
                  <th className="py-2.5 px-4">Computadoras Creadas</th>
                  <th className="py-2.5 px-4 text-right">Estado Nube</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-[#30363d] text-xs">
                {statEntries.map(([dateStr, count]) => (
                  <tr key={dateStr} className="hover:bg-[#21262d]/60">
                    <td className="py-2.5 px-4 font-mono text-white">{dateStr}</td>
                    <td className="py-2.5 px-4 font-mono text-[#58a6ff] tabular-nums">
                      {count} computadoras
                    </td>
                    <td className="py-2.5 px-4 text-right">
                      <span className="text-[10px] font-semibold text-[#d29922] px-2 py-0.5 rounded bg-[#d29922]/15 border border-[#d29922]/40">
                        Demo / por conectar
                      </span>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>
    </div>
  );
}
