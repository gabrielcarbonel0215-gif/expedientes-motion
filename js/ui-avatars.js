import { buildWhatsAppUrl, ESPECIALIDADES, escapeHtml, getCompletenessScore, getEspecialidadMeta, matchesGrupoSection } from './utils.js';
import { refreshIcons } from './motion.js';
import { getInlineIcon } from './icons.js';

export const MATERIAL_TO_LUCIDE = {
  pets: 'paw-print',
  balance: 'scale',
  work: 'briefcase',
  folder: 'folder',
  account_balance: 'landmark',
  description: 'file-text',
  search: 'search',
  edit: 'pencil',
  article: 'file-spreadsheet',
  bar_chart: 'bar-chart-3',
  push_pin: 'pin',
  auto_awesome: 'sparkles',
  local_fire_department: 'flame',
  diamond: 'gem',
  track_changes: 'target',
  emoji_events: 'trophy',
  rocket_launch: 'rocket',
  lightbulb: 'lightbulb'
};

export function getLucideIconName(iconId) {
  const key = String(iconId || '').trim();
  return MATERIAL_TO_LUCIDE[key] || key || 'paw-print';
}

export const AVATAR_PASTEL_SWATCHES = [
  { id: 'pastel-sky', label: 'Azul cielo', css: '#DCE9FF', textColor: '#191B23' },
  { id: 'pastel-slate', label: 'Gris pizarra', css: '#E2E5EC', textColor: '#191B23' },
  { id: 'pastel-mint', label: 'Verde menta', css: '#D7F2E3', textColor: '#191B23' },
  { id: 'pastel-rose', label: 'Rosa coral', css: '#FFE0DC', textColor: '#191B23' },
  { id: 'pastel-lavender', label: 'Lavanda', css: '#EBDFFF', textColor: '#191B23' },
  { id: 'pastel-amber', label: 'Ámbar suave', css: '#FFEBC6', textColor: '#191B23' },
  { id: 'pastel-blush', label: 'Rubor pastel', css: '#FFDDF0', textColor: '#191B23' },
  { id: 'pastel-aqua', label: 'Agua marina', css: '#D4F0F7', textColor: '#191B23' }
];

export const AVATAR_GRADIENTS = [
  { id: 'apple-blue', label: 'Azul clásico', css: 'linear-gradient(135deg, #007AFF 0%, #0A58CA 100%)', textColor: '#ffffff' },
  { id: 'graphite', label: 'Grafito', css: 'linear-gradient(135deg, #8E8E93 0%, #48484A 100%)', textColor: '#ffffff' },
  { id: 'emerald', label: 'Esmeralda', css: 'linear-gradient(135deg, #34C759 0%, #1E8E3E 100%)', textColor: '#ffffff' },
  { id: 'coral', label: 'Coral', css: 'linear-gradient(135deg, #FF6961 0%, #E03E36 100%)', textColor: '#ffffff' },
  { id: 'lavender', label: 'Lavanda', css: 'linear-gradient(135deg, #AF52DE 0%, #7B2CBF 100%)', textColor: '#ffffff' },
  { id: 'amber', label: 'Ámbar', css: 'linear-gradient(135deg, #FF9F0A 0%, #D97706 100%)', textColor: '#ffffff' },
  { id: 'pastel-pink', label: 'Rosa pastel', css: 'linear-gradient(135deg, #FF85A1 0%, #E0527B 100%)', textColor: '#ffffff' },
  { id: 'sky', label: 'Cielo', css: 'linear-gradient(135deg, #5AC8FA 0%, #0077B6 100%)', textColor: '#ffffff' }
];

export const AVATAR_ICONS = [
  { id: 'pets', label: 'Mascota' },
  { id: 'balance', label: 'Balanza' },
  { id: 'work', label: 'Maletín' },
  { id: 'folder', label: 'Carpeta' },
  { id: 'account_balance', label: 'Institución' },
  { id: 'description', label: 'Documento' },
  { id: 'search', label: 'Lupa' },
  { id: 'edit', label: 'Lápiz' },
  { id: 'article', label: 'Artículo' },
  { id: 'bar_chart', label: 'Gráfica' },
  { id: 'push_pin', label: 'Pin' },
  { id: 'auto_awesome', label: 'Estrellas' },
  { id: 'local_fire_department', label: 'Fuego' },
  { id: 'diamond', label: 'Diamante' },
  { id: 'track_changes', label: 'Objetivo' },
  { id: 'emoji_events', label: 'Trofeo' },
  { id: 'rocket_launch', label: 'Cohete' },
  { id: 'lightbulb', label: 'Idea' }
];

