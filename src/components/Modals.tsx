import { useState, type FormEvent } from 'react';
import { Plus, Trash2, Upload, X } from 'lucide-react';
import type {
  DataCollection,
  DataRecord,
  DataSource,
  SchemaFieldDef,
} from '../types/cloud.ts';
import { parseCsvText } from '../utils/csv.ts';

interface CollectionModalProps {
  initial?: DataCollection | null;
  onClose: () => void;
  onSave: (data: {
    name: string;
    category: string;
    description: string;
    sourceOrigin: string;
    schemaFields: SchemaFieldDef[];
  }) => Promise<void>;
}

export function CollectionModal({
  initial,
  onClose,
  onSave,
}: CollectionModalProps) {
  const [name, setName] = useState(initial?.name ?? '');
  const [category, setCategory] = useState(initial?.category ?? 'Dispositivos');
  const [description, setDescription] = useState(initial?.description ?? '');
  const [sourceOrigin, setSourceOrigin] = useState(
    initial?.sourceOrigin ?? 'https://sistemobile.ai.studio/',
  );
  const [fields, setFields] = useState<SchemaFieldDef[]>(
    initial?.schemaFields?.length
      ? initial.schemaFields
      : [
          { name: 'identificador', type: 'text', required: true },
          { name: 'valor', type: 'text', required: false },
        ],
  );
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre de la colección es obligatorio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        category,
        description: description.trim(),
        sourceOrigin: sourceOrigin.trim() || 'https://sistemobile.ai.studio/',
        schemaFields: fields.filter((f) => f.name.trim().length > 0),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#30363d]">
          <h2 className="font-display text-lg font-semibold text-white">
            {initial ? 'Editar colección' : 'Nueva colección en la nube'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-[#8b949e] hover:text-white rounded-lg hover:bg-[#21262d] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Nombre de la colección
              </label>
              <input
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Ej. Terminales Activas"
                required
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Categoría
              </label>
              <select
                value={category}
                onChange={(e) => setCategory(e.target.value)}
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
              >
                <option value="Dispositivos">Dispositivos</option>
                <option value="Telemetría">Telemetría</option>
                <option value="Rutas">Rutas</option>
                <option value="Catálogo">Catálogo</option>
                <option value="Analítica">Analítica</option>
                <option value="General">General</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              URL de origen
            </label>
            <input
              type="url"
              value={sourceOrigin}
              onChange={(e) => setSourceOrigin(e.target.value)}
              placeholder="https://sistemobile.ai.studio/"
              className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Descripción
            </label>
            <textarea
              rows={2}
              value={description}
              onChange={(e) => setDescription(e.target.value)}
              placeholder="Describe qué entidad o flujo de datos almacena esta colección."
              className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div>
            <div className="flex items-center justify-between mb-2">
              <span className="text-xs font-medium text-[#8b949e]">
                Campos del esquema
              </span>
              <button
                type="button"
                onClick={() =>
                  setFields([
                    ...fields,
                    { name: '', type: 'text', required: false },
                  ])
                }
                className="inline-flex items-center gap-1 text-xs font-medium text-[#58a6ff] hover:underline cursor-pointer"
              >
                <Plus className="w-3.5 h-3.5" />
                Agregar campo
              </button>
            </div>

            <div className="space-y-2">
              {fields.map((field, idx) => (
                <div key={idx} className="flex items-center gap-2">
                  <input
                    type="text"
                    value={field.name}
                    onChange={(e) => {
                      const next = [...fields];
                      next[idx] = { ...next[idx], name: e.target.value };
                      setFields(next);
                    }}
                    placeholder="nombre_campo"
                    className="flex-1 px-2.5 py-1.5 text-xs font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
                  />
                  <select
                    value={field.type}
                    onChange={(e) => {
                      const next = [...fields];
                      next[idx] = {
                        ...next[idx],
                        type: e.target.value as SchemaFieldDef['type'],
                      };
                      setFields(next);
                    }}
                    className="px-2.5 py-1.5 text-xs text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
                  >
                    <option value="text">Texto</option>
                    <option value="number">Número</option>
                    <option value="boolean">Booleano</option>
                    <option value="date">Fecha</option>
                    <option value="json">JSON</option>
                  </select>
                  <label className="flex items-center gap-1 text-xs text-[#8b949e] whitespace-nowrap">
                    <input
                      type="checkbox"
                      checked={Boolean(field.required)}
                      onChange={(e) => {
                        const next = [...fields];
                        next[idx] = {
                          ...next[idx],
                          required: e.target.checked,
                        };
                        setFields(next);
                      }}
                    />
                    Req.
                  </label>
                  <button
                    type="button"
                    onClick={() =>
                      setFields(fields.filter((_, itemIdx) => itemIdx !== idx))
                    }
                    aria-label="Eliminar campo"
                    className="p-1.5 text-[#8b949e] hover:text-[#ff7b72] cursor-pointer"
                  >
                    <Trash2 className="w-3.5 h-3.5" />
                  </button>
                </div>
              ))}
            </div>
          </div>

          <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar colección'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface RecordModalProps {
  collections: DataCollection[];
  initial?: DataRecord | null;
  defaultCollectionId?: number;
  onClose: () => void;
  onSave: (data: {
    collectionId: number;
    recordKey: string;
    status: 'active' | 'archived' | 'pending' | 'error';
    payload: Record<string, unknown>;
    tags: string[];
    sourceUrl: string;
  }) => Promise<void>;
}

export function RecordModal({
  collections,
  initial,
  defaultCollectionId,
  onClose,
  onSave,
}: RecordModalProps) {
  const [collectionId, setCollectionId] = useState<number>(
    initial?.collectionId ?? defaultCollectionId ?? collections[0]?.id ?? 0,
  );
  const [recordKey, setRecordKey] = useState(initial?.recordKey ?? '');
  const [status, setStatus] = useState<DataRecord['status']>(
    initial?.status ?? 'active',
  );
  const [tagsText, setTagsText] = useState(
    initial?.tags?.join(', ') ?? 'sistemobile',
  );
  const [sourceUrl, setSourceUrl] = useState(
    initial?.sourceUrl ?? 'https://sistemobile.ai.studio/',
  );
  const [payloadText, setPayloadText] = useState(() => {
    if (initial?.payload) {
      return JSON.stringify(initial.payload, null, 2);
    }
    const col = collections.find((c) => c.id === collectionId);
    if (col && col.schemaFields.length > 0) {
      const sample: Record<string, unknown> = {};
      col.schemaFields.forEach((f) => {
        if (f.type === 'number') sample[f.name] = 0;
        else if (f.type === 'boolean') sample[f.name] = true;
        else sample[f.name] = '';
      });
      return JSON.stringify(sample, null, 2);
    }
    return '{\n  "descripcion": ""\n}';
  });
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!collectionId) {
      setError('Selecciona una colección.');
      return;
    }
    if (!recordKey.trim()) {
      setError('La clave del registro es obligatoria.');
      return;
    }
    let parsedPayload: Record<string, unknown>;
    try {
      const raw = JSON.parse(payloadText);
      if (!raw || typeof raw !== 'object' || Array.isArray(raw)) {
        setError('El contenido JSON debe ser un objeto clave-valor.');
        return;
      }
      parsedPayload = raw as Record<string, unknown>;
    } catch {
      setError('El JSON ingresado tiene un error de sintaxis.');
      return;
    }

    setSaving(true);
    setError(null);
    try {
      await onSave({
        collectionId,
        recordKey: recordKey.trim(),
        status,
        payload: parsedPayload,
        tags: tagsText
          .split(',')
          .map((t) => t.trim())
          .filter(Boolean),
        sourceUrl: sourceUrl.trim() || 'https://sistemobile.ai.studio/',
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al guardar registro.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#30363d]">
          <h2 className="font-display text-lg font-semibold text-white">
            {initial ? 'Editar registro' : 'Nuevo registro en la nube'}
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-[#8b949e] hover:text-white rounded-lg hover:bg-[#21262d] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Colección
              </label>
              <select
                value={collectionId}
                disabled={Boolean(initial)}
                onChange={(e) => setCollectionId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg disabled:opacity-60"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Estado
              </label>
              <select
                value={status}
                onChange={(e) =>
                  setStatus(e.target.value as DataRecord['status'])
                }
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              >
                <option value="active">Activo</option>
                <option value="pending">Pendiente</option>
                <option value="archived">Archivado</option>
                <option value="error">Con observación</option>
              </select>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Clave / Identificador
              </label>
              <input
                type="text"
                value={recordKey}
                onChange={(e) => setRecordKey(e.target.value)}
                placeholder="Ej. SM-DEV-001"
                required
                className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Etiquetas (separadas por coma)
              </label>
              <input
                type="text"
                value={tagsText}
                onChange={(e) => setTagsText(e.target.value)}
                placeholder="sistemobile, campo, produccion"
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              />
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              URL de origen
            </label>
            <input
              type="url"
              value={sourceUrl}
              onChange={(e) => setSourceUrl(e.target.value)}
              className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Datos estructurados (JSON)
            </label>
            <textarea
              rows={7}
              value={payloadText}
              onChange={(e) => setPayloadText(e.target.value)}
              className="w-full px-3 py-2 text-xs font-mono text-[#a5d6ff] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Guardar registro'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface BulkImportModalProps {
  collections: DataCollection[];
  defaultCollectionId?: number;
  onClose: () => void;
  onImport: (data: {
    collectionId: number;
    sourceUrl: string;
    records: Record<string, unknown>[];
  }) => Promise<void>;
}

export function BulkImportModal({
  collections,
  defaultCollectionId,
  onClose,
  onImport,
}: BulkImportModalProps) {
  const [collectionId, setCollectionId] = useState<number>(
    defaultCollectionId ?? collections[0]?.id ?? 0,
  );
  const [format, setFormat] = useState<'json' | 'csv'>('json');
  const [sourceUrl, setSourceUrl] = useState('https://sistemobile.ai.studio/');
  const [rawText, setRawText] = useState('');
  const [importing, setImporting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleFileChange = async (file: File | null) => {
    if (!file) return;
    const text = await file.text();
    setRawText(text);
    if (file.name.toLowerCase().endsWith('.csv')) {
      setFormat('csv');
    } else if (file.name.toLowerCase().endsWith('.json')) {
      setFormat('json');
    }
  };

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!collectionId) {
      setError('Selecciona una colección destino.');
      return;
    }
    if (!rawText.trim()) {
      setError('Pega o carga un archivo JSON o CSV antes de importar.');
      return;
    }

    let parsedRecords: Record<string, unknown>[] = [];
    if (format === 'json') {
      try {
        const parsed = JSON.parse(rawText);
        if (Array.isArray(parsed)) {
          parsedRecords = parsed.map((item) =>
            item && typeof item === 'object' && !Array.isArray(item)
              ? (item as Record<string, unknown>)
              : { valor: item },
          );
        } else if (parsed && typeof parsed === 'object') {
          parsedRecords = [parsed as Record<string, unknown>];
        } else {
          setError('El JSON debe ser un arreglo de objetos o un objeto.');
          return;
        }
      } catch {
        setError('El texto JSON no es válido.');
        return;
      }
    } else {
      parsedRecords = parseCsvText(rawText);
      if (parsedRecords.length === 0) {
        setError(
          'No se detectaron filas válidas en el CSV (se requiere encabezado y al menos 1 fila).',
        );
        return;
      }
    }

    if (parsedRecords.length > 200) {
      setError('Máximo 200 registros por lote.');
      return;
    }

    setImporting(true);
    setError(null);
    try {
      await onImport({
        collectionId,
        sourceUrl: sourceUrl.trim() || 'https://sistemobile.ai.studio/',
        records: parsedRecords,
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al importar lote.');
    } finally {
      setImporting(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-2xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#30363d]">
          <h2 className="font-display text-lg font-semibold text-white">
            Importar datos JSON o CSV a la nube
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-[#8b949e] hover:text-white rounded-lg hover:bg-[#21262d] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72]">
              {error}
            </div>
          )}

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Colección destino
              </label>
              <select
                value={collectionId}
                onChange={(e) => setCollectionId(Number(e.target.value))}
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              >
                {collections.map((c) => (
                  <option key={c.id} value={c.id}>
                    {c.name}
                  </option>
                ))}
              </select>
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Formato de entrada
              </label>
              <div className="flex items-center gap-1 p-1 bg-[#0d1117] border border-[#30363d] rounded-lg">
                <button
                  type="button"
                  onClick={() => setFormat('json')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    format === 'json'
                      ? 'bg-[#21262d] text-white'
                      : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  JSON
                </button>
                <button
                  type="button"
                  onClick={() => setFormat('csv')}
                  className={`flex-1 py-1.5 text-xs font-medium rounded-md transition-colors cursor-pointer ${
                    format === 'csv'
                      ? 'bg-[#21262d] text-white'
                      : 'text-[#8b949e] hover:text-white'
                  }`}
                >
                  CSV
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-end">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                URL de origen
              </label>
              <input
                type="url"
                value={sourceUrl}
                onChange={(e) => setSourceUrl(e.target.value)}
                className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              />
            </div>

            <div>
              <label className="inline-flex items-center justify-center gap-2 w-full px-3 py-2 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer">
                <Upload className="w-4 h-4" />
                <span>Cargar archivo .json / .csv</span>
                <input
                  type="file"
                  accept=".json,.csv,application/json,text/csv"
                  onChange={(e) => handleFileChange(e.target.files?.[0] ?? null)}
                  className="hidden"
                />
              </label>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Contenido exportado de Sistemobile ({format.toUpperCase()})
            </label>
            <textarea
              rows={8}
              value={rawText}
              onChange={(e) => setRawText(e.target.value)}
              placeholder={
                format === 'json'
                  ? '[{"recordKey": "SM-101", "modelo": "Terminal X", "en_linea": true}]'
                  : 'recordKey,modelo,bateria_pct,en_linea\nSM-101,Terminal X,92,true'
              }
              className="w-full px-3 py-2 text-xs font-mono text-[#a5d6ff] bg-[#0d1117] border border-[#30363d] rounded-lg focus:outline-none focus:border-[#58a6ff]"
            />
          </div>

          <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={importing}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
            >
              {importing ? 'Importando...' : 'Importar lote'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}

interface SourceModalProps {
  onClose: () => void;
  onSave: (data: {
    name: string;
    endpointUrl: string;
    sourceType: DataSource['sourceType'];
    notes: string;
  }) => Promise<void>;
}

export function SourceModal({ onClose, onSave }: SourceModalProps) {
  const [name, setName] = useState('');
  const [endpointUrl, setEndpointUrl] = useState('https://sistemobile.ai.studio/');
  const [sourceType, setSourceType] =
    useState<DataSource['sourceType']>('web_portal');
  const [notes, setNotes] = useState('');
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    if (!name.trim()) {
      setError('El nombre de la fuente es obligatorio.');
      return;
    }
    setSaving(true);
    setError(null);
    try {
      await onSave({
        name: name.trim(),
        endpointUrl: endpointUrl.trim(),
        sourceType,
        notes: notes.trim(),
      });
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Error al registrar fuente.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <div
      className="fixed inset-0 z-50 bg-black/75 flex items-center justify-center p-4"
      role="dialog"
      aria-modal="true"
    >
      <div className="bg-[#161b22] border border-[#30363d] rounded-xl w-full max-w-lg">
        <div className="flex items-center justify-between px-6 py-4 border-b border-[#30363d]">
          <h2 className="font-display text-lg font-semibold text-white">
            Registrar fuente de datos
          </h2>
          <button
            type="button"
            onClick={onClose}
            aria-label="Cerrar"
            className="p-1.5 text-[#8b949e] hover:text-white rounded-lg hover:bg-[#21262d] cursor-pointer"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="p-6 space-y-4">
          {error && (
            <div className="p-3 rounded-lg bg-[#f85149]/10 border border-[#f85149]/40 text-sm text-[#ff7b72]">
              {error}
            </div>
          )}

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Nombre identificador
            </label>
            <input
              type="text"
              value={name}
              onChange={(e) => setName(e.target.value)}
              placeholder="Ej. Portal Sistemobile Producción"
              required
              className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
            />
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                URL del punto de origen
              </label>
              <input
                type="url"
                value={endpointUrl}
                onChange={(e) => setEndpointUrl(e.target.value)}
                required
                className="w-full px-3 py-2 text-sm font-mono text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
                Tipo de fuente
              </label>
              <select
                value={sourceType}
                onChange={(e) =>
                  setSourceType(e.target.value as DataSource['sourceType'])
                }
                className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
              >
                <option value="web_portal">Portal Web</option>
                <option value="rest_api">API REST</option>
                <option value="json_import">Lote JSON</option>
                <option value="csv_import">Archivo CSV</option>
              </select>
            </div>
          </div>

          <div>
            <label className="block text-xs font-medium text-[#8b949e] mb-1.5">
              Notas técnicas
            </label>
            <textarea
              rows={3}
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              placeholder="Describe frecuencia de exportación, credenciales requeridas o formato esperado."
              className="w-full px-3 py-2 text-sm text-[#f0f6fc] bg-[#0d1117] border border-[#30363d] rounded-lg"
            />
          </div>

          <div className="pt-3 border-t border-[#30363d] flex items-center justify-end gap-3">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 text-sm font-medium text-[#f0f6fc] bg-[#21262d] border border-[#30363d] rounded-lg hover:bg-[#30363d] cursor-pointer"
            >
              Cancelar
            </button>
            <button
              type="submit"
              disabled={saving}
              className="px-4 py-2 text-sm font-semibold text-white bg-[#238636] border border-[#2ea043] rounded-lg hover:bg-[#2ea043] disabled:opacity-60 cursor-pointer"
            >
              {saving ? 'Guardando...' : 'Registrar fuente'}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
