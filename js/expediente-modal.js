import {
  createExpediente,
  deleteExpediente,
  fetchPersonas,
  getCachedExpedientes,
  getGruposForPersona,
  getSyncState,
  updateExpediente
} from './api.js';
import { getEffectiveResoluciones, showToast } from './ui.js';
import {
  buildWhatsAppUrl,
  detectEspecialidad,
  escapeHtml,
  formatDateInputMask,
  getEspecialidadMeta,
  getTodayFormatted,
  normalizeExpedienteKey
} from './utils.js';
import { animateModalOpen } from './motion.js';
import {
  btnAskDelete,
  btnCancelDelete,
  btnCancelModal,
  btnConfirmDelete,
  btnFechaHoy,
  btnSubmitModal,
  deleteConfirm,
  expDupWarnings,
  expedienteForm,
  expedienteModal,
  fieldArchivado,
  fieldDemandado,
  fieldDemandante,
  fieldEspecialidad,
  fieldEspecialista,
  fieldExpediente,
  fieldFechaRevision,
  fieldFechaUltima,
  fieldGrupo,
  fieldId,
  fieldJuzgado,
  fieldMateria,
  fieldNotas,
  fieldPendiente,
  fieldRevisado,
  fieldTelefono,
  fieldUltimaRes,
  modalBackdrop,
  modalCopyPhone,
  modalDeleteZone,
  modalSpecialtyBadge,
  modalSubtitle,
  modalTitle,
  modalWhatsapp,
  patrocinadoSegmented,
  popModalHistory,
  pushModalHistory,
  state
} from './state.js';

let onWorkspaceChanged = () => {};
let onApplySyncFeedback = () => {};
let onCopyPhone = () => {};

function setExpedienteModalReadOnly(isReadOnly) {
  expedienteModal.classList.toggle('is-read-mode', isReadOnly);
  expedienteForm.querySelectorAll('input, textarea').forEach((el) => {
    if (el.type === 'checkbox' || el.type === 'radio') {
      el.disabled = isReadOnly;
    } else {
      el.readOnly = isReadOnly;
    }
  });
  expedienteForm.querySelectorAll('select').forEach((el) => {
    el.disabled = isReadOnly;
  });
  btnFechaHoy.disabled = isReadOnly;
  btnCancelModal.textContent = isReadOnly ? 'Cerrar' : 'Cancelar';
}

function renderGrupoSelectOptions(selectedValue = '') {
  const options = ['<option value="">Ninguna</option>'];
  const list = getGruposForPersona(state.grupos, state.activePersonaId);
  if (selectedValue && !list.some((g) => g.toLowerCase() === selectedValue.toLowerCase())) {
    list.push(selectedValue);
  }
  for (const g of list) {
    const safe = g.replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;');
    options.push(`<option value="${safe}">${safe}</option>`);
  }
  fieldGrupo.innerHTML = options.join('');
  fieldGrupo.value = selectedValue || '';
}

// Wide Modal (Create / Edit)
function updateModalSpecialtyBadge(espName) {
  const meta = getEspecialidadMeta(espName);
  modalSpecialtyBadge.textContent = meta.name;
  modalSpecialtyBadge.style.background = meta.bg;
  modalSpecialtyBadge.style.color = meta.color;
}

function updateModalPhoneActions(phone) {
  const clean = String(phone || '').trim();
  if (clean) {
    modalCopyPhone.classList.remove('hidden');
    modalWhatsapp.classList.remove('hidden');
    modalWhatsapp.href = buildWhatsAppUrl(clean);
  } else {
    modalCopyPhone.classList.add('hidden');
    modalWhatsapp.classList.add('hidden');
    modalWhatsapp.removeAttribute('href');
  }
}

function resetDeleteConfirmation() {
  btnAskDelete.classList.remove('hidden');
  deleteConfirm.classList.add('hidden');
}

function setPatrocinadoSelection(value) {
  const normalized = value === 'demandante' || value === 'demandado' ? value : '';
  patrocinadoSegmented.querySelectorAll('input[name="patrocinado"]').forEach((radio) => {
    radio.checked = radio.value === normalized;
  });
}

