import { getCachedExpedientes, getGruposForPersona, sendAiChat, updateExpediente } from './api.js';
import { getEffectiveResoluciones, showToast } from './ui.js';
import {
  escapeHtml,
  generateId,
  getCompletenessScore,
  getTodayFormatted,
  matchesGrupoSection
} from './utils.js';
import { getFilteredExpedientes, getPersonaExpedientes, state } from './state.js';

let onWorkspaceChanged = () => {};
let onApplySyncFeedback = () => {};

const AI_QUICK_PROMPTS = [
  'Resume mis pendientes',
  'Priorizar expedientes',
  'Borrador de impulso procesal'
];

const aiFab = document.getElementById('aiFab');
const aiFabIconOpen = document.getElementById('aiFabIconOpen');
const aiFabIconClose = document.getElementById('aiFabIconClose');
const aiPanel = document.getElementById('aiPanel');
const btnAiClose = document.getElementById('btnAiClose');
const btnAiClear = document.getElementById('btnAiClear');
const btnAiAttach = document.getElementById('btnAiAttach');
const aiContextDropdown = document.getElementById('aiContextDropdown');
const aiContextTrigger = document.getElementById('aiContextTrigger');
const aiContextListbox = document.getElementById('aiContextListbox');
const aiContextLabel = document.getElementById('aiContextLabel');
const aiContextChevron = document.getElementById('aiContextChevron');
const aiMessages = document.getElementById('aiMessages');
const aiChatForm = document.getElementById('aiChatForm');
const aiInput = document.getElementById('aiInput');
const btnAiSend = document.getElementById('btnAiSend');

const aiState = {
  open: false,
  loading: false,
  contextOpen: false,
  focusedExpedienteId: '',
  messages: []
};

function getAiStorageKey(personaId) {
  return `expedientes_ai_chat_v1_${String(personaId || '').trim().toLowerCase()}`;
}

function loadAiHistory(personaId) {
  aiState.messages = [];
  aiState.focusedExpedienteId = '';
  if (!personaId) return;
  try {
    const raw = sessionStorage.getItem(getAiStorageKey(personaId));
    if (!raw) return;
    const parsed = JSON.parse(raw);
    if (Array.isArray(parsed)) {
      aiState.messages = parsed.slice(-20);
    }
  } catch {
    aiState.messages = [];
  }
}

function saveAiHistory(personaId) {
  if (!personaId) return;
  try {
    sessionStorage.setItem(
      getAiStorageKey(personaId),
      JSON.stringify(aiState.messages.slice(-20))
    );
  } catch {
    // Ignorar límite de sessionStorage
  }
}

function stripActuacionesMarker(text) {
  return String(text || '').replace(/<!--ACTUACIONES:[\s\S]*?-->/g, '').trim();
}

function getActiveProfileExpedientes() {
  if (!state.activePersonaId) return [];
  return getPersonaExpedientes().filter((item) => !item.archivado && !item.deleted);
}

function setAiContextOpen(open) {
  aiState.contextOpen = Boolean(open);
  if (aiContextTrigger) aiContextTrigger.setAttribute('aria-expanded', String(aiState.contextOpen));
  if (aiContextListbox) aiContextListbox.classList.toggle('hidden', !aiState.contextOpen);
  if (aiContextChevron) aiContextChevron.style.transform = aiState.contextOpen ? 'rotate(180deg)' : 'rotate(0deg)';
}

