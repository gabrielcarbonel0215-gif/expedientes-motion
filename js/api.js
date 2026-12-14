import { detectEspecialidad, generateId, normalizeExpedienteKey } from './utils.js';
import {
  DEFAULT_GRUPOS,
  DEFAULT_PERSONAS,
  DEFAULT_WORKER_URL,
  GRUPOS_KEY,
  IMPORT_UNDO_KEY,
  PERSONAS_KEY,
  STORAGE_KEY,
  applyServerReconciliation,
  emitSyncState,
  extractActuacionesFromRaw,
  fetchGrupos,
  fetchPersonas,
  formatPersonaDisplayName,
  getGruposForPersona,
  getSessionImportUndoSnapshot,
  getSyncState,
  initInitialSyncState,
  normalizeArchivoMeta,
  normalizeGrupoEntry,
  normalizeIsoDate,
  normalizePersonaId,
  normalizeRecord,
  parseBoolValue,
  parseEpochMs,
  queueOutboxRecords,
  queuePersonaMutation,
  readGruposOutbox,
  readLocal,
  readOutbox,
  readPersonasOutbox,
  reconcileGruposFromServer,
  reconcilePersonasFromServer,
  resolvePersonaId,
  runQueuedCloudTask,
  setSessionImportUndoSnapshot,
  subscribeSyncStatus,
  toWorkerPayload,
  workerFetch,
  writeGruposOutbox,
  writeLocal,
  writeOutbox,
  writePersonasLocal,
  writePersonasOutbox
} from './api-storage.js';

export {
  DEFAULT_WORKER_URL,
  fetchGrupos,
  fetchPersonas,
  getGruposForPersona,
  getSyncState,
  normalizePersonaId,
  subscribeSyncStatus
} from './api-storage.js';

export {
  DEFAULT_DRIVE_CONFIG,
  getDriveConfig,
  isDriveConfigured,
  saveDriveConfig,
  sendAiChat,
  testDriveConnection,
  trashActuacionFile,
  uploadActuacionFile
} from './api-drive.js';

export async function updatePersonaAvatar(personaId, avatarValue) {
  return updatePersonaProfile(personaId, { avatar: avatarValue });
}

