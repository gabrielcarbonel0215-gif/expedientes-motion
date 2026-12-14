import { escapeHtml, getCompletenessScore } from './utils.js';

export function getEffectiveResoluciones(item) {
  if (Array.isArray(item?.resoluciones) && item.resoluciones.length > 0) {
    return item.resoluciones;
  }
  const legacyTitle = String(item?.ultima_resolucion || '').trim();
  if (legacyTitle) {
    return [
      {
        id: '__legacy__',
        titulo: legacyTitle,
        fecha: String(item?.fecha_ultima || '').trim(),
        sumilla: '',
        isLegacy: true
      }
    ];
  }
  return [];
}

function formatUpdatedDateLabel(iso) {
  if (!iso) return 'Sin fecha';
  const d = new Date(iso);
  if (Number.isNaN(d.getTime())) return 'Sin fecha';
  const dd = String(d.getDate()).padStart(2, '0');
  const mm = String(d.getMonth() + 1).padStart(2, '0');
  const yyyy = d.getFullYear();
  return `${dd}/${mm}/${yyyy}`;
}

export function renderDuplicatesModal(groups, { isReadOnly = true } = {}) {
  const container = document.getElementById('duplicatesListContainer');
  const cleanAllBtn = document.getElementById('btnCleanAllDuplicates');
  const subtitle = document.getElementById('duplicatesModalSubtitle');

  if (!groups.length) {
    if (cleanAllBtn) cleanAllBtn.classList.add('hidden');
    if (subtitle) subtitle.textContent = 'No hay expedientes duplicados en este perfil';
    container.innerHTML = `
      <div class="duplicates-empty">
        <span class="material-symbols-outlined" aria-hidden="true">check_circle</span>
        <p>¡Todo limpio! No se encontraron expedientes repetidos.</p>
      </div>
    `;
    return;
  }

  const totalExtra = groups.reduce((acc, g) => acc + (g.items.length - 1), 0);
  if (subtitle) {
    subtitle.textContent = `${groups.length} ${groups.length === 1 ? 'expediente repetido' : 'expedientes repetidos'} · ${totalExtra} ${totalExtra === 1 ? 'copia extra' : 'copias extras'}`;
  }
  if (cleanAllBtn) {
    cleanAllBtn.classList.toggle('hidden', isReadOnly);
  }

  container.innerHTML = groups
    .map((group) => {
      const copiesHtml = group.items
        .map((item, idx) => {
          const isBest = idx === 0;
          const score = getCompletenessScore(item);
          const statusLabel = item.archivado ? 'Archivado' : 'Activo';
          const revLabel = item.revisado ? `Revisado${item.fecha_revision ? ` (${escapeHtml(item.fecha_revision)})` : ''}` : 'Sin revisar';
          const updatedLabel = formatUpdatedDateLabel(item.updated_at);
          const partes = [item.demandante, item.demandado].filter(Boolean).join(' vs. ') || 'Sin partes registradas';

          return `
            <div class="dup-copy-card${isBest ? ' is-best' : ''}">
              <div class="dup-copy-top">
                <div class="dup-copy-badges">
                  ${isBest ? '<span class="dup-badge dup-badge-best">Más completo</span>' : ''}
                  <span class="dup-badge">${escapeHtml(item.especialidad || 'Otros')}</span>
                  <span class="dup-badge ${item.archivado ? 'dup-badge-archived' : 'dup-badge-active'}">${statusLabel}</span>
                  <span class="dup-badge">${revLabel}</span>
                </div>
                ${
                  !isReadOnly
                    ? `<button type="button" class="btn-delete-dup-copy" data-action="delete-dup-copy" data-id="${escapeHtml(item.id)}">Eliminar copia</button>`
                    : ''
                }
              </div>
              <div class="dup-copy-meta">
                <div><strong>Materia:</strong> ${escapeHtml(item.materia || '—')}</div>
                <div><strong>Partes:</strong> ${escapeHtml(partes)}</div>
                <div><strong>Última res.:</strong> ${escapeHtml(item.ultima_resolucion || '—')} · <strong>Act.:</strong> ${updatedLabel} · <strong>Campos:</strong> ${score}/7</div>
              </div>
            </div>
          `;
        })
        .join('');

      return `
        <section class="dup-group-card">
          <header class="dup-group-header">
            <span class="dup-group-code">${escapeHtml(group.expediente)}</span>
            <span class="dup-group-count">${group.items.length} copias</span>
          </header>
          <div class="dup-group-copies">
            ${copiesHtml}
          </div>
        </section>
      `;
    })
    .join('');
}