function refreshAiContextOptions() {
  if (!aiContextListbox || !aiContextLabel) return;
  const activeItems = getActiveProfileExpedientes();
  const prevId = aiState.focusedExpedienteId;
  const matched = prevId ? activeItems.find((item) => item.id === prevId) : null;
  aiState.focusedExpedienteId = matched ? matched.id : '';
  aiContextLabel.textContent = matched ? (matched.expediente || 'Sin número') : 'Todos los expedientes';

  const allSelected = !aiState.focusedExpedienteId;
  const options = [
    `<li role="option" data-value="" data-label="Todos los expedientes" aria-selected="${allSelected}" class="ai-context-option">
      <div class="ai-context-option-left">
        <span class="material-symbols-outlined" aria-hidden="true">folder_copy</span>
        <span class="ai-context-option-text">Todos los expedientes</span>
      </div>
      <span class="ai-context-option-check material-symbols-outlined${allSelected ? '' : ' hidden'}" aria-hidden="true">check</span>
    </li>`,
    ...activeItems.map((item) => {
      const selected = aiState.focusedExpedienteId === item.id;
      const label = item.expediente || 'Sin número';
      const detail = item.demandante || item.materia || '';
      const fullLabel = detail ? `${label} — ${detail}` : label;
      return `<li role="option" data-value="${escapeHtml(item.id)}" data-label="${escapeHtml(label)}" aria-selected="${selected}" class="ai-context-option">
        <div class="ai-context-option-left">
          <span class="material-symbols-outlined" aria-hidden="true">gavel</span>
          <span class="ai-context-option-text" title="${escapeHtml(fullLabel)}">${escapeHtml(fullLabel)}</span>
        </div>
        <span class="ai-context-option-check material-symbols-outlined${selected ? '' : ' hidden'}" aria-hidden="true">check</span>
      </li>`;
    })
  ];

  aiContextListbox.innerHTML = options.join('');
}

function serializeExpedienteSummary(item) {
  const resList = getEffectiveResoluciones(item);
  const escList = Array.isArray(item.escritos) ? item.escritos : [];
  return {
    expediente: item.expediente || '',
    especialidad: item.especialidad || '',
    materia: item.materia || '',
    demandante: item.demandante || '',
    demandado: item.demandado || '',
    juzgado_sala: item.juzgado_sala || '',
    especialista_legal: item.especialista_legal || '',
    ultima_resolucion: item.ultima_resolucion || '',
    fecha_ultima: item.fecha_ultima || '',
    revisado: Boolean(item.revisado),
    pendiente: Boolean(item.pendiente),
    grupo: item.grupo || '',
    notas: stripActuacionesMarker(item.notas),
    resoluciones_count: resList.length,
    ultimas_resoluciones: resList.slice(0, 3).map((r) => `${r.titulo}${r.fecha ? ` (${r.fecha})` : ''}`),
    escritos_count: escList.length,
    ultimos_escritos: escList.slice(0, 3).map((w) => `${w.titulo}${w.fecha ? ` (${w.fecha})` : ''}`)
  };
}

function formatCompactExpedienteLine(item, idx) {
  const resList = getEffectiveResoluciones(item);
  const escList = Array.isArray(item.escritos) ? item.escritos : [];
  const cleanNotas = stripActuacionesMarker(item.notas).replace(/\s+/g, ' ').slice(0, 120);
  const parts = [`#${idx + 1}`];
  parts.push(item.expediente || 'Sin número');
  if (item.especialidad) parts.push(item.especialidad);
  if (item.materia) parts.push(item.materia);
  if (item.demandante) parts.push(`DTE:${item.demandante}`);
  if (item.demandado) parts.push(`DDO:${item.demandado}`);
  if (item.juzgado_sala) parts.push(`Juz:${item.juzgado_sala}`);
  if (item.especialista_legal) parts.push(`EspLegal:${item.especialista_legal}`);
  if (item.ultima_resolucion) {
    parts.push(`UltRes:${item.ultima_resolucion}${item.fecha_ultima ? ` (${item.fecha_ultima})` : ''}`);
  } else if (item.fecha_ultima) {
    parts.push(`FechaUlt:${item.fecha_ultima}`);
  }
  parts.push(`Rev:${item.revisado ? 'Sí' : 'No'}`);
  parts.push(`Pend:${item.pendiente ? 'Sí' : 'No'}`);
  if (item.grupo) parts.push(`Grp:${item.grupo}`);
  if (resList.length) {
    const latestRes = resList[0]?.titulo ? ` (${resList[0].titulo})` : '';
    parts.push(`Res:${resList.length}${latestRes}`);
  }
  if (escList.length) {
    const latestEsc = escList[0]?.titulo ? ` (${escList[0].titulo})` : '';
    parts.push(`Esc:${escList.length}${latestEsc}`);
  }
  if (cleanNotas) parts.push(`Notas:${cleanNotas}`);
  return parts.join(' | ');
}