export async function updatePersonaProfile(personaId, { nombre, avatar } = {}) {
  const targetNorm = normalizePersonaId(personaId);
  const personas = fetchPersonas();
  const target = personas.find(
    (p) => p.id === targetNorm || normalizePersonaId(p.nombre) === targetNorm
  );
  if (!target) {
    throw new Error('Perfil no encontrado.');
  }

  const oldName = target.nombre;
  const oldId = target.id;
  const cleanNewName = typeof nombre === 'string' ? nombre.trim() : oldName;
  if (!cleanNewName) {
    throw new Error('El nombre no puede estar vacío.');
  }

  const newId = normalizePersonaId(cleanNewName);
  const collision = personas.find(
    (p) => p !== target && (p.id === newId || normalizePersonaId(p.nombre) === newId)
  );
  if (collision) {
    throw new Error(`Ya existe un perfil llamado "${collision.nombre}".`);
  }

  const hasAvatar = avatar !== undefined;
  const nextAvatar = hasAvatar ? (typeof avatar === 'string' ? avatar : '') : (target.avatar || '');
  const nowIso = new Date().toISOString();

  target.nombre = cleanNewName;
  target.id = newId;
  if (hasAvatar) {
    target.avatar = nextAvatar;
  }
  writePersonasLocal(personas);

  if (oldId === newId) {
    queuePersonaMutation('upsert', target.nombre, target.created_at, {
      ...(hasAvatar ? { avatar: target.avatar } : {})
    });
    await pushPendingChanges('Guardando perfil...');
    return target;
  }

  // Reasignar expedientes locales al nuevo encargado
  const localRecords = readLocal();
  const movedRecords = [];
  const nextRecords = localRecords.map((item) => {
    if (normalizePersonaId(item.encargado) === oldId) {
      const updated = { ...item, encargado: newId, updated_at: nowIso };
      movedRecords.push(updated);
      return updated;
    }
    return item;
  });
  if (movedRecords.length > 0) {
    writeLocal(nextRecords);
  }

  // Reasignar propiedad de secciones locales
  const currentGrupos = fetchGrupos();
  let gruposChanged = false;
  const nextGrupos = currentGrupos.map((g) => {
    if (g.encargado && normalizePersonaId(g.encargado) === oldId) {
      gruposChanged = true;
      return { ...g, encargado: newId };
    }
    return g;
  });
  if (gruposChanged) {
    localStorage.setItem(GRUPOS_KEY, JSON.stringify(nextGrupos));
  }

  // Sincronizar con Cloudflare Worker
  try {
    await runQueuedCloudTask(async () => {
      emitSyncState({ mode: 'syncing', message: 'Actualizando perfil...' });
      try {
        await workerFetch('/api/personas/rename', {
          method: 'POST',
          body: {
            oldNombre: oldName,
            newNombre: cleanNewName,
            avatar: nextAvatar,
            created_at: target.created_at || nowIso
          }
        });
      } catch (err) {
        if (err?.status === 404) {
          await workerFetch('/api/personas', {
            method: 'POST',
            body: {
              personas: [{ nombre: cleanNewName, created_at: target.created_at || nowIso, avatar: nextAvatar }]
            }
          });
          if (movedRecords.length > 0) {
            await workerFetch('/api/sync', {
              method: 'POST',
              body: { records: movedRecords }
            });
          }
          await workerFetch('/api/personas/delete', {
            method: 'POST',
            body: { nombre: oldName }
          });
        } else {
          throw err;
        }
      }
      emitSyncState({ mode: 'synced', message: 'En línea', lastSyncAt: new Date().toISOString() });
    });
  } catch {
    // Si falla la red, encolar en outbox local para próximo sync
    const outbox = readOutbox();
    for (const rec of movedRecords) {
      outbox[rec.id] = rec;
    }
    writeOutbox(outbox);
    queuePersonaMutation('upsert', cleanNewName, target.created_at, { avatar: nextAvatar });
    emitSyncState({ mode: 'pending', message: 'Pendiente' });
  }

  return target;
}

export async function createPersona({ nombre, rol }) {
  const personas = fetchPersonas();
  const cleanName = String(nombre || '').trim();
  const baseId = normalizePersonaId(cleanName) || 'persona';

  const existing = personas.find(
    (p) => p.id === baseId || normalizePersonaId(p.nombre) === baseId
  );
  if (existing) {
    return existing;
  }

  const nowIso = new Date().toISOString();
  const newPersona = {
    id: baseId,
    nombre: cleanName,
    rol: String(rol || '').trim() || 'Encargado de procesos',
    created_at: nowIso
  };
  personas.push(newPersona);
  writePersonasLocal(personas);

  queuePersonaMutation('upsert', cleanName, nowIso);
  await pushPendingChanges('Guardando perfil...');
  return newPersona;
}


export async function createGrupo(nombre, personaId = null) {
  const cleanName = String(nombre || '').trim();
  if (!cleanName) return null;

  const ownerId =
    cleanName.toLowerCase() === 'avitrasa'
      ? 'adriana'
      : cleanName.toLowerCase() === 'carpetas fiscales'
        ? ''
        : personaId
          ? normalizePersonaId(personaId)
          : '';

  const grupos = fetchGrupos();
  const existing = grupos.find((g) => g.nombre.toLowerCase() === cleanName.toLowerCase());
  if (existing) {
    if (ownerId && !existing.encargado) {
      existing.encargado = ownerId;
      localStorage.setItem(GRUPOS_KEY, JSON.stringify(grupos));
    }
    return existing.nombre;
  }

  const nowIso = new Date().toISOString();
  grupos.push({ nombre: cleanName, encargado: ownerId, created_at: nowIso });
  localStorage.setItem(GRUPOS_KEY, JSON.stringify(grupos));

  const outbox = readGruposOutbox();
  outbox[cleanName.toLowerCase()] = {
    nombre: cleanName,
    encargado: ownerId,
    created_at: nowIso
  };
  writeGruposOutbox(outbox);

  await pushPendingChanges('Guardando sección...');
  return cleanName;
}