function getPatrocinadoSelection() {
  const checked = patrocinadoSegmented.querySelector('input[name="patrocinado"]:checked');
  return checked ? checked.value : '';
}

function updateExpedienteDuplicateWarnings() {
  if (!expDupWarnings) return;
  const key = normalizeExpedienteKey(fieldExpediente.value);
  if (!key) {
    expDupWarnings.innerHTML = '';
    expDupWarnings.classList.add('hidden');
    return;
  }

  const allExpedientes =
    Array.isArray(state.expedientes) && state.expedientes.length > 0
      ? state.expedientes
      : getCachedExpedientes();
  const allPersonas =
    Array.isArray(state.personas) && state.personas.length > 0
      ? state.personas
      : fetchPersonas();

  const matches = allExpedientes.filter(
    (item) => item.id !== state.editingId && normalizeExpedienteKey(item.expediente) === key
  );

  if (!matches.length) {
    expDupWarnings.innerHTML = '';
    expDupWarnings.classList.add('hidden');
    return;
  }

  const samePersonaMatches = matches.filter((m) => m.encargado === state.activePersonaId);
  const otherPersonaMatches = matches.filter((m) => m.encargado !== state.activePersonaId);
  const banners = [];

  if (samePersonaMatches.length > 0) {
    const hasActive = samePersonaMatches.some((m) => !m.archivado);
    const hasArchived = samePersonaMatches.some((m) => m.archivado);
    const whereText =
      hasActive && hasArchived
        ? 'Activos y Archivados'
        : hasArchived
          ? 'Archivados'
          : 'Activos';
    const targetItem = samePersonaMatches[0];
    const demandanteName = String(targetItem.demandante || '').trim();
    const demandanteInfo = demandanteName
      ? ` (Demandante: ${escapeHtml(demandanteName)})`
      : '';
    banners.push(`
      <div class="exp-dup-banner is-warning">
        <span>⚠️ Este expediente ya existe en ${whereText}${demandanteInfo}</span>
        <button type="button" class="exp-dup-link" data-action="view-duplicate" data-id="${escapeHtml(targetItem.id)}">Abrir existente</button>
      </div>
    `);
  }

  if (otherPersonaMatches.length > 0) {
    const otherNames = Array.from(
      new Set(
        otherPersonaMatches.map((m) => {
          const p = allPersonas.find((per) => per.id === m.encargado);
          return p ? p.nombre : m.encargado;
        })
      )
    );
    banners.push(`
      <div class="exp-dup-banner is-info">
        <span>ℹ️ Este expediente ya está registrado en la lista de ${escapeHtml(otherNames.join(', '))}</span>
      </div>
    `);
  }

  expDupWarnings.innerHTML = banners.join('');
  expDupWarnings.classList.remove('hidden');
}

function openCreateModal() {
  if (!state.editorMode) return;
  if (!state.expedientes.length) {
    state.expedientes = getCachedExpedientes();
  }
  state.editingId = null;
  state.manualSpecialtyOverride = false;
  expedienteForm.reset();
  setExpedienteModalReadOnly(false);
  fieldId.value = '';
  setPatrocinadoSelection('');
  fieldArchivado.checked = false;
  updateExpedienteDuplicateWarnings();

  const defaultEsp =
    state.especialidad !== 'Todas' && state.especialidad !== 'Archivados'
      ? state.especialidad
      : 'Otros';
  fieldEspecialidad.value = defaultEsp;
  updateModalSpecialtyBadge(defaultEsp);
  renderGrupoSelectOptions(state.activeGrupo || '');

  modalTitle.textContent = 'Nuevo Expediente';
  modalSubtitle.textContent = 'Completa los datos del proceso judicial';
  btnSubmitModal.textContent = 'Guardar expediente';
  modalDeleteZone.classList.add('hidden');
  updateModalPhoneActions('');

  modalBackdrop.classList.remove('hidden');
  expedienteModal.classList.remove('hidden');
  animateModalOpen(expedienteModal);
  pushModalHistory('expediente');
  fieldExpediente.focus();
}