function buildAiContextPayload() {
  const MAX_AI_CHARS = 32000;
  const activeItems = getActiveProfileExpedientes();
  const focusedId = aiState.focusedExpedienteId;

  if (focusedId) {
    const target = activeItems.find((item) => item.id === focusedId);
    if (target) {
      const fullPayload = {
        ...serializeExpedienteSummary(target),
        telefono_demandante: target.telefono_demandante || '',
        patrocinado: target.patrocinado || '',
        fecha_revision: target.fecha_revision || '',
        resoluciones_detalle: getEffectiveResoluciones(target),
        escritos_detalle: Array.isArray(target.escritos) ? target.escritos : []
      };
      return JSON.stringify(fullPayload).slice(0, MAX_AI_CHARS);
    }
  }

  const espCounts = {};
  let pendientesCount = 0;
  let revisadosCount = 0;
  let incompletosCount = 0;

  activeItems.forEach((item) => {
    const esp = item.especialidad || 'Otros';
    espCounts[esp] = (espCounts[esp] || 0) + 1;
    if (item.pendiente) pendientesCount += 1;
    if (item.revisado) revisadosCount += 1;
    if (getCompletenessScore(item) < 100) incompletosCount += 1;
  });

  const sinRevisarCount = activeItems.length - revisadosCount;
  const visibleGrupos = getGruposForPersona(state.grupos, state.activePersonaId);
  const sectionCounts = {};
  visibleGrupos.forEach((grupo) => {
    sectionCounts[grupo] = activeItems.filter((item) => matchesGrupoSection(item, grupo)).length;
  });

  const summaryLines = [
    `RESUMEN EXACTO (${activeItems.length} expedientes activos):`,
    `- Por especialidad: ${Object.entries(espCounts).map(([k, v]) => `${k}: ${v}`).join(', ') || 'ninguno'}`,
    `- Estado: Pendientes: ${pendientesCount}, Revisados: ${revisadosCount}, Sin revisar: ${sinRevisarCount}, Incompletos: ${incompletosCount}`,
    visibleGrupos.length
      ? `- Por sección: ${Object.entries(sectionCounts).map(([k, v]) => `${k}: ${v}`).join(', ')}`
      : null,
    '',
    'LISTADO DE EXPEDIENTES:'
  ].filter((line) => line !== null);

  let result = summaryLines.join('\n');
  let omitted = 0;
  const reserveFooter = 110;

  for (let i = 0; i < activeItems.length; i += 1) {
    const line = formatCompactExpedienteLine(activeItems[i], i);
    if (result.length + 1 + line.length + reserveFooter > MAX_AI_CHARS) {
      omitted = activeItems.length - i;
      break;
    }
    result += `\n${line}`;
  }

  if (omitted > 0) {
    result += `\n[Nota: se omitieron ${omitted} registros por límite de tamaño; el resumen superior refleja el total exacto.]`;
  }

  return result;
}

function formatAiMessageHtml(rawText) {
  const escaped = escapeHtml(String(rawText || ''));
  const lines = escaped.split(/\r?\n/);
  const blocks = [];
  let listItems = [];

  const flushList = () => {
    if (listItems.length) {
      blocks.push(`<ul>${listItems.join('')}</ul>`);
      listItems = [];
    }
  };

  for (const line of lines) {
    const withBold = line.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>');
    const bulletMatch = withBold.match(/^\s*[-*•]\s+(.*)$/);
    if (bulletMatch) {
      listItems.push(`<li>${bulletMatch[1]}</li>`);
    } else {
      flushList();
      if (withBold.trim()) {
        blocks.push(`<p>${withBold}</p>`);
      }
    }
  }
  flushList();

  return blocks.join('') || `<p>${escaped}</p>`;
}