export async function deletePersona(personaId) {
  const targetNorm = normalizePersonaId(personaId);
  const personas = fetchPersonas();
  const targetPersona = personas.find(
    (p) => p.id === personaId || normalizePersonaId(p.id) === targetNorm
  );
  const targetName = targetPersona?.nombre || personaId;

  const nextPersonas = personas.filter(
    (p) => p.id !== personaId && normalizePersonaId(p.id) !== targetNorm
  );
  writePersonasLocal(nextPersonas);

  // Limpiar expedientes locales asociados al perfil eliminado
  const remainingExpedientes = readLocal().filter(
    (item) => normalizePersonaId(item.encargado) !== targetNorm
  );
  writeLocal(remainingExpedientes);

  // Limpiar posibles ediciones pendientes de esos expedientes en outbox
  const expOutbox = readOutbox();
  for (const [id, item] of Object.entries(expOutbox)) {
    if (normalizePersonaId(item.encargado) === targetNorm) {
      delete expOutbox[id];
    }
  }
  writeOutbox(expOutbox);

  queuePersonaMutation('delete', targetName);
  await pushPendingChanges('Eliminando perfil...');

  return {
    personas: fetchPersonas(),
    expedientes: readLocal()
  };
}

async function flushPersonasOutboxInternal() {
  const outbox = readPersonasOutbox();
  const entries = Object.entries(outbox);
  if (!entries.length) return;

  const upserts = [];
  const deletes = [];

  for (const [key, entry] of entries) {
    if (entry.action === 'delete') {
      deletes.push([key, entry]);
    } else if (entry.action === 'upsert' && entry.nombre) {
      upserts.push([key, entry]);
    }
  }

  if (upserts.length > 0) {
    await workerFetch('/api/personas', {
      method: 'POST',
      body: {
        personas: upserts.map(([, entry]) => {
          const payload = {
            nombre: entry.nombre,
            created_at: entry.created_at
          };
          if (entry.hasAvatar) {
            payload.avatar = entry.avatar;
          }
          return payload;
        })
      }
    });
    const latest = readPersonasOutbox();
    for (const [key, entry] of upserts) {
      if (
        latest[key]?.action === 'upsert' &&
        latest[key]?.created_at === entry.created_at &&
        latest[key]?.updated_at === entry.updated_at
      ) {
        delete latest[key];
      }
    }
    writePersonasOutbox(latest);
  }

  for (const [key, entry] of deletes) {
    await workerFetch('/api/personas/delete', {
      method: 'POST',
      body: { nombre: entry.nombre }
    });
    const latest = readPersonasOutbox();
    if (latest[key]?.action === 'delete') {
      delete latest[key];
      writePersonasOutbox(latest);
    }
  }
}

async function flushGruposOutboxInternal() {
  const outbox = readGruposOutbox();
  const entries = Object.entries(outbox);
  if (!entries.length) return;

  await workerFetch('/api/grupos', {
    method: 'POST',
    body: {
      grupos: entries.map(([, entry]) => ({
        nombre: entry.nombre,
        encargado: entry.encargado || '',
        created_at: entry.created_at
      }))
    }
  });

  const latest = readGruposOutbox();
  for (const [key] of entries) {
    delete latest[key];
  }
  writeGruposOutbox(latest);
}