function openEditModal(id) {
  const item = state.expedientes.find((exp) => exp.id === id);
  if (!item) return;

  state.editingId = id;
  state.manualSpecialtyOverride = false;
  resetDeleteConfirmation();

  modalTitle.textContent = item.expediente || 'Editar Expediente';
  modalSubtitle.textContent = item.materia || 'Detalles y seguimiento del proceso';
  btnSubmitModal.textContent = 'Guardar cambios';
  modalDeleteZone.classList.remove('hidden');

  fieldId.value = item.id;
  fieldExpediente.value = item.expediente;
  fieldEspecialidad.value = item.especialidad || detectEspecialidad(item.expediente, item.materia);
  updateModalSpecialtyBadge(fieldEspecialidad.value);

  fieldMateria.value = item.materia;
  fieldJuzgado.value = item.juzgado_sala;
  fieldEspecialista.value = item.especialista_legal;
  renderGrupoSelectOptions(item.grupo || '');
  fieldDemandante.value = item.demandante;
  fieldDemandado.value = item.demandado;
  setPatrocinadoSelection(item.patrocinado || '');
  fieldTelefono.value = item.telefono_demandante;
  fieldUltimaRes.value = item.ultima_resolucion;
  fieldFechaUltima.value = item.fecha_ultima;
  fieldFechaRevision.value = item.fecha_revision;
  fieldNotas.value = item.notas;
  fieldRevisado.checked = Boolean(item.revisado);
  fieldPendiente.checked = Boolean(item.pendiente);
  fieldArchivado.checked = Boolean(item.archivado);

  const isReadOnly = !state.editorMode;
  setExpedienteModalReadOnly(isReadOnly);
  if (isReadOnly) {
    modalSubtitle.textContent = 'Solo lectura · Cambia a Editor para modificar';
    modalDeleteZone.classList.add('hidden');
  }

  updateModalPhoneActions(item.telefono_demandante);
  updateExpedienteDuplicateWarnings();

  modalBackdrop.classList.remove('hidden');
  expedienteModal.classList.remove('hidden');
  animateModalOpen(expedienteModal);
  pushModalHistory('expediente');
}

function closeExpedienteModal(silent = false) {
  state.editingId = null;
  modalBackdrop.classList.add('hidden');
  expedienteModal.classList.add('hidden');
  resetDeleteConfirmation();
  if (!silent) popModalHistory('expediente');
}

// Import Excel Modal

export { closeExpedienteModal, openCreateModal, openEditModal, renderGrupoSelectOptions };