function syncAiSendDisabled() {
  if (!btnAiSend || !aiInput) return;
  const hasText = Boolean(aiInput.value.trim());
  btnAiSend.disabled = aiState.loading || !hasText;
}

function renderAiMessages() {
  if (!aiMessages) return;

  if (!aiState.messages.length && !aiState.loading) {
    aiMessages.innerHTML = `
      <div class="ai-empty-state">
        <div class="ai-hero-greeting">
          <svg width="36" height="36" viewBox="0 0 28 28" fill="none" aria-hidden="true">
            <defs>
              <linearGradient id="gemini-grad-hero" x1="2" y1="2" x2="26" y2="26" gradientUnits="userSpaceOnUse">
                <stop offset="0%" stop-color="#EA4335"></stop>
                <stop offset="32%" stop-color="#FBBC04"></stop>
                <stop offset="65%" stop-color="#34A853"></stop>
                <stop offset="100%" stop-color="#4285F4"></stop>
              </linearGradient>
              <radialGradient id="gemini-blue-hero" cx="80%" cy="25%" r="65%">
                <stop offset="0%" stop-color="#4285F4"></stop>
                <stop offset="100%" stop-color="#4285F4" stop-opacity="0"></stop>
              </radialGradient>
            </defs>
            <path d="M14 0C14 7.732 7.732 14 0 14C7.732 14 14 20.268 14 28C14 20.268 20.268 14 28 14C20.268 14 14 7.732 14 0Z" fill="url(#gemini-grad-hero)"></path>
            <path d="M14 0C14 7.732 7.732 14 0 14C7.732 14 14 20.268 14 28C14 20.268 20.268 14 28 14C20.268 14 14 7.732 14 0Z" fill="url(#gemini-blue-hero)"></path>
          </svg>
          <h3>¿En qué te ayudo hoy?</h3>
        </div>
        <div class="ai-quick-list">
          ${AI_QUICK_PROMPTS.map(
            (prompt) =>
              `<button type="button" class="ai-quick-btn" data-ai-quick="${escapeHtml(prompt)}">${escapeHtml(prompt)}</button>`
          ).join('')}
        </div>
      </div>
    `;
    syncAiSendDisabled();
    return;
  }

  const msgsHtml = aiState.messages
    .map((msg, idx) => {
      if (msg.role === 'user') {
        return `
          <div class="ai-msg ai-msg-user">
            <div class="ai-msg-bubble">${escapeHtml(msg.text)}</div>
          </div>
        `;
      }
      if (msg.role === 'error') {
        return `
          <div class="ai-msg ai-msg-error">
            <div class="ai-msg-bubble">${escapeHtml(msg.text)}</div>
          </div>
        `;
      }

      const targetExpId = aiState.focusedExpedienteId || msg.focusedExpedienteId || '';
      const targetExists =
        targetExpId && getActiveProfileExpedientes().some((item) => item.id === targetExpId);
      const canSaveEscrito = state.editorMode && targetExists;

      return `
        <div class="ai-msg ai-msg-model">
          <div class="ai-msg-bubble">${formatAiMessageHtml(msg.text)}</div>
          <div class="ai-msg-actions">
            <button type="button" class="ai-action-btn" data-ai-copy="${idx}">
              <span class="material-symbols-outlined" aria-hidden="true">content_copy</span>
              <span>Copiar</span>
            </button>
            ${
              canSaveEscrito
                ? `<button type="button" class="ai-action-btn" data-ai-save-escrito="${idx}" data-ai-exp-id="${escapeHtml(targetExpId)}">
                     <span class="material-symbols-outlined" aria-hidden="true">post_add</span>
                     <span>Guardar en Escritos</span>
                   </button>`
                : ''
            }
          </div>
        </div>
      `;
    })
    .join('');

  const typingHtml = aiState.loading
    ? `<div class="ai-typing"><span>Analizando</span><span class="ai-typing-dots"><span></span><span></span><span></span></span></div>`
    : '';

  aiMessages.innerHTML = msgsHtml + typingHtml;
  aiMessages.scrollTop = aiMessages.scrollHeight;
  syncAiSendDisabled();
}

