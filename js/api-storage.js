import { detectEspecialidad, generateId, normalizeExpedienteKey } from './utils.js';

export const DEFAULT_WORKER_URL = 'https://expedientes-judiciales-api.savialex.workers.dev';

export const STORAGE_KEY = 'expedientes_app_v2';
export const OUTBOX_KEY = 'expedientes_sync_outbox_v1';
export const PERSONAS_OUTBOX_KEY = 'expedientes_personas_outbox_v1';
export const GRUPOS_OUTBOX_KEY = 'expedientes_grupos_outbox_v1';
export const IMPORT_UNDO_KEY = 'expedientes_import_undo_v1';
let sessionImportUndoSnapshot = null;
export function getSessionImportUndoSnapshot() { return sessionImportUndoSnapshot; }
export function setSessionImportUndoSnapshot(val) { sessionImportUndoSnapshot = val; }
const LEGACY_STORAGE_KEYS = ['expedientes_judiciales_v1', 'expedientes_cloud_config_v1'];
export const PERSONAS_KEY = 'expedientes_personas_v1';
export const GRUPOS_KEY = 'expedientes_grupos_v1';
export const DEFAULT_GRUPOS = [
  { nombre: 'AVITRASA', encargado: 'adriana' },
  { nombre: 'Carpetas Fiscales', encargado: '' }
];

// Limpia claves antiguas
LEGACY_STORAGE_KEYS.forEach((legacyKey) => {
  try {
    localStorage.removeItem(legacyKey);
  } catch {
    // Ignorar si localStorage no está disponible
  }
});

export const DEFAULT_PERSONAS = [
  {
    id: 'gabriel',
    nombre: 'Gabriel',
    rol: 'Encargado de procesos'
  }
];

const syncListeners = new Set();
let currentSyncState = {
  mode: 'synced', // 'synced' | 'syncing' | 'pending' | 'error'
  message: 'En línea',
  lastSyncAt: null,
  pendingCount: 0
};

let cloudChain = Promise.resolve();

export function runQueuedCloudTask(fn) {
  const next = cloudChain.then(fn, fn);
  cloudChain = next.catch(() => {});
  return next;
}

export function normalizePersonaId(value) {
  const normalized = String(value || 'gabriel')
    .trim()
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-+|-+$/g, '');
  return normalized || 'gabriel';
}

export function formatPersonaDisplayName(raw) {
  const clean = String(raw || '').trim();
  if (!clean) return 'Gabriel';
  return clean.charAt(0).toUpperCase() + clean.slice(1);
}

export function parseBoolValue(value) {
  if (value === true || value === 1 || value === '1') return true;
  if (typeof value === 'string') {
    const clean = value
      .normalize('NFD')
      .replace(/[\u0300-\u036f]/g, '')
      .trim()
      .toLowerCase();
    return ['true', 'verdadero', 'si', '1', 'x'].includes(clean);
  }
  return false;
}

export function normalizeIsoDate(value) {
  if (value) {
    const ms = Date.parse(String(value).trim());
    if (!Number.isNaN(ms)) {
      return new Date(ms).toISOString();
    }
  }
  return new Date().toISOString();
}

export function parseEpochMs(value) {
  if (!value) return 0;
  const ms = Date.parse(String(value).trim());
  return Number.isNaN(ms) ? 0 : ms;
}

export function getSyncState() {
  return { ...currentSyncState };
}

export function subscribeSyncStatus(listener) {
  syncListeners.add(listener);
  listener(getSyncState());
  return () => syncListeners.delete(listener);
}

