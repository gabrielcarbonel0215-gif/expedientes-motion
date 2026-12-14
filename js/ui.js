import {
  ESPECIALIDADES,
  buildWhatsAppUrl,
  escapeHtml,
  getCompletenessScore,
  getEspecialidadMeta,
  matchesGrupoSection
} from './utils.js';
import { animateKpiValue } from './motion.js';
import { getEffectiveResoluciones } from './ui-modals.js';
import { getInlineIcon } from './icons.js';

export {
  AVATAR_EMOJIS,
  AVATAR_GRADIENTS,
  AVATAR_ICONS,
  AVATAR_PASTEL_SWATCHES,
  MATERIAL_TO_LUCIDE,
  applyAvatarToElement,
  getAvatarBgMeta,
  getAvatarGradientCss,
  getLucideIconName,
  parseAvatarConfig,
  renderPersonasGrid
} from './ui-avatars.js';

export {
  getEffectiveResoluciones,
  renderActuacionesModalList,
  renderDuplicatesModal,
  showToast
} from './ui-modals.js';

const SIDEBAR_ICONS = {
  Todas: getInlineIcon('layers', 'sidebar-nav-icon'),
  Laboral: getInlineIcon('briefcase', 'sidebar-nav-icon'),
  Civil: getInlineIcon('scale', 'sidebar-nav-icon'),
  Familia: getInlineIcon('users', 'sidebar-nav-icon'),
  Penal: getInlineIcon('shield', 'sidebar-nav-icon'),
  'Contencioso Adm.': getInlineIcon('landmark', 'sidebar-nav-icon'),
  Constitucional: getInlineIcon('book-open', 'sidebar-nav-icon'),
  Otros: getInlineIcon('folder', 'sidebar-nav-icon'),
  Tag: getInlineIcon('tag', 'sidebar-nav-icon'),
  FolderPlus: getInlineIcon('folder-plus', 'sidebar-nav-icon'),
  Archivados: getInlineIcon('archive', 'sidebar-nav-icon')
};

const ICON_COPY = getInlineIcon('copy');
const ICON_WHATSAPP = getInlineIcon('message-circle');
const ICON_ARCHIVE_RESTORE = getInlineIcon('archive-restore');
const ICON_FILE_TEXT = getInlineIcon('file-text');
const ICON_FILE_PEN = getInlineIcon('file-pen-line');
const ICON_PENCIL = getInlineIcon('pencil');

const EXPEDIENTES_BATCH_SIZE = 25;
let currentListItems = [];
let currentListOptions = { isReadOnly: true, isCompact: false };
let renderedCount = 0;
let listSentinelObserver = null;

function renderSidebarCount(count) {
  return count > 0
    ? `<span class="sidebar-pill">${count}</span>`
    : `<span class="sidebar-count-zero">0</span>`;
}