function openAiPanel() {
  if (!aiPanel || !state.activePersonaId) return;
  aiState.open = true;
  refreshAiContextOptions();
  renderAiMessages();
  aiPanel.classList.remove('hidden');
  if (aiFab) aiFab.setAttribute('aria-expanded', 'true');
  if (aiFabIconOpen) aiFabIconOpen.classList.add('hidden');
  if (aiFabIconClose) aiFabIconClose.classList.remove('hidden');
  setTimeout(() => {
    if (aiInput) aiInput.focus();
  }, 20);
}

function closeAiPanel() {
  if (!aiPanel) return;
  setAiContextOpen(false);
  aiState.open = false;
  aiPanel.classList.add('hidden');
  if (aiFab) aiFab.setAttribute('aria-expanded', 'false');
  if (aiFabIconOpen) aiFabIconOpen.classList.remove('hidden');
  if (aiFabIconClose) aiFabIconClose.classList.add('hidden');
}

function detectAiPromptMode(text) {
  return /\b(whatsapp|mensaje corto|mensaje breve|extrae.*sinoe|sinoe)\b/i.test(text)
    ? 'lite'
    : 'default';
}

async function submitAiPrompt(rawText) {
  const promptText = String(rawText || '').trim();
  if (!promptText || aiState.loading || !state.activePersonaId) return;

  const focusedId = aiState.focusedExpedienteId;
  aiState.messages.push({ role: 'user', text: promptText });
  saveAiHistory(state.activePersonaId);

  if (aiInput) {
    aiInput.value = '';
    aiInput.style.height = 'auto';
  }

  aiState.loading = true;
  renderAiMessages();

  const conversationForApi = aiState.messages
    .filter((m) => m.role === 'user' || m.role === 'model')
    .slice(-10)
    .map((m) => ({ role: m.role, text: m.text }));

  try {
    const context = buildAiContextPayload();
    const mode = detectAiPromptMode(promptText);
    const res = await sendAiChat({ messages: conversationForApi, context, mode });
    aiState.messages.push({
      role: 'model',
      text: res.reply,
      focusedExpedienteId: focusedId
    });
    saveAiHistory(state.activePersonaId);
  } catch (err) {
    aiState.messages.push({
      role: 'error',
      text: err instanceof Error ? err.message : 'No se pudo obtener respuesta de la IA.'
    });
    saveAiHistory(state.activePersonaId);
  } finally {
    aiState.loading = false;
    renderAiMessages();
  }
}

async function saveAiDraftToEscritos(msgIndex, expedienteId) {
  if (!state.editorMode) {
    showToast('Activa el Modo Editor para guardar en Escritos.', 'error');
    return;
  }
  const msg = aiState.messages[msgIndex];
  if (!msg || msg.role !== 'model') return;

  const idx = state.expedientes.findIndex((item) => item.id === expedienteId && !item.deleted);
  if (idx === -1) {
    showToast('No se encontró el expediente seleccionado.', 'error');
    return;
  }

  const target = state.expedientes[idx];
  const today = getTodayFormatted();
  const currentEscritos = Array.isArray(target.escritos) ? [...target.escritos] : [];
  currentEscritos.unshift({
    id: generateId(),
    titulo: `Borrador IA — ${today}`,
    fecha: today,
    sumilla: msg.text
  });

  const updated = {
    ...target,
    escritos: currentEscritos
  };

  state.expedientes[idx] = updated;
  onWorkspaceChanged();

  try {
    const res = await updateExpediente(updated);
    state.expedientes = getCachedExpedientes();
    onWorkspaceChanged();
    onApplySyncFeedback(res, 'Borrador guardado en Escritos');
  } catch (err) {
    showToast(err instanceof Error ? err.message : 'No se pudo guardar el borrador.', 'error');
  }
}