export const AVATAR_EMOJIS = [];

export function getAvatarBgMeta(bgId) {
  return (
    AVATAR_PASTEL_SWATCHES.find((g) => g.id === bgId) ||
    AVATAR_GRADIENTS.find((g) => g.id === bgId) ||
    AVATAR_PASTEL_SWATCHES[1]
  );
}

export function getAvatarGradientCss(bgId) {
  return getAvatarBgMeta(bgId).css;
}

export function parseAvatarConfig(avatarStr) {
  const raw = typeof avatarStr === 'string' ? avatarStr.trim() : '';
  if (!raw) return { type: 'default' };
  if (raw.startsWith('data:image/')) {
    return { type: 'photo', src: raw };
  }
  try {
    const parsed = JSON.parse(raw);
    if (parsed && parsed.type === 'monogram') {
      return {
        type: 'monogram',
        text: typeof parsed.text === 'string' ? parsed.text.trim().slice(0, 2).toUpperCase() : '',
        bg: parsed.bg || 'pastel-slate'
      };
    }
    if (parsed && parsed.type === 'icon') {
      return {
        type: 'icon',
        icon: String(parsed.icon || 'pets').trim() || 'pets',
        bg: parsed.bg || 'pastel-slate'
      };
    }
    if (parsed && parsed.type === 'emoji') {
      return { type: 'emoji', emoji: String(parsed.emoji || '⚖️').trim() || '⚖️', bg: parsed.bg || 'pastel-slate' };
    }
  } catch {
    // Ignore invalid JSON
  }
  return { type: 'default' };
}

export function applyAvatarToElement(el, persona, avatarOverride = undefined) {
  if (!el) return;
  const fallbackInitial = (persona?.nombre || 'G').trim().charAt(0).toUpperCase() || 'G';
  const raw = avatarOverride !== undefined ? avatarOverride : (persona?.avatar || '');
  const cfg = parseAvatarConfig(raw);

  el.classList.remove('has-photo', 'has-emoji', 'has-monogram', 'has-icon');
  el.style.background = '';
  el.style.color = '';

  if (cfg.type === 'photo') {
    el.classList.add('has-photo');
    el.innerHTML = `<img class="avatar-img" src="${escapeHtml(cfg.src)}" alt="" loading="lazy" decoding="async" width="56" height="56" />`;
  } else if (cfg.type === 'monogram') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    el.classList.add('has-monogram');
    el.style.background = bgMeta.css;
    el.style.color = bgMeta.textColor;
    el.textContent = cfg.text || fallbackInitial;
  } else if (cfg.type === 'icon') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    el.classList.add('has-icon');
    el.style.background = bgMeta.css;
    el.style.color = bgMeta.textColor;
    el.innerHTML = `<i data-lucide="${escapeHtml(getLucideIconName(cfg.icon))}" aria-hidden="true"></i>`;
  } else if (cfg.type === 'emoji') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    el.classList.add('has-emoji');
    el.style.background = bgMeta.css;
    el.style.color = bgMeta.textColor;
    el.innerHTML = `<span class="avatar-emoji">${escapeHtml(cfg.emoji)}</span>`;
  } else {
    el.textContent = fallbackInitial;
  }
  if (cfg.type === 'icon') {
    refreshIcons(el);
  }
}