export function renderSidebar(
  personaExpedientes,
  activeEspecialidad,
  { grupos = [], activeGrupo = null } = {}
) {
  const nav = document.getElementById('sidebarNav');
  const activeItems = personaExpedientes.filter((item) => !item.archivado);
  const archivedCount = personaExpedientes.filter((item) => item.archivado).length;
  const total = activeItems.length;

  const counts = {};
  ESPECIALIDADES.forEach((esp) => {
    counts[esp.name] = 0;
  });
  activeItems.forEach((item) => {
    const key = counts[item.especialidad] !== undefined ? item.especialidad : 'Otros';
    counts[key] += 1;
  });

  const isAllActive = !activeGrupo && activeEspecialidad === 'Todas';
  const allItemHtml = `
    <button type="button" class="sidebar-item ${isAllActive ? 'active' : ''}" data-especialidad="Todas">
      <span class="sidebar-item-left">
        ${SIDEBAR_ICONS.Todas}
        <span class="sidebar-label">Todas</span>
      </span>
      ${renderSidebarCount(total)}
    </button>
  `;

  const espItemsHtml = ESPECIALIDADES.filter((esp) => esp.name !== 'Otros' || counts['Otros'] > 0)
    .map((esp) => {
      const count = counts[esp.name];
      const isActive = !activeGrupo && activeEspecialidad === esp.name;
      const mutedClass = count === 0 && !isActive ? ' muted' : '';
      const iconSvg = SIDEBAR_ICONS[esp.name] || SIDEBAR_ICONS.Otros;
      return `
        <button type="button" class="sidebar-item${isActive ? ' active' : ''}${mutedClass}" data-especialidad="${escapeHtml(esp.name)}" title="${escapeHtml(esp.name)}">
          <span class="sidebar-item-left">
            ${iconSvg}
            <span class="sidebar-label">${escapeHtml(esp.name)}</span>
          </span>
          ${renderSidebarCount(count)}
        </button>
      `;
    })
    .join('');

  const gruposItemsHtml = (grupos || [])
    .map((grupo) => {
      const count = activeItems.filter((item) => matchesGrupoSection(item, grupo)).length;
      const isActive = activeGrupo && activeGrupo.toLowerCase() === grupo.toLowerCase();
      const mutedClass = count === 0 && !isActive ? ' muted' : '';
      const isCarpeta = grupo.toLowerCase().includes('carpeta') || grupo.toLowerCase().includes('fiscal');
      const iconSvg = isCarpeta ? SIDEBAR_ICONS.FolderPlus : SIDEBAR_ICONS.Tag;
      return `
        <button type="button" class="sidebar-item${isActive ? ' active' : ''}${mutedClass}" data-grupo="${escapeHtml(grupo)}" title="${escapeHtml(grupo)}">
          <span class="sidebar-item-left">
            ${iconSvg}
            <span class="sidebar-label">${escapeHtml(grupo)}</span>
          </span>
          ${renderSidebarCount(count)}
        </button>
      `;
    })
    .join('');

  const seccionesHtml = `
    <div class="sidebar-divider" role="separator"></div>
    <div class="sidebar-heading-row">
      <span class="sidebar-heading-inline">Secciones</span>
      <button type="button" class="btn-sidebar-add" id="btnAddGrupo" title="Agregar sección o carpeta" aria-label="Agregar sección o carpeta">+</button>
    </div>
    ${gruposItemsHtml}
  `;

  const isArchActive = !activeGrupo && activeEspecialidad === 'Archivados';
  const archMuted = archivedCount === 0 && !isArchActive ? ' muted' : '';
  const archiveHtml = `
    <div class="sidebar-divider" role="separator"></div>
    <button type="button" class="sidebar-item sidebar-item-archive${isArchActive ? ' active' : ''}${archMuted}" data-especialidad="Archivados">
      <span class="sidebar-item-left">
        ${SIDEBAR_ICONS.Archivados}
        <span class="sidebar-label">Archivados</span>
      </span>
      ${renderSidebarCount(archivedCount)}
    </button>
  `;

  nav.innerHTML = allItemHtml + espItemsHtml + seccionesHtml + archiveHtml;
}

function renderPhoneActions(phone) {
  if (!phone) return '';
  const safePhone = escapeHtml(phone);
  const waUrl = buildWhatsAppUrl(phone);

  return `
    <div class="phone-actions">
      <button type="button" class="phone-chip" data-action="copy-phone" data-phone="${safePhone}" title="Copiar teléfono">
        ${ICON_COPY}
        <span>${safePhone}</span>
      </button>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="phone-chip phone-chip-wa" data-action="whatsapp" title="Abrir WhatsApp">
        ${ICON_WHATSAPP}
        <span>WA</span>
      </a>
    </div>
  `;
}

function renderSpecialtyChip(especialidad) {
  const meta = getEspecialidadMeta(especialidad);
  return `
    <span class="specialty-chip">${escapeHtml(meta.name)}</span>
  `;
}

function renderFechaRevision(fecha) {
  if (!fecha) {
    return '<span class="date-pill-empty">—</span>';
  }
  return `<span class="date-pill">${escapeHtml(fecha)}</span>`;
}

function renderPendienteBadge(item, isReadOnly = false) {
  const cls = item.pendiente ? 'is-active' : 'is-inactive';
  const label = item.pendiente ? 'Pendiente' : 'Al día';
  const disabledAttr = isReadOnly ? 'disabled aria-disabled="true"' : '';
  const titleText = isReadOnly ? 'Modo Lectura' : 'Clic para cambiar estado Pendiente';
  return `
    <button type="button" class="badge-pendiente ${cls}" data-action="toggle-pendiente" data-id="${escapeHtml(item.id)}" title="${titleText}" ${disabledAttr}>
      <span class="status-dot" aria-hidden="true"></span>
      <span>${label}</span>
    </button>
  `;
}