async function flushOutboxInternal() {
  await flushPersonasOutboxInternal();
  await flushGruposOutboxInternal();

  const outbox = readOutbox();
  const pendingList = Object.values(outbox);
  if (!pendingList.length) return { applied: [], skipped: [] };

  const sentTimestamps = new Map();
  for (const item of pendingList) {
    sentTimestamps.set(item.id, parseEpochMs(item.updated_at));
  }

  const result = await workerFetch('/api/expedientes/sync', {
    method: 'POST',
    body: {
      source: 'web',
      records: pendingList
    }
  });

  const latestOutbox = readOutbox();
  for (const [id, sentMs] of sentTimestamps.entries()) {
    const currentPending = latestOutbox[id];
    if (currentPending && parseEpochMs(currentPending.updated_at) <= sentMs) {
      delete latestOutbox[id];
    }
  }
  writeOutbox(latestOutbox);

  if (Array.isArray(result?.skipped) && result.skipped.length > 0) {
    const personas = fetchPersonas();
    const localItems = readLocal();
    const map = new Map(localItems.map((i) => [i.id, i]));
    for (const rawWinner of result.skipped) {
      const winner = normalizeRecord(rawWinner, personas);
      if (winner.deleted) {
        map.delete(winner.id);
      } else {
        map.set(winner.id, winner);
      }
    }
    writeLocal(Array.from(map.values()));
  }

  return result;
}

let inFlightSyncPromise = null;

export async function syncWithCloud({ silent = false } = {}) {
  if (inFlightSyncPromise) {
    return inFlightSyncPromise;
  }

  inFlightSyncPromise = runQueuedCloudTask(async () => {
    if (!silent) {
      emitSyncState({ mode: 'syncing', message: 'Sincronizando...' });
    }
    try {
      await flushOutboxInternal();
      const res = await workerFetch('/api/expedientes', { method: 'GET' });
      const serverRecords = Array.isArray(res?.data) ? res.data : [];
      const serverPersonas = Array.isArray(res?.personas) ? res.personas : [];
      const serverGrupos = Array.isArray(res?.grupos) ? res.grupos : [];
      const { records, personas, grupos } = applyServerReconciliation(
        serverRecords,
        serverPersonas,
        serverGrupos
      );

      const nowIso = res?.synced_at || new Date().toISOString();
      emitSyncState({
        mode: 'synced',
        message: 'En línea',
        lastSyncAt: nowIso
      });

      return { records, personas, grupos, synced: true, syncedAt: nowIso };
    } catch (err) {
      const pendingCount =
        Object.keys(readOutbox()).length +
        Object.keys(readPersonasOutbox()).length +
        Object.keys(readGruposOutbox()).length;
      emitSyncState({
        mode: pendingCount > 0 ? 'pending' : 'error',
        message: pendingCount > 0 ? 'Pendiente' : 'Sin conexión'
      });
      return {
        records: readLocal(),
        personas: fetchPersonas(),
        grupos: fetchGrupos(),
        synced: false,
        error: err
      };
    }
  }).finally(() => {
    inFlightSyncPromise = null;
  });

  return inFlightSyncPromise;
}

async function pushPendingChanges(label = 'Guardando...') {
  return runQueuedCloudTask(async () => {
    emitSyncState({ mode: 'syncing', message: label });
    try {
      const res = await flushOutboxInternal();
      const nowIso = res?.synced_at || new Date().toISOString();
      const remaining = Object.keys(readOutbox()).length + Object.keys(readPersonasOutbox()).length;
      emitSyncState({
        mode: remaining > 0 ? 'pending' : 'synced',
        message: remaining > 0 ? 'Pendiente' : 'En línea',
        lastSyncAt: nowIso
      });
      return {
        synced: true,
        hadConflicts: Array.isArray(res?.skipped) && res.skipped.length > 0,
        records: readLocal()
      };
    } catch (err) {
      emitSyncState({
        mode: 'pending',
        message: 'Pendiente'
      });
      return { synced: false, error: err };
    }
  });
}

export function getCachedExpedientes() {
  return readLocal();
}

