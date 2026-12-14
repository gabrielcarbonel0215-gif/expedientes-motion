import { normalizeArchivoMeta, workerFetch } from './api-storage.js';

/* =========================================================
   GOOGLE DRIVE (SUBIDA AUTOMÁTICA VÍA APPS SCRIPT)
   ========================================================= */
const DRIVE_CONFIG_KEY = 'expedientes_drive_config_v1';
export const DEFAULT_DRIVE_CONFIG = {
  url: 'https://script.google.com/macros/s/AKfycbxIOLj5wzSaZ76NVKJTtH31-2YS8ZIBnGynbeoYBlsOE38umcgFRDaOg38Pib-Ik9ff/exec',
  secret: 'EXPEDIENTES_DRIVE_2026'
};
const MAX_DRIVE_UPLOAD_BYTES = 20 * 1024 * 1024; // 20 MB

export function getDriveConfig() {
  try {
    const raw = localStorage.getItem(DRIVE_CONFIG_KEY);
    if (!raw) return { ...DEFAULT_DRIVE_CONFIG };
    const parsed = JSON.parse(raw);
    return {
      url: String(parsed?.url || DEFAULT_DRIVE_CONFIG.url || '').trim(),
      secret: String(parsed?.secret || DEFAULT_DRIVE_CONFIG.secret || '').trim()
    };
  } catch {
    return { ...DEFAULT_DRIVE_CONFIG };
  }
}

export function saveDriveConfig({ url = '', secret = '' } = {}) {
  const clean = {
    url: String(url || '').trim(),
    secret: String(secret || '').trim() || DEFAULT_DRIVE_CONFIG.secret
  };
  localStorage.setItem(DRIVE_CONFIG_KEY, JSON.stringify(clean));
  return clean;
}

export function isDriveConfigured() {
  const cfg = getDriveConfig();
  return Boolean(cfg.url && /^https?:\/\//i.test(cfg.url));
}

function readFileAsBase64(file) {
  return new Promise((resolve, reject) => {
    const reader = new FileReader();
    reader.onload = () => {
      const result = String(reader.result || '');
      const commaIdx = result.indexOf(',');
      resolve(commaIdx >= 0 ? result.slice(commaIdx + 1) : result);
    };
    reader.onerror = () => reject(new Error('No se pudo leer el archivo seleccionado.'));
    reader.readAsDataURL(file);
  });
}

export async function testDriveConnection({ url, secret } = {}) {
  const cfg = {
    url: String(url || getDriveConfig().url || '').trim(),
    secret: String(secret || getDriveConfig().secret || '').trim()
  };
  if (!cfg.url || !/^https?:\/\//i.test(cfg.url)) {
    throw new Error('Ingresa una URL válida de Google Apps Script (termina en /exec).');
  }
  const resp = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({ action: 'ping', secret: cfg.secret })
  });
  const data = await resp.json().catch(() => null);
  if (!resp.ok || !data?.ok) {
    throw new Error(data?.error || 'No se pudo conectar con Google Drive.');
  }
  return data;
}

export async function uploadActuacionFile({ file, expediente = '', tipo = 'resoluciones', titulo = '' }) {
  if (!file) throw new Error('No se seleccionó ningún archivo.');
  if (file.size > MAX_DRIVE_UPLOAD_BYTES) {
    throw new Error('El archivo supera el límite de 20 MB.');
  }

  const cfg = getDriveConfig();
  if (!cfg.url || !/^https?:\/\//i.test(cfg.url)) {
    throw new Error('Configura primero la URL de Google Drive para subir archivos.');
  }

  const base64 = await readFileAsBase64(file);
  const resp = await fetch(cfg.url, {
    method: 'POST',
    headers: { 'Content-Type': 'text/plain;charset=utf-8' },
    body: JSON.stringify({
      action: 'upload',
      secret: cfg.secret,
      expediente: String(expediente || '').trim(),
      tipo: tipo === 'escritos' ? 'escritos' : 'resoluciones',
      titulo: String(titulo || '').trim(),
      fileName: file.name || 'documento.pdf',
      mimeType: file.type || 'application/octet-stream',
      base64
    })
  });

  const data = await resp.json().catch(() => null);
  if (!resp.ok || !data?.ok || !data?.fileId) {
    throw new Error(data?.error || 'No se pudo subir el archivo a Google Drive.');
  }

  return normalizeArchivoMeta(data);
}

export async function trashActuacionFile(fileId) {
  const cleanId = String(fileId || '').trim();
  if (!cleanId || !isDriveConfigured()) return;
  const cfg = getDriveConfig();
  try {
    await fetch(cfg.url, {
      method: 'POST',
      headers: { 'Content-Type': 'text/plain;charset=utf-8' },
      body: JSON.stringify({
        action: 'trash',
        secret: cfg.secret,
        fileId: cleanId
      })
    });
  } catch {
    // Eliminación en Drive es best-effort para no bloquear la UI
  }
}

export async function sendAiChat({ messages, context = '', mode = 'default' }) {
  return await workerFetch('/api/ai/chat', {
    method: 'POST',
    body: { messages, context, mode }
  });
}