function renderRevisadoSwitch(item, isReadOnly = false) {
  const checked = item.revisado ? 'checked' : '';
  const disabledAttr = isReadOnly ? 'disabled' : '';
  const lockedCls = isReadOnly ? 'is-locked' : '';
  const titleText = isReadOnly ? 'Modo Lectura' : 'Marcar como revisado';
  return `
    <label class="ios-switch ${lockedCls}" data-action="switch-wrapper" title="${titleText}">
      <input type="checkbox" data-action="toggle-revisado" data-id="${escapeHtml(item.id)}" ${checked} ${disabledAttr} />
      <span class="ios-slider"></span>
    </label>
  `;
}

export function renderKpis(scopedItems) {
  const total = scopedItems.length;
  const pendientes = scopedItems.filter((i) => i.pendiente).length;
  const revisados = scopedItems.filter((i) => i.revisado).length;
  const sinRevisar = total - revisados;

  animateKpiValue(document.getElementById('kpiTotal'), total);
  animateKpiValue(document.getElementById('kpiPendientes'), pendientes);
  animateKpiValue(document.getElementById('kpiRevisados'), revisados);
  animateKpiValue(document.getElementById('kpiSinRevisar'), sinRevisar);
}

function renderParteName(name, isPatrocinado, secondaryClass = '', copyLabel = '') {
  const clean = String(name || '').trim();
  const safeName = escapeHtml(clean || '—');
  const copyAttrs = clean
    ? ` data-copy="${escapeHtml(clean)}"${copyLabel ? ` data-copy-label="${escapeHtml(copyLabel)}"` : ''} title="Clic para copiar"`
    : '';
  const copyCls = clean ? ' copyable-field' : '';
  if (isPatrocinado && clean) {
    return `<span class="patrocinado-badge${copyCls}"${copyAttrs}>${safeName}</span>`;
  }
  const cls = [secondaryClass, copyCls.trim()].filter(Boolean).join(' ');
  return cls ? `<span class="${cls}"${copyAttrs}>${safeName}</span>` : `<span${copyAttrs}>${safeName}</span>`;
}

function renderUnarchiveButton(item) {
  return `
    <button type="button" class="btn-unarchive" data-action="unarchive" data-id="${escapeHtml(item.id)}" title="Sacar de archivados">
      ${ICON_ARCHIVE_RESTORE}
      <span>Desarchivar</span>
    </button>
  `;
}

function renderActuacionesCell(item) {
  const id = escapeHtml(item.id);
  const resList = getEffectiveResoluciones(item);
  const escList = Array.isArray(item.escritos) ? item.escritos : [];

  const latestRes = resList[0];
  const latestEsc = escList[0];

  const resTitle = latestRes
    ? `Resoluciones (${resList.length}) · Última: ${latestRes.titulo}${latestRes.fecha ? ` (${latestRes.fecha})` : ''}`
    : 'Abrir lista de resoluciones';
  const escTitle = latestEsc
    ? `Escritos (${escList.length}) · Último: ${latestEsc.titulo}${latestEsc.fecha ? ` (${latestEsc.fecha})` : ''}`
    : 'Abrir lista de escritos';

  return `
    <div class="actuaciones-stack">
      <button type="button" class="actuacion-chip is-resoluciones${resList.length ? ' has-items' : ''}" data-action="open-actuaciones" data-tab="resoluciones" data-id="${id}" title="${escapeHtml(resTitle)}">
        <span class="actuacion-chip-main">
          <span class="actuacion-chip-icon" aria-hidden="true">${ICON_FILE_TEXT}</span>
          <span class="actuacion-chip-label">Resoluciones</span>
        </span>
        <span class="actuacion-chip-count">${resList.length}</span>
      </button>
      <button type="button" class="actuacion-chip is-escritos${escList.length ? ' has-items' : ''}" data-action="open-actuaciones" data-tab="escritos" data-id="${id}" title="${escapeHtml(escTitle)}">
        <span class="actuacion-chip-main">
          <span class="actuacion-chip-icon" aria-hidden="true">${ICON_FILE_PEN}</span>
          <span class="actuacion-chip-label">Escritos</span>
        </span>
        <span class="actuacion-chip-count">${escList.length}</span>
      </button>
    </div>
  `;
}