export async function createExpediente(data) {
  const nowIso = new Date().toISOString();
  const record = normalizeRecord({
    ...data,
    id: generateId(),
    updated_at: nowIso,
    deleted: 0
  });

  const items = readLocal();
  items.unshift(record);
  writeLocal(items);

  queueOutboxRecords([record]);
  const pushResult = await pushPendingChanges('Guardando...');
  return { record, ...pushResult };
}

export async function updateExpediente(data) {
  const nowIso = new Date().toISOString();
  const items = readLocal();
  const existing = data?.id ? items.find((item) => item.id === String(data.id).trim()) : null;
  const record = normalizeRecord({
    ...data,
    resoluciones: data?.resoluciones !== undefined ? data.resoluciones : existing?.resoluciones,
    escritos: data?.escritos !== undefined ? data.escritos : existing?.escritos,
    updated_at: nowIso,
    deleted: 0
  });

  const idx = items.findIndex((item) => item.id === record.id);
  if (idx !== -1) {
    items[idx] = record;
  } else {
    items.unshift(record);
  }
  writeLocal(items);

  queueOutboxRecords([record]);
  const pushResult = await pushPendingChanges('Guardando...');
  const finalRecord = readLocal().find((i) => i.id === record.id) || record;
  return { record: finalRecord, ...pushResult };
}

export async function deleteExpediente(id) {
  const items = readLocal();
  const existing = items.find((item) => item.id === id);
  const remaining = items.filter((item) => item.id !== id);
  writeLocal(remaining);

  if (existing) {
    const tombstone = {
      ...existing,
      deleted: 1,
      updated_at: new Date().toISOString()
    };
    queueOutboxRecords([tombstone]);
    return await pushPendingChanges('Eliminando...');
  }

  return { synced: true };
}

export async function deleteMultipleExpedientes(ids) {
  const targetIds = new Set((ids || []).filter(Boolean));
  if (!targetIds.size) return { records: readLocal(), synced: true };

  const items = readLocal();
  const nowIso = new Date().toISOString();
  const toDelete = items.filter((item) => targetIds.has(item.id));
  const remaining = items.filter((item) => !targetIds.has(item.id));
  writeLocal(remaining);

  if (toDelete.length > 0) {
    const tombstones = toDelete.map((item) => ({
      ...item,
      deleted: 1,
      updated_at: nowIso
    }));
    queueOutboxRecords(tombstones);
    const pushResult = await pushPendingChanges('Limpiando duplicados...');
    return { records: readLocal(), ...pushResult };
  }

  return { records: remaining, synced: true };
}

export async function clearExpedientesForPersona(personaId) {
  const targetId = normalizePersonaId(personaId);
  const all = readLocal();
  const toDelete = all.filter((item) => normalizePersonaId(item.encargado) === targetId);
  const remaining = all.filter((item) => normalizePersonaId(item.encargado) !== targetId);

  writeLocal(remaining);

  if (toDelete.length > 0) {
    const nowIso = new Date().toISOString();
    const tombstones = toDelete.map((item) => ({
      ...item,
      deleted: 1,
      updated_at: nowIso
    }));
    queueOutboxRecords(tombstones);
    await pushPendingChanges('Vaciando...');
    return readLocal();
  }

  return remaining;
}