export function readOutbox() {
  try {
    const raw = localStorage.getItem(OUTBOX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function writeOutbox(map) {
  localStorage.setItem(OUTBOX_KEY, JSON.stringify(map));
}

export function readPersonasOutbox() {
  try {
    const raw = localStorage.getItem(PERSONAS_OUTBOX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function writePersonasOutbox(map) {
  localStorage.setItem(PERSONAS_OUTBOX_KEY, JSON.stringify(map));
}

export function readGruposOutbox() {
  try {
    const raw = localStorage.getItem(GRUPOS_OUTBOX_KEY);
    if (!raw) return {};
    const parsed = JSON.parse(raw);
    return parsed && typeof parsed === 'object' && !Array.isArray(parsed) ? parsed : {};
  } catch {
    return {};
  }
}

export function writeGruposOutbox(map) {
  localStorage.setItem(GRUPOS_OUTBOX_KEY, JSON.stringify(map));
}

export function emitSyncState(patch) {
  const outboxCount =
    Object.keys(readOutbox()).length +
    Object.keys(readPersonasOutbox()).length +
    Object.keys(readGruposOutbox()).length;
  currentSyncState = {
    ...currentSyncState,
    ...patch,
    pendingCount: outboxCount
  };
  const snapshot = getSyncState();
  syncListeners.forEach((listener) => {
    try {
      listener(snapshot);
    } catch {
      // No propagar errores de listeners UI
    }
  });
}

export function initInitialSyncState() {
  const pendingCount = Object.keys(readOutbox()).length + Object.keys(readPersonasOutbox()).length;
  currentSyncState = {
    mode: pendingCount > 0 ? 'pending' : 'synced',
    message: pendingCount > 0 ? 'Pendiente' : 'En línea',
    lastSyncAt: null,
    pendingCount
  };
}

export function fetchPersonas() {
  const stored = localStorage.getItem(PERSONAS_KEY);
  if (stored === null) {
    localStorage.setItem(PERSONAS_KEY, JSON.stringify(DEFAULT_PERSONAS));
    return [...DEFAULT_PERSONAS];
  }
  try {
    const parsed = JSON.parse(stored);
    return Array.isArray(parsed) ? parsed : [...DEFAULT_PERSONAS];
  } catch {
    return [...DEFAULT_PERSONAS];
  }
}

export function writePersonasLocal(personas) {
  localStorage.setItem(PERSONAS_KEY, JSON.stringify(personas));
}

export function queuePersonaMutation(action, nombre, createdAt = null, extra = {}) {
  const outbox = readPersonasOutbox();
  const key = normalizePersonaId(nombre);
  const next = {
    action,
    nombre: String(nombre || '').trim(),
    created_at: createdAt || new Date().toISOString(),
    updated_at: new Date().toISOString()
  };
  if (Object.prototype.hasOwnProperty.call(extra, 'avatar')) {
    next.hasAvatar = true;
    next.avatar = typeof extra.avatar === 'string' ? extra.avatar : '';
  } else if (outbox[key]?.hasAvatar && action === 'upsert') {
    next.hasAvatar = true;
    next.avatar = outbox[key].avatar;
  }
  outbox[key] = next;
  writePersonasOutbox(outbox);
}


export function normalizeGrupoEntry(raw) {
  if (typeof raw === 'string') {
    const clean = raw.trim();
    if (!clean) return null;
    const lower = clean.toLowerCase();
    return {
      nombre: clean,
      encargado: lower === 'avitrasa' ? 'adriana' : '',
      created_at: ''
    };
  }
  if (!raw || typeof raw !== 'object') return null;
  const clean = String(raw.nombre || '').trim();
  if (!clean) return null;
  const lower = clean.toLowerCase();
  const rawEncargado = raw.encargado ? normalizePersonaId(raw.encargado) : '';
  return {
    nombre: clean,
    encargado: lower === 'avitrasa' ? 'adriana' : lower === 'carpetas fiscales' ? '' : rawEncargado,
    created_at: raw.created_at || ''
  };
}

export function fetchGrupos() {
  const stored = localStorage.getItem(GRUPOS_KEY);
  if (stored === null) {
    localStorage.setItem(GRUPOS_KEY, JSON.stringify(DEFAULT_GRUPOS));
    return DEFAULT_GRUPOS.map((g) => ({ ...g }));
  }
  try {
    const parsed = JSON.parse(stored);
    if (!Array.isArray(parsed)) return DEFAULT_GRUPOS.map((g) => ({ ...g }));
    return parsed.map(normalizeGrupoEntry).filter(Boolean);
  } catch {
    return DEFAULT_GRUPOS.map((g) => ({ ...g }));
  }
}

export function getGruposForPersona(gruposList, personaId) {
  const normUser = personaId ? normalizePersonaId(personaId) : '';
  const list = Array.isArray(gruposList) ? gruposList : fetchGrupos();
  return list
    .map(normalizeGrupoEntry)
    .filter(Boolean)
    .filter((g) => {
      const lower = g.nombre.toLowerCase();
      if (lower === 'avitrasa') {
        return normUser === 'adriana';
      }
      if (g.encargado) {
        return normUser && normalizePersonaId(g.encargado) === normUser;
      }
      return true;
    })
    .map((g) => g.nombre);
}


export function reconcileGruposFromServer(serverGrupos) {
  const localByLower = new Map();
  for (const lg of fetchGrupos()) {
    localByLower.set(lg.nombre.toLowerCase(), lg);
  }

  const byLower = new Map();
  for (const dg of DEFAULT_GRUPOS) {
    byLower.set(dg.nombre.toLowerCase(), { ...dg, created_at: '' });
  }
  for (const sg of serverGrupos || []) {
    const norm = normalizeGrupoEntry(sg);
    if (!norm) continue;
    const localMatch = localByLower.get(norm.nombre.toLowerCase());
    if (!norm.encargado && localMatch?.encargado) {
      norm.encargado = localMatch.encargado;
    }
    byLower.set(norm.nombre.toLowerCase(), norm);
  }
  for (const pending of Object.values(readGruposOutbox())) {
    const norm = normalizeGrupoEntry(pending);
    if (norm) {
      byLower.set(norm.nombre.toLowerCase(), norm);
    }
  }
  const next = Array.from(byLower.values());
  localStorage.setItem(GRUPOS_KEY, JSON.stringify(next));
  return next;
}

export function resolvePersonaId(rawEncargado, personasList) {
  const normId = normalizePersonaId(rawEncargado);
  const rawLower = String(rawEncargado || '').trim().toLowerCase();
  const match = personasList.find(
    (p) =>
      p.id.toLowerCase() === rawLower ||
      p.id === normId ||
      normalizePersonaId(p.nombre) === normId
  );
  return match ? match.id : normId;
}

export function reconcilePersonasFromServer(serverPersonas, serverExpedientes) {
  const localPersonas = fetchPersonas();
  const byNorm = new Map();

  for (const sp of serverPersonas || []) {
    const cleanName = String(sp?.nombre || '').trim();
    if (!cleanName) continue;
    const normId = normalizePersonaId(cleanName);
    const localMatch = localPersonas.find((lp) => normalizePersonaId(lp.nombre) === normId || lp.id === normId);
    byNorm.set(normId, {
      id: localMatch?.id || normId,
      nombre: cleanName,
      rol: localMatch?.rol || 'Encargado de procesos',
      avatar: typeof sp.avatar === 'string' ? sp.avatar : (localMatch?.avatar || ''),
      created_at: sp.created_at || localMatch?.created_at || new Date().toISOString()
    });
  }

  // Asegurar que perfiles usados en expedientes activos también aparezcan
  for (const raw of serverExpedientes || []) {
    const rawEnc = String(raw?.encargado || '').trim();
    if (!rawEnc) continue;
    const normId = normalizePersonaId(rawEnc);
    if (!byNorm.has(normId)) {
      byNorm.set(normId, {
        id: normId,
        nombre: formatPersonaDisplayName(rawEnc),
        rol: 'Encargado de procesos',
        created_at: new Date().toISOString()
      });
    }
  }

  // Aplicar cambios locales pendientes de perfiles que aún no suben
  const pendingPersonas = readPersonasOutbox();
  for (const [normId, entry] of Object.entries(pendingPersonas)) {
    if (entry.action === 'delete') {
      byNorm.delete(normId);
    } else if (entry.action === 'upsert' && entry.nombre) {
      if (!byNorm.has(normId)) {
        byNorm.set(normId, {
          id: normId,
          nombre: entry.nombre,
          rol: 'Encargado de procesos',
          avatar: entry.hasAvatar ? entry.avatar : '',
          created_at: entry.created_at || new Date().toISOString()
        });
      } else if (entry.hasAvatar) {
        byNorm.get(normId).avatar = entry.avatar;
      }
    }
  }

  const next = Array.from(byNorm.values());
  writePersonasLocal(next);
  return next;
}

const ACTUACIONES_MARKER_RE = /\n?<!--ACTUACIONES:([\s\S]*?)-->\s*$/;

export function normalizeArchivoMeta(raw) {
  if (!raw || typeof raw !== 'object') return null;
  const fileId = String(raw.fileId ?? raw.id ?? '').trim();
  const previewUrl = String(raw.previewUrl ?? raw.url ?? '').trim();
  const fileName = String(raw.fileName ?? raw.name ?? '').trim();
  if (!fileId && !previewUrl) return null;
  const resolvedPreview =
    previewUrl || (fileId ? `https://drive.google.com/file/d/${fileId}/preview` : '');
  const resolvedDownload =
    String(raw.downloadUrl ?? '').trim() ||
    (fileId ? `https://drive.google.com/uc?export=download&id=${fileId}` : resolvedPreview);
  const resolvedView =
    String(raw.viewUrl ?? '').trim() ||
    (fileId ? `https://drive.google.com/file/d/${fileId}/view` : resolvedPreview);
  return {
    fileId,
    fileName: fileName || 'Documento adjunto',
    mimeType: String(raw.mimeType ?? '').trim(),
    size: Number(raw.size) || 0,
    previewUrl: resolvedPreview,
    viewUrl: resolvedView,
    downloadUrl: resolvedDownload
  };
}

function normalizeActuacionEntry(entry) {
  if (!entry || typeof entry !== 'object') return null;
  const titulo = String(entry.titulo ?? entry.t ?? '').trim();
  const fecha = String(entry.fecha ?? entry.f ?? '').trim();
  const sumilla = String(entry.sumilla ?? entry.s ?? '').trim();
  const archivo = normalizeArchivoMeta(entry.archivo ?? entry.a);
  if (!titulo && !fecha && !sumilla && !archivo) return null;
  const normalized = {
    id: entry.id ? String(entry.id).trim() : generateId(),
    titulo: titulo || archivo?.fileName || 'Sin título',
    fecha,
    sumilla
  };
  if (archivo) {
    normalized.archivo = archivo;
  }
  return normalized;
}

function normalizeActuacionesList(list) {
  if (!Array.isArray(list)) return [];
  const result = [];
  for (const item of list) {
    const clean = normalizeActuacionEntry(item);
    if (clean) result.push(clean);
  }
  return result;
}

export function extractActuacionesFromRaw(raw) {
  const rawNotasStr = String(raw?.notas ?? '');
  let cleanNotas = rawNotasStr;
  let embedded = null;

  const match = rawNotasStr.match(ACTUACIONES_MARKER_RE);
  if (match) {
    cleanNotas = rawNotasStr.replace(ACTUACIONES_MARKER_RE, '');
    try {
      embedded = JSON.parse(match[1]);
    } catch {
      embedded = null;
    }
  }

  const resoluciones = Array.isArray(raw?.resoluciones)
    ? normalizeActuacionesList(raw.resoluciones)
    : normalizeActuacionesList(embedded?.r ?? embedded?.resoluciones);

  const escritos = Array.isArray(raw?.escritos)
    ? normalizeActuacionesList(raw.escritos)
    : normalizeActuacionesList(embedded?.e ?? embedded?.escritos);

  return {
    notas: cleanNotas.trim(),
    resoluciones,
    escritos
  };
}

function encodeNotasForWorker(record) {
  const cleanNotas = String(record.notas || '').replace(ACTUACIONES_MARKER_RE, '').trim();
  const resoluciones = normalizeActuacionesList(record.resoluciones);
  const escritos = normalizeActuacionesList(record.escritos);
  if (!resoluciones.length && !escritos.length) {
    return cleanNotas;
  }
  const packed = JSON.stringify({ r: resoluciones, e: escritos });
  return cleanNotas ? `${cleanNotas}\n<!--ACTUACIONES:${packed}-->` : `<!--ACTUACIONES:${packed}-->`;
}

function normalizePatrocinado(value) {
  const clean = String(value ?? '').trim().toLowerCase();
  if (clean === 'demandante' || clean === 'demandado') return clean;
  return '';
}

export function normalizeRecord(raw, personas = null) {
  const activePersonas = personas || fetchPersonas();
  const expediente = String(raw.expediente ?? '').trim();
  const materia = String(raw.materia ?? '').trim();
  const juzgado_sala = String(raw.juzgado_sala ?? '').trim();
  const especialidad =
    String(raw.especialidad ?? '').trim() ||
    detectEspecialidad(expediente, materia, juzgado_sala);
  const { notas, resoluciones, escritos } = extractActuacionesFromRaw(raw);

  return {
    id: raw.id ? String(raw.id).trim() : generateId(),
    encargado: resolvePersonaId(raw.encargado, activePersonas),
    grupo: String(raw.grupo ?? '').trim(),
    expediente,
    especialidad,
    materia,
    juzgado_sala,
    especialista_legal: String(raw.especialista_legal ?? '').trim(),
    demandante: String(raw.demandante ?? '').trim(),
    demandado: String(raw.demandado ?? '').trim(),
    telefono_demandante: String(raw.telefono_demandante ?? '').trim(),
    revisado: parseBoolValue(raw.revisado),
    pendiente: parseBoolValue(raw.pendiente),
    fecha_revision: String(raw.fecha_revision ?? '').trim(),
    ultima_resolucion: String(raw.ultima_resolucion ?? '').trim(),
    fecha_ultima: String(raw.fecha_ultima ?? '').trim(),
    notas,
    resoluciones,
    escritos,
    patrocinado: normalizePatrocinado(raw.patrocinado),
    archivado: parseBoolValue(raw.archivado),
    updated_at: normalizeIsoDate(raw.updated_at),
    deleted: parseBoolValue(raw.deleted) ? 1 : 0
  };
}

export function toWorkerPayload(record) {
  return {
    id: record.id,
    encargado: record.encargado,
    grupo: record.grupo || '',
    expediente: record.expediente || '',
    especialidad: record.especialidad || 'Otros',
    materia: record.materia || '',
    juzgado_sala: record.juzgado_sala || '',
    especialista_legal: record.especialista_legal || '',
    demandante: record.demandante || '',
    demandado: record.demandado || '',
    telefono_demandante: record.telefono_demandante || '',
    revisado: record.revisado ? 1 : 0,
    pendiente: record.pendiente ? 1 : 0,
    fecha_revision: record.fecha_revision || '',
    ultima_resolucion: record.ultima_resolucion || '',
    fecha_ultima: record.fecha_ultima || '',
    notas: encodeNotasForWorker(record),
    patrocinado: normalizePatrocinado(record.patrocinado),
    archivado: record.archivado ? 1 : 0,
    updated_at: normalizeIsoDate(record.updated_at),
    deleted: record.deleted ? 1 : 0
  };
}

export function readLocal() {
  const stored = localStorage.getItem(STORAGE_KEY);
  if (!stored) return [];
  try {
    const parsed = JSON.parse(stored);
    const personas = fetchPersonas();
    return Array.isArray(parsed)
      ? parsed.map((r) => normalizeRecord(r, personas)).filter((r) => !r.deleted)
      : [];
  } catch {
    return [];
  }
}

export function writeLocal(items) {
  const clean = items.filter((item) => !item.deleted);
  localStorage.setItem(STORAGE_KEY, JSON.stringify(clean));
}

export function queueOutboxRecords(records) {
  const outbox = readOutbox();
  for (const rec of records) {
    const payload = toWorkerPayload(rec);
    const prev = outbox[payload.id];
    if (!prev || parseEpochMs(payload.updated_at) >= parseEpochMs(prev.updated_at)) {
      outbox[payload.id] = payload;
    }
  }
  writeOutbox(outbox);
}

export async function workerFetch(path, { method = 'GET', body = null } = {}) {
  const headers = {};
  if (body !== null) {
    headers['Content-Type'] = 'application/json';
  }

  const response = await fetch(`${DEFAULT_WORKER_URL}${path}`, {
    method,
    headers,
    body: body !== null ? JSON.stringify(body) : undefined
  });

  let data = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok || (data && data.ok === false)) {
    const err = new Error(data?.error || `Error HTTP ${response.status} del Worker`);
    err.status = response.status;
    throw err;
  }

  return data;
}

export function applyServerReconciliation(serverActiveRecords, serverPersonas, serverGrupos) {
  const personas = reconcilePersonasFromServer(serverPersonas, serverActiveRecords);
  const grupos = reconcileGruposFromServer(serverGrupos);
  const byId = new Map();

  for (const raw of serverActiveRecords) {
    const norm = normalizeRecord(raw, personas);
    if (!norm.deleted) {
      byId.set(norm.id, norm);
    }
  }

  // Preservar cambios locales todavía en outbox si son más recientes que D1
  const outbox = readOutbox();
  for (const pending of Object.values(outbox)) {
    const normPending = normalizeRecord(pending, personas);
    const serverItem = byId.get(normPending.id);
    if (!serverItem || parseEpochMs(normPending.updated_at) >= parseEpochMs(serverItem.updated_at)) {
      if (normPending.deleted) {
        byId.delete(normPending.id);
      } else {
        byId.set(normPending.id, normPending);
      }
    }
  }

  const merged = Array.from(byId.values());
  writeLocal(merged);
  return { records: merged, personas, grupos };
}