function renderDesktopRowHtml(item, isReadOnly) {
  const id = escapeHtml(item.id);
  const revLabel = item.revisado
    ? `Rev. ${escapeHtml(item.fecha_revision || 'Hoy')}`
    : 'Sin revisar';
  const isDtePat = item.patrocinado === 'demandante';
  const isDdoPat = item.patrocinado === 'demandado';

  return `
    <tr data-id="${id}" data-stagger-row>
      <td>
        <div class="cell-exp-code copyable-field" data-copy="${escapeHtml(item.expediente)}" data-copy-label="Expediente" title="Clic para copiar">${escapeHtml(item.expediente)}</div>
        <div class="tags-row">
          ${renderSpecialtyChip(item.especialidad)}
          ${item.grupo ? `<span class="grupo-tag copyable-field" data-copy="${escapeHtml(item.grupo)}" data-copy-label="Sección" title="Clic para copiar">${escapeHtml(item.grupo)}</span>` : ''}
          ${item.materia ? `<span class="materia-inline copyable-field" data-copy="${escapeHtml(item.materia)}" data-copy-label="Materia" title="Clic para copiar">${escapeHtml(item.materia)}</span>` : ''}
        </div>
      </td>
      <td>
        <div class="partes-stack">
          <div class="parte-line">
            <span class="parte-role">DTE</span>
            ${renderParteName(item.demandante, isDtePat, 'parte-dte-name', 'Demandante')}
          </div>
          <div class="parte-line">
            <span class="parte-role">DDO</span>
            ${renderParteName(item.demandado, isDdoPat, 'cell-secondary', 'Demandado')}
          </div>
          ${renderPhoneActions(item.telefono_demandante)}
        </div>
      </td>
      <td>
        <div class="juzgado-stack">
          <div class="cell-primary${item.juzgado_sala ? ' copyable-field' : ''}"${item.juzgado_sala ? ` data-copy="${escapeHtml(item.juzgado_sala)}" data-copy-label="Juzgado" title="Clic para copiar"` : ''}>${escapeHtml(item.juzgado_sala || '—')}</div>
          <div class="cell-secondary${item.especialista_legal ? ' copyable-field' : ''}"${item.especialista_legal ? ` data-copy="${escapeHtml(item.especialista_legal)}" data-copy-label="Especialista" title="Clic para copiar"` : ''}>${escapeHtml(item.especialista_legal || 'Sin especialista/fiscal')}</div>
        </div>
      </td>
      <td>
        ${renderActuacionesCell(item)}
      </td>
      <td class="col-estado-revision">
        <div class="estado-cell">
          ${
            item.archivado
              ? renderUnarchiveButton(item)
              : `
                <div class="estado-meta">
                  ${renderPendienteBadge(item, isReadOnly)}
                  <span class="rev-date-text">${revLabel}</span>
                </div>
                ${renderRevisadoSwitch(item, isReadOnly)}
              `
          }
        </div>
      </td>
      <td class="col-row-actions">
        <div class="row-actions-center">
          <button type="button" class="btn-row-edit" data-action="edit-expediente" data-id="${id}" title="${isReadOnly ? 'Ver detalles del expediente' : 'Editar expediente'}" aria-label="${isReadOnly ? 'Ver detalles del expediente' : 'Editar expediente'}">
            ${ICON_PENCIL}
          </button>
        </div>
      </td>
    </tr>
  `;
}