export async function bulkImportExpedientes(importedRecords, { personaId, mode = 'skip' }) {
  const targetPersona = normalizePersonaId(personaId);
  const nowIso = new Date().toISOString();
  const personas = fetchPersonas();

  const normalizedIncoming = importedRecords.map((r) =>
    normalizeRecord(
      {
        ...r,
        encargado: targetPersona,
        updated_at: nowIso,
        deleted: 0
      },
      personas
    )
  );

  const dedupedIncoming = [];
  const seenKeys = new Set();
  for (const rec of normalizedIncoming) {
    const key = normalizeExpedienteKey(rec.expediente);
    if (key) {
      if (seenKeys.has(key)) continue;
      seenKeys.add(key);
    }
    dedupedIncoming.push(rec);
  }

  const current = readLocal();
  const existingForPersona = current.filter(
    (item) => normalizePersonaId(item.encargado) === targetPersona
  );

  const undoSnapshot = {
    personaId: targetPersona,
    created_at: nowIso,
    previousRecords: existingForPersona
  };
  setSessionImportUndoSnapshot(undoSnapshot);
  try {
    localStorage.setItem(IMPORT_UNDO_KEY, JSON.stringify(undoSnapshot));
  } catch {
    // Si excede cuota, mantener en memoria de sesión
  }

  const changedForCloud = [];
  const next = [...current];

  if (mode === 'fill_empty' || mode === 'merge') {
    const FILLABLE_TEXT_FIELDS = [
      'grupo',
      'materia',
      'juzgado_sala',
      'especialista_legal',
      'demandante',
      'demandado',
      'telefono_demandante',
      'ultima_resolucion',
      'fecha_ultima',
      'notas',
      'patrocinado'
    ];

    for (const incoming of dedupedIncoming) {
      const key = normalizeExpedienteKey(incoming.expediente);
      const existingIdx = key
        ? next.findIndex(
            (item) =>
              normalizePersonaId(item.encargado) === targetPersona &&
              normalizeExpedienteKey(item.expediente) === key
          )
        : -1;

      if (existingIdx !== -1) {
        const prev = next[existingIdx];
        const patched = { ...prev };
        let hasChanges = false;

        for (const field of FILLABLE_TEXT_FIELDS) {
          const prevVal = String(prev[field] ?? '').trim();
          const incVal = String(incoming[field] ?? '').trim();
          if (!prevVal && incVal) {
            patched[field] = incVal;
            hasChanges = true;
          }
        }

        if ((!prev.especialidad || prev.especialidad === 'Otros') && incoming.especialidad && incoming.especialidad !== 'Otros') {
          patched.especialidad = incoming.especialidad;
          hasChanges = true;
        }

        if (!prev.fecha_revision && incoming.fecha_revision) {
          patched.fecha_revision = incoming.fecha_revision;
          hasChanges = true;
        }

        if (hasChanges) {
          const merged = normalizeRecord(
            {
              ...patched,
              id: prev.id,
              updated_at: nowIso,
              deleted: 0
            },
            personas
          );
          next[existingIdx] = merged;
          changedForCloud.push(merged);
        }
      } else {
        next.unshift(incoming);
        changedForCloud.push(incoming);
      }
    }
  } else {
    const existingKeys = new Set(
      existingForPersona
        .map((item) => normalizeExpedienteKey(item.expediente))
        .filter(Boolean)
    );

    for (const incoming of dedupedIncoming) {
      const key = normalizeExpedienteKey(incoming.expediente);
      if (key && existingKeys.has(key)) {
        continue;
      }
      if (key) existingKeys.add(key);
      next.unshift(incoming);
      changedForCloud.push(incoming);
    }
  }

  writeLocal(next);

  if (changedForCloud.length > 0) {
    queueOutboxRecords(changedForCloud);
    await pushPendingChanges('Subiendo Excel...');
    return readLocal();
  }

  return next;
}