export function renderActuacionesModalList(item, { activeTab = 'resoluciones', isReadOnly = true } = {}) {
  const listEl = document.getElementById('actuacionesList');
  const countResEl = document.getElementById('actCountRes');
  const countEscEl = document.getElementById('actCountEsc');
  const tabBar = document.getElementById('actuacionesTabBar');

  const resList = getEffectiveResoluciones(item);
  const escList = Array.isArray(item?.escritos) ? item.escritos : [];

  if (countResEl) countResEl.textContent = String(resList.length);
  if (countEscEl) countEscEl.textContent = String(escList.length);

  if (tabBar) {
    tabBar.querySelectorAll('[data-act-tab]').forEach((btn) => {
      const isActive = btn.dataset.actTab === activeTab;
      btn.classList.toggle('active', isActive);
      btn.setAttribute('aria-selected', String(isActive));
    });
  }

  const entries = activeTab === 'escritos' ? escList : resList;
  const emptyLabel =
    activeTab === 'escritos'
      ? 'No hay escritos registrados en este expediente.'
      : 'No hay resoluciones registradas en este expediente.';

  if (!entries.length) {
    listEl.innerHTML = `
      <div class="actuaciones-empty">
        <span class="material-symbols-outlined" aria-hidden="true">${activeTab === 'escritos' ? 'edit_note' : 'description'}</span>
        <p>${emptyLabel}</p>
      </div>
    `;
    return;
  }

  listEl.innerHTML = entries
    .map((entry) => {
      const entryId = escapeHtml(entry.id);
      const fechaHtml = entry.fecha
        ? `<span class="actuacion-item-date">${escapeHtml(entry.fecha)}</span>`
        : '';
      const sumillaHtml = entry.sumilla
        ? `<p class="actuacion-item-sumilla">${escapeHtml(entry.sumilla)}</p>`
        : '';
      const archivo = entry.archivo;
      const archivoHtml = archivo?.previewUrl
        ? `
          <div class="actuacion-file-bar">
            <button
              type="button"
              class="btn-act-file-preview"
              data-action="preview-actuacion-file"
              data-entry-id="${entryId}"
              title="Ver ${escapeHtml(archivo.fileName || 'documento')} dentro de la app"
            >
              <span class="material-symbols-outlined" aria-hidden="true">description</span>
              <span class="act-file-preview-name">${escapeHtml(archivo.fileName || 'Documento adjunto')}</span>
              <span class="act-file-preview-cta">Ver</span>
            </button>
            ${
              archivo.downloadUrl
                ? `<a
                    href="${escapeHtml(archivo.downloadUrl)}"
                    target="_blank"
                    rel="noopener noreferrer"
                    class="btn-act-icon"
                    title="Descargar archivo"
                    aria-label="Descargar archivo"
                  >
                    <span class="material-symbols-outlined" aria-hidden="true">download</span>
                  </a>`
                : ''
            }
          </div>
        `
        : '';
      const actionsHtml = !isReadOnly
        ? `
          <div class="actuacion-item-actions">
            <button type="button" class="btn-act-icon" data-action="edit-actuacion" data-entry-id="${entryId}" title="Editar" aria-label="Editar">
              <span class="material-symbols-outlined" aria-hidden="true">edit</span>
            </button>
            <button type="button" class="btn-act-icon is-danger" data-action="delete-actuacion" data-entry-id="${entryId}" title="Eliminar" aria-label="Eliminar">
              <span class="material-symbols-outlined" aria-hidden="true">delete</span>
            </button>
          </div>
        `
        : '';

      return `
        <article class="actuacion-item-card">
          <div class="actuacion-item-header">
            <div class="actuacion-item-title-group">
              <span class="actuacion-item-title">${escapeHtml(entry.titulo)}</span>
              ${fechaHtml}
            </div>
            ${actionsHtml}
          </div>
          ${sumillaHtml}
          ${archivoHtml}
        </article>
      `;
    })
    .join('');
}

let toastTimer = null;
let activeToastAction = null;

export function showToast(message, { duration = 2600, actionLabel = '', onAction = null } = {}) {
  const toast = document.getElementById('toast');
  const toastText = document.getElementById('toastText');
  const toastActionBtn = document.getElementById('toastActionBtn');

  if (toastText) {
    toastText.textContent = message;
  } else {
    toast.textContent = message;
  }

  activeToastAction = typeof onAction === 'function' ? onAction : null;
  if (toastActionBtn) {
    if (actionLabel && activeToastAction) {
      toastActionBtn.textContent = actionLabel;
      toastActionBtn.classList.remove('hidden');
      toastActionBtn.onclick = () => {
        const fn = activeToastAction;
        activeToastAction = null;
        if (toastTimer) clearTimeout(toastTimer);
        toast.classList.add('hidden');
        if (fn) fn();
      };
    } else {
      toastActionBtn.textContent = '';
      toastActionBtn.classList.add('hidden');
      toastActionBtn.onclick = null;
    }
  }

  const toastProgress = document.getElementById('toastProgress');
  if (toastProgress) {
    toastProgress.style.animation = 'none';
    void toastProgress.offsetWidth;
    toastProgress.style.setProperty('--toast-duration', `${Math.max(300, duration)}ms`);
    toastProgress.style.animation = '';
  }

  toast.classList.remove('hidden');

  if (toastTimer) clearTimeout(toastTimer);
  toastTimer = setTimeout(() => {
    toast.classList.add('hidden');
    activeToastAction = null;
  }, duration);
}