function renderMobileCardHtml(item, isReadOnly) {
  const id = escapeHtml(item.id);
  const isDtePat = item.patrocinado === 'demandante';
  const isDdoPat = item.patrocinado === 'demandado';

  return `
    <article class="mobile-card" data-id="${id}" data-stagger-row>
      <div class="mobile-card-top">
        <div>
          <div class="cell-primary copyable-field" data-copy="${escapeHtml(item.expediente)}" data-copy-label="Expediente" title="Clic para copiar">${escapeHtml(item.expediente)}</div>
          <div class="tags-row">
            ${renderSpecialtyChip(item.especialidad)}
            ${item.grupo ? `<span class="grupo-tag copyable-field" data-copy="${escapeHtml(item.grupo)}" data-copy-label="Sección" title="Clic para copiar">${escapeHtml(item.grupo)}</span>` : ''}
            ${item.materia ? `<span class="materia-tag copyable-field" data-copy="${escapeHtml(item.materia)}" data-copy-label="Materia" title="Clic para copiar">${escapeHtml(item.materia)}</span>` : ''}
          </div>
        </div>
        <div class="mobile-card-top-actions">
          ${renderFechaRevision(item.fecha_revision)}
          <button type="button" class="btn-row-edit" data-action="edit-expediente" data-id="${id}" title="${isReadOnly ? 'Ver detalles del expediente' : 'Editar expediente'}" aria-label="${isReadOnly ? 'Ver detalles del expediente' : 'Editar expediente'}">
            ${ICON_PENCIL}
          </button>
        </div>
      </div>

      <div class="mobile-card-meta">
        <div><strong>Juzgado:</strong> <span${item.juzgado_sala ? ` class="copyable-field" data-copy="${escapeHtml(item.juzgado_sala)}" data-copy-label="Juzgado" title="Clic para copiar"` : ''}>${escapeHtml(item.juzgado_sala || '—')}</span></div>
        <div><strong>Demandante/Agraviado:</strong> ${renderParteName(item.demandante, isDtePat, '', 'Demandante')}</div>
        <div><strong>Demandado/Imputado:</strong> ${renderParteName(item.demandado, isDdoPat, '', 'Demandado')}</div>
        ${renderActuacionesCell(item)}
        ${renderPhoneActions(item.telefono_demandante)}
      </div>

      <div class="mobile-card-footer">
        ${
          item.archivado
            ? `<div>${renderUnarchiveButton(item)}</div>`
            : `
              <div>${renderPendienteBadge(item, isReadOnly)}</div>
              <div class="mobile-card-toggles">
                <span class="cell-secondary">Revisado</span>
                ${renderRevisadoSwitch(item, isReadOnly)}
              </div>
            `
        }
      </div>
    </article>
  `;
}

function disconnectListSentinelObserver() {
  if (listSentinelObserver) {
    listSentinelObserver.disconnect();
    listSentinelObserver = null;
  }
}

function appendNextExpedientesBatch() {
  const loadMoreEl = document.getElementById('listLoadMore');
  const sentinelEl = document.getElementById('listLoadSentinel');
  const counterEl = document.getElementById('listLoadCounter');
  const loadMoreBtn = document.getElementById('btnLoadMore');

  const slice = currentListItems.slice(renderedCount, renderedCount + EXPEDIENTES_BATCH_SIZE);
  if (!slice.length) {
    loadMoreEl?.classList.add('hidden');
    disconnectListSentinelObserver();
    return;
  }

  const { isCompact, isReadOnly } = currentListOptions;
  const target = document.getElementById(isCompact ? 'mobileCards' : 'tableBody');
  if (target) {
    const html = slice
      .map((item) => (isCompact ? renderMobileCardHtml(item, isReadOnly) : renderDesktopRowHtml(item, isReadOnly)))
      .join('');
    target.insertAdjacentHTML('beforeend', html);
  }

  renderedCount += slice.length;
  const remaining = currentListItems.length - renderedCount;

  if (remaining > 0 && loadMoreEl) {
    loadMoreEl.classList.remove('hidden');
    if (counterEl) {
      counterEl.textContent = `Mostrando ${renderedCount} de ${currentListItems.length}`;
    }
    if (loadMoreBtn) {
      const nextChunk = Math.min(EXPEDIENTES_BATCH_SIZE, remaining);
      loadMoreBtn.textContent = `Cargar ${nextChunk} más`;
    }
    if (sentinelEl && typeof IntersectionObserver !== 'undefined' && !listSentinelObserver) {
      listSentinelObserver = new IntersectionObserver(
        (entries) => {
          if (entries[0]?.isIntersecting) {
            appendNextExpedientesBatch();
          }
        },
        { rootMargin: '280px 0px' }
      );
      listSentinelObserver.observe(sentinelEl);
    }
  } else {
    loadMoreEl?.classList.add('hidden');
    disconnectListSentinelObserver();
  }
}

export function loadMoreExpedientes() {
  appendNextExpedientesBatch();
}