export async function undoLastImport() {
  let snapshot = getSessionImportUndoSnapshot();
  if (!snapshot) {
    try {
      const raw = localStorage.getItem(IMPORT_UNDO_KEY);
      if (raw) snapshot = JSON.parse(raw);
    } catch {
      snapshot = null;
    }
  }
  if (!snapshot || !snapshot.personaId || !Array.isArray(snapshot.previousRecords)) {
    throw new Error('No hay una importación reciente para deshacer.');
  }

  const targetPersona = normalizePersonaId(snapshot.personaId);
  const nowIso = new Date().toISOString();
  const personas = fetchPersonas();

  const current = readLocal();
  const currentForPersona = current.filter(
    (item) => normalizePersonaId(item.encargado) === targetPersona
  );
  const others = current.filter(
    (item) => normalizePersonaId(item.encargado) !== targetPersona
  );

  const restoredRecords = snapshot.previousRecords.map((rec) =>
    normalizeRecord({ ...rec, encargado: targetPersona, updated_at: nowIso, deleted: 0 }, personas)
  );
  const restoredIds = new Set(restoredRecords.map((r) => r.id));

  const changedForCloud = [...restoredRecords];
  for (const cur of currentForPersona) {
    if (!restoredIds.has(cur.id)) {
      changedForCloud.push({ ...cur, deleted: 1, updated_at: nowIso });
    }
  }

  const next = [...restoredRecords, ...others];
  writeLocal(next);

  setSessionImportUndoSnapshot(null);
  try {
    localStorage.removeItem(IMPORT_UNDO_KEY);
  } catch {
    // Ignorar
  }

  if (changedForCloud.length > 0) {
    queueOutboxRecords(changedForCloud);
    await pushPendingChanges('Deshaciendo importación...');
    return { records: readLocal(), personaId: targetPersona };
  }

  return { records: next, personaId: targetPersona };
}

export function createFullBackupPayload() {
  return {
    version: 1,
    exported_at: new Date().toISOString(),
    personas: fetchPersonas(),
    grupos: fetchGrupos(),
    expedientes: readLocal()
  };
}

export async function restoreFromBackupPayload(payload) {
  if (!payload || typeof payload !== 'object' || !Array.isArray(payload.personas) || !Array.isArray(payload.expedientes)) {
    throw new Error('El archivo no tiene un formato de respaldo válido.');
  }

  const nowIso = new Date().toISOString();

  // 1. Restaurar personas (incluyendo avatar y nombre)
  const restoredPersonas = payload.personas
    .map((p) => {
      const cleanName = String(p?.nombre || '').trim();
      if (!cleanName) return null;
      return {
        id: normalizePersonaId(p.id || cleanName),
        nombre: cleanName,
        rol: String(p.rol || '').trim() || 'Encargado de procesos',
        avatar: typeof p.avatar === 'string' ? p.avatar : '',
        created_at: p.created_at || nowIso
      };
    })
    .filter(Boolean);

  if (!restoredPersonas.length) {
    throw new Error('El respaldo no contiene perfiles válidos.');
  }
  writePersonasLocal(restoredPersonas);
  for (const p of restoredPersonas) {
    queuePersonaMutation('upsert', p.nombre, p.created_at, { avatar: p.avatar || '' });
  }

  // 2. Restaurar secciones / grupos
  const restoredGrupos = Array.isArray(payload.grupos)
    ? payload.grupos.map(normalizeGrupoEntry).filter(Boolean)
    : DEFAULT_GRUPOS.map((g) => ({ ...g }));
  localStorage.setItem(GRUPOS_KEY, JSON.stringify(restoredGrupos));
  const gruposOutbox = readGruposOutbox();
  for (const g of restoredGrupos) {
    gruposOutbox[g.nombre.toLowerCase()] = {
      nombre: g.nombre,
      encargado: g.encargado || '',
      created_at: g.created_at || nowIso
    };
  }
  writeGruposOutbox(gruposOutbox);

  // 3. Restaurar expedientes (activos, archivados, patrocinado, grupo, notas, etc.)
  const currentExpedientes = readLocal();
  const restoredExpedientes = payload.expedientes.map((rec) =>
    normalizeRecord({ ...rec, updated_at: nowIso, deleted: 0 }, restoredPersonas)
  );
  const restoredIds = new Set(restoredExpedientes.map((r) => r.id));

  const tombstones = currentExpedientes
    .filter((cur) => !restoredIds.has(cur.id))
    .map((cur) => ({ ...cur, deleted: 1, updated_at: nowIso }));

  writeLocal(restoredExpedientes);
  queueOutboxRecords([...restoredExpedientes, ...tombstones]);
  await pushPendingChanges('Restaurando respaldo...');

  return {
    personas: fetchPersonas(),
    grupos: fetchGrupos(),
    expedientes: readLocal()
  };
}


initInitialSyncState();
