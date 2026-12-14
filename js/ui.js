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

export {
  AVATAR_EMOJIS,
  AVATAR_GRADIENTS,
  AVATAR_ICONS,
  AVATAR_PASTEL_SWATCHES,
  applyAvatarToElement,
  getAvatarBgMeta,
  getAvatarGradientCss,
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
  Todas: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polygon points="12 2 2 7 12 12 22 7 12 2"/><polyline points="2 17 12 22 22 17"/><polyline points="2 12 12 17 22 12"/></svg>',
  Laboral: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><rect x="2" y="7" width="20" height="14" rx="2" ry="2"/><path d="M16 21V5a2 2 0 0 0-2-2h-4a2 2 0 0 0-2 2v16"/></svg>',
  Civil: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3v18"/><path d="M5 7h14"/><path d="M3 14l2-7 2 7a2 2 0 0 1-4 0z"/><path d="M17 14l2-7 2 7a2 2 0 0 1-4 0z"/></svg>',
  Familia: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M17 21v-2a4 4 0 0 0-4-4H5a4 4 0 0 0-4 4v2"/><circle cx="9" cy="7" r="4"/><path d="M23 21v-2a4 4 0 0 0-3-3.87"/><path d="M16 3.13a4 4 0 0 1 0 7.75"/></svg>',
  Penal: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z"/></svg>',
  'Contencioso Adm.': '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M3 21h18"/><path d="M5 21V7l8-4v18"/><path d="M19 21V11l-6-4"/></svg>',
  Constitucional: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M4 19.5A2.5 2.5 0 0 1 6.5 17H20"/><path d="M6.5 2H20v20H6.5A2.5 2.5 0 0 1 4 19.5v-15A2.5 2.5 0 0 1 6.5 2z"/></svg>',
  Otros: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/></svg>',
  Tag: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M20.59 13.41l-7.17 7.17a2 2 0 0 1-2.83 0L2 12V2h10l8.59 8.59a2 2 0 0 1 0 2.82z"/><line x1="7" y1="7" x2="7.01" y2="7"/></svg>',
  FolderPlus: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M22 19a2 2 0 0 1-2 2H4a2 2 0 0 1-2-2V5a2 2 0 0 1 2-2h5l2 3h9a2 2 0 0 1 2 2z"/><line x1="12" y1="11" x2="12" y2="17"/><line x1="9" y1="14" x2="15" y2="14"/></svg>',
  Archivados: '<svg class="sidebar-nav-icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><polyline points="21 8 21 21 3 21 3 8"/><rect x="1" y="3" width="22" height="5"/><line x1="10" y1="12" x2="14" y2="12"/></svg>'
};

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
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <rect x="9" y="9" width="13" height="13" rx="2" ry="2"></rect>
          <path d="M5 15H4a2 2 0 0 1-2-2V4a2 2 0 0 1 2-2h9a2 2 0 0 1 2 2v1"></path>
        </svg>
        <span>${safePhone}</span>
      </button>
      <a href="${escapeHtml(waUrl)}" target="_blank" rel="noopener noreferrer" class="phone-chip phone-chip-wa" data-action="whatsapp" title="Abrir WhatsApp">
        <svg width="12" height="12" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2">
          <path d="M21 11.5a8.38 8.38 0 0 1-.9 3.8 8.5 8.5 0 0 1-7.6 4.7 8.38 8.38 0 0 1-3.8-.9L3 21l1.9-5.7a8.38 8.38 0 0 1-.9-3.8 8.5 8.5 0 0 1 4.7-7.6 8.38 8.38 0 0 1 3.8-.9h.5a8.48 8.48 0 0 1 8 8v.5z"></path>
        </svg>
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
      <svg width="13" height="13" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true">
        <polyline points="21 8 21 21 3 21 3 8"></polyline>
        <rect x="1" y="3" width="22" height="5" rx="1"></rect>
        <polyline points="9.5 14 12 11.5 14.5 14"></polyline>
        <line x1="12" y1="11.5" x2="12" y2="17"></line>
      </svg>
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

  const resLabel = 'Resoluciones';
  const escLabel = 'Escritos';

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
          <span class="material-symbols-outlined actuacion-chip-icon" aria-hidden="true">description</span>
          <span class="actuacion-chip-label">${resLabel}</span>
        </span>
        <span class="actuacion-chip-count">${resList.length}</span>
      </button>
      <button type="button" class="actuacion-chip is-escritos${escList.length ? ' has-items' : ''}" data-action="open-actuaciones" data-tab="escritos" data-id="${id}" title="${escapeHtml(escTitle)}">
        <span class="actuacion-chip-main">
          <span class="material-symbols-outlined actuacion-chip-icon" aria-hidden="true">edit_note</span>
          <span class="actuacion-chip-label">${escLabel}</span>
        </span>
        <span class="actuacion-chip-count">${escList.length}</span>
      </button>
    </div>
  `;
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

  if (!items.length) {
    tableBody.innerHTML = '';
    mobileCards.innerHTML = '';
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

  tableBody.innerHTML = items
    .map((item) => {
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
              <button type="button" class="btn-row-edit" data-action="edit-expediente" data-id="${id}" title="Editar expediente" aria-label="Editar expediente">
                <span class="material-symbols-outlined" aria-hidden="true">edit</span>
              </button>
            </div>
          </td>
        </tr>
      `;
    })
    .join('');

  mobileCards.innerHTML = items
    .map((item) => {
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
              <button type="button" class="btn-row-edit" data-action="edit-expediente" data-id="${id}" title="Editar expediente" aria-label="Editar expediente">
                <span class="material-symbols-outlined" aria-hidden="true">edit</span>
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
    })
    .join('');
}