export function renderExpedientes(
  items,
  { hasAnyInPersona = true, isArchiveView = false, isReadOnly = true } = {}
) {
  const tableBody = document.getElementById('tableBody');
  const mobileCards = document.getElementById('mobileCards');
  const emptyState = document.getElementById('emptyState');
  const emptyTitle = document.getElementById('emptyStateTitle');
  const emptyText = document.getElementById('emptyStateText');
  const emptyActions = document.getElementById('emptyStateActions');
  const loadMoreEl = document.getElementById('listLoadMore');
  const loadMoreBtn = document.getElementById('btnLoadMore');

  disconnectListSentinelObserver();
  tableBody.innerHTML = '';
  mobileCards.innerHTML = '';
  renderedCount = 0;
  currentListItems = Array.isArray(items) ? items : [];

  if (!currentListItems.length) {
    loadMoreEl?.classList.add('hidden');
    emptyState.classList.remove('hidden');

    if (isArchiveView) {
      emptyTitle.textContent = 'No hay expedientes archivados';
      emptyText.textContent = 'Los procesos que marques como archivados aparecerán aquí para consulta rápida.';
      emptyActions.classList.add('hidden');
    } else if (hasAnyInPersona) {
      emptyTitle.textContent = 'No se encontraron expedientes';
      emptyText.textContent = 'Prueba con otra búsqueda o cambia el filtro de estado.';
      emptyActions.classList.add('hidden');
    } else {
      emptyTitle.textContent = 'No hay expedientes registrados';
      emptyText.textContent = 'Importa tu archivo de Excel o crea un nuevo expediente para comenzar.';
      emptyActions.classList.remove('hidden');
    }
    return;
  }

  emptyState.classList.add('hidden');
  const isCompact =
    typeof window !== 'undefined' &&
    window.matchMedia &&
    window.matchMedia('(max-width: 860px)').matches;

  currentListOptions = { isReadOnly, isCompact };

  if (loadMoreBtn && loadMoreBtn.dataset.bound !== '1') {
    loadMoreBtn.dataset.bound = '1';
    loadMoreBtn.addEventListener('click', () => appendNextExpedientesBatch());
  }

  appendNextExpedientesBatch();
}

export function renderStudioPulse(personas = [], allExpedientes = [], { loading = false } = {}) {
  const totalExpEl = document.getElementById('pulseTotalExp');
  const archivedMetaEl = document.getElementById('pulseArchivedMeta');
  const totalTeamEl = document.getElementById('pulseTotalTeam');
  const specsListEl = document.getElementById('pulseSpecialtiesBar');

  const activeItems = allExpedientes.filter((e) => !e.archivado && !e.deleted);
  const archivedCount = allExpedientes.filter((e) => e.archivado && !e.deleted).length;

  if (loading && !activeItems.length) {
    if (totalExpEl) totalExpEl.textContent = '—';
    if (archivedMetaEl) archivedMetaEl.textContent = 'Cargando archivo...';
    if (totalTeamEl) animateKpiValue(totalTeamEl, personas.length);
    if (specsListEl) {
      specsListEl.innerHTML = `
        <div class="pulse-skeleton-list" aria-hidden="true">
          <div class="pulse-skeleton-line"></div>
          <div class="pulse-skeleton-line"></div>
          <div class="pulse-skeleton-line"></div>
        </div>
      `;
    }
    return;
  }

  if (totalExpEl) animateKpiValue(totalExpEl, activeItems.length);
  if (archivedMetaEl) {
    archivedMetaEl.textContent = archivedCount === 1 ? '1 archivado' : `${archivedCount} archivados`;
  }
  if (totalTeamEl) animateKpiValue(totalTeamEl, personas.length);

  if (!specsListEl) return;
  if (!activeItems.length) {
    specsListEl.innerHTML = '<span class="pulse-card-meta">Sin expedientes activos registrados.</span>';
    return;
  }

  const counts = {};
  activeItems.forEach((item) => {
    const key = String(item.especialidad || 'Otros').trim() || 'Otros';
    counts[key] = (counts[key] || 0) + 1;
  });

  const topSpecs = Object.entries(counts)
    .sort((a, b) => b[1] - a[1])
    .slice(0, 3);
  const maxVal = topSpecs[0]?.[1] || 1;

  specsListEl.innerHTML = topSpecs
    .map(([name, count]) => {
      const pct = Math.max(8, Math.round((count / maxVal) * 100));
      return `
        <div class="pulse-spec-row">
          <span class="pulse-spec-name">${escapeHtml(name)}</span>
          <div class="pulse-spec-track" aria-hidden="true">
            <div class="pulse-spec-fill" style="width: ${pct}%"></div>
          </div>
          <span class="pulse-spec-count">${count}</span>
        </div>
      `;
    })
    .join('');
}