function renderPersonaAvatarMarkup(persona) {
  const fallbackInitial = (persona?.nombre || 'G').trim().charAt(0).toUpperCase() || 'G';
  const cfg = parseAvatarConfig(persona?.avatar || '');
  if (cfg.type === 'photo') {
    return `<div class="persona-avatar has-photo"><img class="avatar-img" src="${escapeHtml(cfg.src)}" alt="" loading="lazy" decoding="async" width="56" height="56" /></div>`;
  }
  if (cfg.type === 'monogram') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    return `<div class="persona-avatar has-monogram" style="background:${escapeHtml(bgMeta.css)};color:${escapeHtml(bgMeta.textColor)}">${escapeHtml(cfg.text || fallbackInitial)}</div>`;
  }
  if (cfg.type === 'icon') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    return `<div class="persona-avatar has-icon" style="background:${escapeHtml(bgMeta.css)};color:${escapeHtml(bgMeta.textColor)}"><i data-lucide="${escapeHtml(getLucideIconName(cfg.icon))}" aria-hidden="true"></i></div>`;
  }
  if (cfg.type === 'emoji') {
    const bgMeta = getAvatarBgMeta(cfg.bg);
    return `<div class="persona-avatar has-emoji" style="background:${escapeHtml(bgMeta.css)};color:${escapeHtml(bgMeta.textColor)}"><span class="avatar-emoji">${escapeHtml(cfg.emoji)}</span></div>`;
  }
  return `<div class="persona-avatar">${escapeHtml(fallbackInitial)}</div>`;
}

const PERSONA_DISPLAY_PRIORITY = {
  gabriel: 0,
  adriana: 1
};

function getPersonaSortRank(persona) {
  const key = String(persona?.id || persona?.nombre || '').trim().toLowerCase();
  return Object.prototype.hasOwnProperty.call(PERSONA_DISPLAY_PRIORITY, key)
    ? PERSONA_DISPLAY_PRIORITY[key]
    : 2;
}

export function renderPersonasGrid(personas, allExpedientes) {
  const grid = document.getElementById('personasGrid');
  const orderedPersonas = [...personas].sort((a, b) => getPersonaSortRank(a) - getPersonaSortRank(b));
  const cardsHtml = orderedPersonas
    .map((p, idx) => {
      const count = allExpedientes.filter((e) => e.encargado === p.id && !e.archivado).length;
      const label = count === 1 ? '1 expediente' : `${count} expedientes`;
      const indexLabel = String(idx + 1).padStart(2, '0');

      return `
        <article class="persona-card" tabindex="0" data-persona-id="${escapeHtml(p.id)}" data-magnetic="card">
          <div class="card-spotlight" aria-hidden="true"></div>
            <button
            type="button"
            class="btn-delete-persona"
            data-action="delete-persona"
            data-persona-id="${escapeHtml(p.id)}"
            data-persona-name="${escapeHtml(p.nombre)}"
            title="Eliminar perfil"
            aria-label="Eliminar perfil de ${escapeHtml(p.nombre)}"
          >
            ${getInlineIcon('trash-2')}
          </button>
          <div class="persona-card-top">
            <div class="persona-avatar-wrap">
              <div class="avatar-orbit" aria-hidden="true"></div>
              ${renderPersonaAvatarMarkup(p)}
              <button
                type="button"
                class="btn-edit-avatar"
                data-action="edit-avatar"
                data-persona-id="${escapeHtml(p.id)}"
                data-persona-name="${escapeHtml(p.nombre)}"
                title="Personalizar avatar"
                aria-label="Personalizar avatar de ${escapeHtml(p.nombre)}"
              >
                ${getInlineIcon('pencil')}
              </button>
            </div>
            <span class="persona-index">${indexLabel}</span>
          </div>
          <div class="persona-meta-stack">
            <div class="persona-name-col">
              <div class="persona-name-row">
                <h2 class="persona-name">${escapeHtml(p.nombre)}</h2>
              </div>
              <span class="persona-count-pill">${label}</span>
            </div>
            <span class="persona-arrow" aria-hidden="true">
              ${getInlineIcon('arrow-up-right')}
            </span>
          </div>
        </article>
      `;
    })
    .join('');

  const addCardHtml = `
    <button type="button" class="persona-card persona-card-add" id="btnOpenAddPersona" data-magnetic="card">
      <div class="card-spotlight" aria-hidden="true"></div>
      <span class="persona-add-icon" aria-hidden="true">
        ${getInlineIcon('user-plus')}
      </span>
      <span class="persona-add-copy">
        <span class="persona-add-title">Agregar persona</span>
        <span class="persona-add-subtitle">Crea un nuevo perfil para el equipo</span>
      </span>
    </button>
  `;

  grid.innerHTML = cardsHtml + addCardHtml;
  if (orderedPersonas.some((p) => parseAvatarConfig(p?.avatar || '').type === 'icon')) {
    refreshIcons(grid);
  }
}