export function bindExpedienteModalEvents({ refreshWorkspace, applySyncFeedback, copyPhoneToClipboard } = {}) {
  if (typeof refreshWorkspace === 'function') onWorkspaceChanged = refreshWorkspace;
  if (typeof applySyncFeedback === 'function') onApplySyncFeedback = applySyncFeedback;
  if (typeof copyPhoneToClipboard === 'function') onCopyPhone = copyPhoneToClipboard;
  // Open Create Modal
  document.getElementById('btnNewExpediente').addEventListener('click', openCreateModal);
  document.getElementById('fabMobile').addEventListener('click', openCreateModal);

  // Close Wide Modal
  document.getElementById('btnCloseModal').addEventListener('click', () => closeExpedienteModal());
  document.getElementById('btnCancelModal').addEventListener('click', () => closeExpedienteModal());
  modalBackdrop.addEventListener('click', () => closeExpedienteModal());

  // Auto-detect Specialty when typing Expediente, Materia or Juzgado
  const handleAutoDetectSpecialty = () => {
    if (state.manualSpecialtyOverride) return;
    const detected = detectEspecialidad(
      fieldExpediente.value,
      fieldMateria.value,
      fieldJuzgado.value
    );
    if (detected && detected !== 'Otros') {
      fieldEspecialidad.value = detected;
      updateModalSpecialtyBadge(detected);
    }
  };

  fieldExpediente.addEventListener('input', () => {
    handleAutoDetectSpecialty();
    updateExpedienteDuplicateWarnings();
  });
  fieldExpediente.addEventListener('paste', () => {
    setTimeout(() => {
      handleAutoDetectSpecialty();
      updateExpedienteDuplicateWarnings();
    }, 0);
  });
  expDupWarnings.addEventListener('click', (e) => {
    const viewBtn = e.target.closest('[data-action="view-duplicate"]');
    if (viewBtn) {
      openEditModal(viewBtn.dataset.id);
    }
  });
  fieldMateria.addEventListener('input', handleAutoDetectSpecialty);
  fieldJuzgado.addEventListener('input', handleAutoDetectSpecialty);

  fieldEspecialidad.addEventListener('change', () => {
    state.manualSpecialtyOverride = true;
    updateModalSpecialtyBadge(fieldEspecialidad.value);
  });

  // Auto-fill today's date when toggling Revisado in Modal
  fieldRevisado.addEventListener('change', () => {
    if (fieldRevisado.checked) {
      fieldFechaRevision.value = getTodayFormatted();
    }
  });

  document.getElementById('btnFechaHoy').addEventListener('click', () => {
    fieldFechaRevision.value = getTodayFormatted();
  });

  // Date mask
  document.querySelectorAll('.date-input').forEach((input) => {
    input.addEventListener('input', (e) => {
      e.target.value = formatDateInputMask(e.target.value);
    });
  });

  // Phone actions inside Modal
  fieldTelefono.addEventListener('input', (e) => {
    updateModalPhoneActions(e.target.value);
  });

  modalCopyPhone.addEventListener('click', () => {
    onCopyPhone(fieldTelefono.value.trim());
  });

  // Save Create / Edit
  expedienteForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.editorMode) return;
    const payload = {
      id: fieldId.value || undefined,
      encargado: state.activePersonaId || 'gabriel',
      expediente: fieldExpediente.value,
      especialidad: fieldEspecialidad.value,
      materia: fieldMateria.value,
      juzgado_sala: fieldJuzgado.value,
      especialista_legal: fieldEspecialista.value,
      grupo: fieldGrupo.value,
      demandante: fieldDemandante.value,
      demandado: fieldDemandado.value,
      patrocinado: getPatrocinadoSelection(),
      telefono_demandante: fieldTelefono.value,
      revisado: fieldRevisado.checked,
      pendiente: fieldPendiente.checked,
      archivado: fieldArchivado.checked,
      fecha_revision: fieldFechaRevision.value,
      ultima_resolucion: fieldUltimaRes.value,
      fecha_ultima: fieldFechaUltima.value,
      notas: fieldNotas.value
    };

    try {
      if (state.editingId) {
        const res = await updateExpediente(payload);
        const updated = res.record;
        const idx = state.expedientes.findIndex((exp) => exp.id === updated.id);
        if (idx !== -1) state.expedientes[idx] = updated;
        onWorkspaceChanged();
        closeExpedienteModal();
        onApplySyncFeedback(res, 'Cambios guardados');
      } else {
        const res = await createExpediente(payload);
        state.expedientes.unshift(res.record);
        onWorkspaceChanged();
        closeExpedienteModal();
        onApplySyncFeedback(res, 'Expediente agregado');
      }
    } catch (err) {
      console.error(err);
      showToast('Error al guardar expediente');
    }
  });

  // Delete inside Modal
  btnAskDelete.addEventListener('click', () => {
    btnAskDelete.classList.add('hidden');
    deleteConfirm.classList.remove('hidden');
  });

  btnCancelDelete.addEventListener('click', resetDeleteConfirmation);

  btnConfirmDelete.addEventListener('click', async () => {
    if (!state.editorMode || !state.editingId) return;
    const idToDelete = state.editingId;
    try {
      const res = await deleteExpediente(idToDelete);
      state.expedientes = state.expedientes.filter((exp) => exp.id !== idToDelete);
      onWorkspaceChanged();
      closeExpedienteModal();
      onApplySyncFeedback(res, 'Expediente eliminado');
    } catch (err) {
      console.error(err);
      showToast('Error al eliminar expediente');
    }
  });

}