export { aiState, closeAiPanel, loadAiHistory, openAiPanel, refreshAiContextOptions, renderAiMessages };

export function bindAiEvents({ refreshWorkspace, applySyncFeedback } = {}) {
  if (typeof refreshWorkspace === 'function') onWorkspaceChanged = refreshWorkspace;
  if (typeof applySyncFeedback === 'function') onApplySyncFeedback = applySyncFeedback;
  // Asistente IA Flotante
  if (aiFab) {
    aiFab.addEventListener('click', () => {
      if (aiState.open) {
        closeAiPanel();
      } else {
        openAiPanel();
      }
    });
  }

  if (btnAiClose) {
    btnAiClose.addEventListener('click', () => closeAiPanel());
  }

  if (btnAiClear) {
    btnAiClear.addEventListener('click', () => {
      if (!state.activePersonaId || aiState.loading) return;
      aiState.messages = [];
      saveAiHistory(state.activePersonaId);
      renderAiMessages();
    });
  }

  if (aiContextTrigger) {
    aiContextTrigger.addEventListener('click', (e) => {
      e.stopPropagation();
      setAiContextOpen(!aiState.contextOpen);
    });
  }

  if (btnAiAttach) {
    btnAiAttach.addEventListener('click', (e) => {
      e.stopPropagation();
      setAiContextOpen(!aiState.contextOpen);
    });
  }

  if (aiContextListbox) {
    aiContextListbox.addEventListener('click', (e) => {
      const opt = e.target.closest('[role="option"]');
      if (!opt) return;
      aiState.focusedExpedienteId = String(opt.dataset.value || '');
      refreshAiContextOptions();
      setAiContextOpen(false);
      if (aiState.open) {
        renderAiMessages();
      }
    });
  }

  document.addEventListener('click', (e) => {
    if (aiState.contextOpen && aiContextDropdown && !aiContextDropdown.contains(e.target) && e.target !== btnAiAttach) {
      setAiContextOpen(false);
    }
  });

  if (aiInput) {
    aiInput.addEventListener('input', () => {
      aiInput.style.height = 'auto';
      aiInput.style.height = `${Math.min(aiInput.scrollHeight, 104)}px`;
      syncAiSendDisabled();
    });

    aiInput.addEventListener('keydown', (e) => {
      if (e.key === 'Enter' && !e.shiftKey) {
        e.preventDefault();
        if (!aiState.loading && aiInput.value.trim()) {
          submitAiPrompt(aiInput.value);
        }
      }
    });
  }

  if (aiChatForm) {
    aiChatForm.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!aiState.loading && aiInput && aiInput.value.trim()) {
        submitAiPrompt(aiInput.value);
      }
    });
  }

  if (aiMessages) {
    aiMessages.addEventListener('click', async (e) => {
      const quickBtn = e.target.closest('[data-ai-quick]');
      if (quickBtn) {
        submitAiPrompt(quickBtn.dataset.aiQuick);
        return;
      }

      const copyBtn = e.target.closest('[data-ai-copy]');
      if (copyBtn) {
        const msg = aiState.messages[Number(copyBtn.dataset.aiCopy)];
        if (msg?.text) {
          try {
            await navigator.clipboard.writeText(msg.text);
            showToast('Respuesta copiada');
          } catch {
            showToast('No se pudo copiar al portapapeles.', 'error');
          }
        }
        return;
      }

      const saveBtn = e.target.closest('[data-ai-save-escrito]');
      if (saveBtn) {
        saveBtn.disabled = true;
        try {
          await saveAiDraftToEscritos(
            Number(saveBtn.dataset.aiSaveEscrito),
            saveBtn.dataset.aiExpId
          );
        } finally {
          saveBtn.disabled = false;
        }
      }
    });
  }

}
