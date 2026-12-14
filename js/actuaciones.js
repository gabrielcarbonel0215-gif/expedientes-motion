import {
  getDriveConfig,
  isDriveConfigured,
  saveDriveConfig,
  testDriveConnection,
  trashActuacionFile,
  updateExpediente,
  uploadActuacionFile
} from './api.js';
import { getEffectiveResoluciones, renderActuacionesModalList, showToast } from './ui.js';
import { generateId, getTodayFormatted } from './utils.js';
import { animateModalOpen, updateSlidingIndicator } from './motion.js';
import {
  actDriveHint,
  actFileChip,
  actFileInput,
  actFileName,
  actFileSize,
  actFechaInput,
  actSumillaInput,
  actTituloInput,
  actuacionForm,
  actuacionesBackdrop,
  actuacionesList,
  actuacionesModal,
  actuacionesModalSubtitle,
  actuacionesState,
  actuacionesTabBar,
  btnActFechaHoy,
  btnCancelActEdit,
  btnChooseActFile,
  btnChooseActFileText,
  btnDocDownload,
  btnDocOpenTab,
  btnDriveHintConfig,
  btnOpenDriveConfig,
  btnRemoveActFile,
  btnSubmitActuacion,
  btnTestDriveConfig,
  docViewerBackdrop,
  docViewerFrame,
  docViewerLoading,
  docViewerModal,
  docViewerSubtitle,
  docViewerTitle,
  driveConfigBackdrop,
  driveConfigForm,
  driveConfigModal,
  driveConfigStatusBanner,
  driveConfigStatusText,
  driveScriptSecretInput,
  driveScriptUrlInput,
  driveStatusDot,
  popModalHistory,
  pushModalHistory,
  state
} from './state.js';

let onWorkspaceChanged = () => {};
let onApplySyncFeedback = () => {};

function formatFileSize(bytes) {
  const n = Number(bytes) || 0;
  if (!n) return '';
  if (n < 1024) return `${n} B`;
  if (n < 1024 * 1024) return `${(n / 1024).toFixed(1)} KB`;
  return `${(n / (1024 * 1024)).toFixed(1)} MB`;
}

function updateDriveStatusIndicator() {
  const configured = isDriveConfigured();
  if (driveStatusDot) {
    driveStatusDot.classList.toggle('is-connected', configured);
  }
  if (actDriveHint) {
    const showHint = !configured && Boolean(actuacionesState.pendingFile);
    actDriveHint.classList.toggle('hidden', !showHint);
  }
}

function renderActFileSelection() {
  if (!actFileChip || !btnChooseActFileText) return;
  const file = actuacionesState.pendingFile;
  const existing = actuacionesState.existingArchivo;

  if (file) {
    actFileName.textContent = file.name;
    actFileSize.textContent = formatFileSize(file.size);
    actFileChip.classList.remove('hidden');
    btnChooseActFileText.textContent = 'Cambiar archivo';
  } else if (existing) {
    actFileName.textContent = existing.fileName || 'Documento adjunto';
    actFileSize.textContent = formatFileSize(existing.size);
    actFileChip.classList.remove('hidden');
    btnChooseActFileText.textContent = 'Reemplazar archivo';
  } else {
    actFileName.textContent = '';
    actFileSize.textContent = '';
    actFileChip.classList.add('hidden');
    btnChooseActFileText.textContent = 'Subir PDF / Word / Imagen';
  }
  updateDriveStatusIndicator();
}

function resetActuacionForm() {
  actuacionesState.editingEntryId = null;
  actuacionesState.pendingFile = null;
  actuacionesState.existingArchivo = null;
  actuacionesState.originalArchivoId = '';
  actuacionForm.reset();
  if (actFileInput) actFileInput.value = '';
  btnCancelActEdit.classList.add('hidden');
  const isEscritos = actuacionesState.tab === 'escritos';
  actTituloInput.placeholder = isEscritos ? 'Ej: Escrito N° 03' : 'Ej: Res. 16';
  actSumillaInput.placeholder = isEscritos
    ? 'Ej: Solicita programación de audiencia'
    : 'Ej: Admite demanda y corre traslado';
  btnSubmitActuacion.textContent = isEscritos ? 'Agregar escrito' : 'Agregar resolución';
  renderActFileSelection();
}

function renderActuacionesModal() {
  const item = state.expedientes.find((exp) => exp.id === actuacionesState.expedienteId);
  if (!item) {
    closeActuacionesModal(true);
    return;
  }
  const isReadOnly = !state.editorMode;
  actuacionesModal.classList.toggle('is-read-mode', isReadOnly);
  const subtitleParts = [item.expediente, item.demandante].filter(Boolean);
  actuacionesModalSubtitle.textContent = subtitleParts.join(' · ');
  updateDriveStatusIndicator();
  renderActuacionesModalList(item, {
    activeTab: actuacionesState.tab,
    isReadOnly
  });
}

function openActuacionesModal(expedienteId, tab = 'resoluciones') {
  const item = state.expedientes.find((exp) => exp.id === expedienteId);
  if (!item) return;

  actuacionesState.expedienteId = item.id;
  actuacionesState.tab = tab === 'escritos' ? 'escritos' : 'resoluciones';
  resetActuacionForm();
  renderActuacionesModal();
  updateSlidingIndicator('#actuacionesTabBar');

  actuacionesBackdrop.classList.remove('hidden');
  actuacionesModal.classList.remove('hidden');
  animateModalOpen(actuacionesModal);
  pushModalHistory('actuaciones');
}

function closeActuacionesModal(silent = false) {
  actuacionesState.expedienteId = null;
  actuacionesState.editingEntryId = null;
  actuacionesState.pendingFile = null;
  actuacionesState.existingArchivo = null;
  actuacionesState.originalArchivoId = '';
  actuacionesBackdrop.classList.add('hidden');
  actuacionesModal.classList.add('hidden');
  if (!silent) popModalHistory('actuaciones');
}

function openDocViewerModal(entry, expedienteCode = '') {
  const archivo = entry?.archivo;
  if (!archivo?.previewUrl) return;

  docViewerTitle.textContent = entry.titulo || archivo.fileName || 'Documento';
  const subParts = [expedienteCode, archivo.fileName, entry.fecha].filter(Boolean);
  docViewerSubtitle.textContent = subParts.join(' · ');

  btnDocDownload.href = archivo.downloadUrl || archivo.previewUrl;
  btnDocOpenTab.href = archivo.viewUrl || archivo.previewUrl;

  docViewerLoading.classList.remove('hidden');
  docViewerFrame.src = archivo.previewUrl;

  docViewerBackdrop.classList.remove('hidden');
  docViewerModal.classList.remove('hidden');
  animateModalOpen(docViewerModal);
}

function closeDocViewerModal() {
  docViewerBackdrop.classList.add('hidden');
  docViewerModal.classList.add('hidden');
  docViewerFrame.src = 'about:blank';
}

function updateDriveConfigBanner(mode, text) {
  if (!driveConfigStatusBanner || !driveConfigStatusText) return;
  driveConfigStatusBanner.classList.remove('is-synced', 'is-error', 'is-pending');
  if (mode) driveConfigStatusBanner.classList.add(`is-${mode}`);
  driveConfigStatusText.textContent = text;
}

function openDriveConfigModal() {
  const cfg = getDriveConfig();
  driveScriptUrlInput.value = cfg.url || '';
  driveScriptSecretInput.value = cfg.secret || 'EXPEDIENTES_DRIVE_2026';
  updateDriveConfigBanner(
    cfg.url ? 'synced' : '',
    cfg.url ? 'Google Drive conectado' : 'Sin configurar — pega la URL de tu Apps Script'
  );
  driveConfigBackdrop.classList.remove('hidden');
  driveConfigModal.classList.remove('hidden');
  animateModalOpen(driveConfigModal);
  setTimeout(() => driveScriptUrlInput.focus(), 50);
}

function closeDriveConfigModal() {
  driveConfigBackdrop.classList.add('hidden');
  driveConfigModal.classList.add('hidden');
}


export {
  closeActuacionesModal,
  closeDocViewerModal,
  closeDriveConfigModal,
  openActuacionesModal,
  openDocViewerModal,
  openDriveConfigModal,
  renderActuacionesModal
};

export function bindActuacionesEvents({ refreshWorkspace, applySyncFeedback } = {}) {
  if (typeof refreshWorkspace === 'function') onWorkspaceChanged = refreshWorkspace;
  if (typeof applySyncFeedback === 'function') onApplySyncFeedback = applySyncFeedback;
  // Actuaciones (Resoluciones & Escritos) Modal Triggers
  document.getElementById('btnCloseActuacionesModal').addEventListener('click', () => closeActuacionesModal());
  actuacionesBackdrop.addEventListener('click', () => closeActuacionesModal());

  actuacionesTabBar.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-act-tab]');
    if (!tabBtn) return;
    const nextTab = tabBtn.dataset.actTab === 'escritos' ? 'escritos' : 'resoluciones';
    if (actuacionesState.tab === nextTab) return;
    actuacionesState.tab = nextTab;
    resetActuacionForm();
    renderActuacionesModal();
  updateSlidingIndicator('#actuacionesTabBar');
  });

  btnActFechaHoy.addEventListener('click', () => {
    actFechaInput.value = getTodayFormatted();
  });

  btnCancelActEdit.addEventListener('click', () => {
    resetActuacionForm();
  });

  actuacionForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.editorMode || !actuacionesState.expedienteId) return;
    const idx = state.expedientes.findIndex((exp) => exp.id === actuacionesState.expedienteId);
    if (idx === -1) return;

    const titulo = actTituloInput.value.trim();
    const fecha = actFechaInput.value.trim();
    const sumilla = actSumillaInput.value.trim();
    if (!titulo) {
      actTituloInput.focus();
      return;
    }

    const currentItem = state.expedientes[idx];
    const isEscritos = actuacionesState.tab === 'escritos';

    let finalArchivo = actuacionesState.existingArchivo || null;
    if (actuacionesState.pendingFile) {
      if (!isDriveConfigured()) {
        showToast('Configura primero la URL de Google Drive para subir archivos');
        openDriveConfigModal();
        return;
      }

      const prevBtnText = btnSubmitActuacion.textContent;
      btnSubmitActuacion.disabled = true;
      btnSubmitActuacion.textContent = 'Subiendo a Drive...';
      try {
        finalArchivo = await uploadActuacionFile({
          file: actuacionesState.pendingFile,
          expediente: currentItem.expediente || '',
          tipo: isEscritos ? 'escritos' : 'resoluciones',
          titulo
        });
      } catch (uploadErr) {
        console.error(uploadErr);
        showToast(uploadErr.message || 'No se pudo subir el archivo a Google Drive');
        btnSubmitActuacion.disabled = false;
        btnSubmitActuacion.textContent = prevBtnText;
        return;
      }
      btnSubmitActuacion.disabled = false;
      btnSubmitActuacion.textContent = prevBtnText;
    }

    // Si al editar se reemplazó o quitó el archivo anterior, enviarlo a la papelera de Drive
    if (
      actuacionesState.originalArchivoId &&
      actuacionesState.originalArchivoId !== (finalArchivo?.fileId || '')
    ) {
      trashActuacionFile(actuacionesState.originalArchivoId);
    }

    const currentList = isEscritos
      ? [...(Array.isArray(currentItem.escritos) ? currentItem.escritos : [])]
      : getEffectiveResoluciones(currentItem).map((entry) => ({
          id: entry.isLegacy ? generateId() : entry.id,
          titulo: entry.titulo,
          fecha: entry.fecha || '',
          sumilla: entry.sumilla || '',
          ...(entry.archivo ? { archivo: entry.archivo } : {})
        }));

    const buildEntry = (id) => {
      const next = { id, titulo, fecha, sumilla };
      if (finalArchivo) next.archivo = finalArchivo;
      return next;
    };

    const wasEditing = Boolean(actuacionesState.editingEntryId);
    if (wasEditing) {
      const targetId = actuacionesState.editingEntryId;
      const editIdx =
        targetId === '__legacy__'
          ? 0
          : currentList.findIndex((entry) => entry.id === targetId);
      if (editIdx !== -1) {
        currentList[editIdx] = buildEntry(currentList[editIdx].id);
      } else {
        currentList.unshift(buildEntry(generateId()));
      }
    } else {
      currentList.unshift(buildEntry(generateId()));
    }

    const updated = {
      ...currentItem,
      ...(isEscritos
        ? { escritos: currentList }
        : {
            resoluciones: currentList,
            ultima_resolucion: currentList[0]?.titulo || '',
            fecha_ultima: currentList[0]?.fecha || ''
          })
    };

    state.expedientes[idx] = updated;
    resetActuacionForm();
    onWorkspaceChanged();

    try {
      const res = await updateExpediente(updated);
      if (res?.record) {
        const pos = state.expedientes.findIndex((exp) => exp.id === res.record.id);
        if (pos !== -1) state.expedientes[pos] = res.record;
      }
      onWorkspaceChanged();
      onApplySyncFeedback(
        res,
        wasEditing
          ? isEscritos
            ? 'Escrito actualizado'
            : 'Resolución actualizada'
          : isEscritos
            ? 'Escrito agregado'
            : 'Resolución agregada'
      );
    } catch (err) {
      console.error(err);
      showToast('Error al guardar actuación');
    }
  });

  // Actuaciones File Upload & Drive Config Events
  btnChooseActFile?.addEventListener('click', () => {
    actFileInput?.click();
  });

  actFileInput?.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    if (file.size > 20 * 1024 * 1024) {
      showToast('El archivo supera el límite de 20 MB');
      actFileInput.value = '';
      return;
    }
    actuacionesState.pendingFile = file;
    // Si el título está vacío, sugerir el nombre del archivo sin extensión
    if (!actTituloInput.value.trim()) {
      actTituloInput.value = file.name.replace(/\.[^.]+$/, '');
    }
    renderActFileSelection();
  });

  btnRemoveActFile?.addEventListener('click', () => {
    actuacionesState.pendingFile = null;
    actuacionesState.existingArchivo = null;
    if (actFileInput) actFileInput.value = '';
    renderActFileSelection();
  });

  btnOpenDriveConfig?.addEventListener('click', openDriveConfigModal);
  btnDriveHintConfig?.addEventListener('click', openDriveConfigModal);
  document.getElementById('btnCloseDriveConfig')?.addEventListener('click', closeDriveConfigModal);
  document.getElementById('btnCancelDriveConfig')?.addEventListener('click', closeDriveConfigModal);
  driveConfigBackdrop?.addEventListener('click', closeDriveConfigModal);

  btnTestDriveConfig?.addEventListener('click', async () => {
    const url = driveScriptUrlInput.value.trim();
    const secret = driveScriptSecretInput.value.trim();
    btnTestDriveConfig.disabled = true;
    btnTestDriveConfig.textContent = 'Probando...';
    updateDriveConfigBanner('pending', 'Conectando con Google Drive...');
    try {
      await testDriveConnection({ url, secret });
      updateDriveConfigBanner('synced', 'Conexión exitosa con Google Drive');
      showToast('Conexión exitosa con Google Drive');
    } catch (err) {
      updateDriveConfigBanner('error', err.message || 'No se pudo conectar');
      showToast(err.message || 'No se pudo conectar con Google Drive');
    } finally {
      btnTestDriveConfig.disabled = false;
      btnTestDriveConfig.textContent = 'Probar conexión';
    }
  });

  driveConfigForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const url = driveScriptUrlInput.value.trim();
    const secret = driveScriptSecretInput.value.trim();
    saveDriveConfig({ url, secret });
    updateDriveStatusIndicator();
    closeDriveConfigModal();
    showToast('Configuración de Google Drive guardada');
  });

  // Document Viewer Modal Events
  document.getElementById('btnCloseDocViewer')?.addEventListener('click', closeDocViewerModal);
  docViewerBackdrop?.addEventListener('click', closeDocViewerModal);
  docViewerFrame?.addEventListener('load', () => {
    docViewerLoading?.classList.add('hidden');
  });

  actuacionesList.addEventListener('click', async (e) => {
    if (!actuacionesState.expedienteId) return;
    const idx = state.expedientes.findIndex((exp) => exp.id === actuacionesState.expedienteId);
    if (idx === -1) return;

    const previewBtn = e.target.closest('[data-action="preview-actuacion-file"]');
    if (previewBtn) {
      const entryId = previewBtn.dataset.entryId;
      const currentItem = state.expedientes[idx];
      const list =
        actuacionesState.tab === 'escritos'
          ? Array.isArray(currentItem.escritos)
            ? currentItem.escritos
            : []
          : getEffectiveResoluciones(currentItem);
      const entry = list.find((item) => item.id === entryId);
      if (entry?.archivo?.previewUrl) {
        openDocViewerModal(entry, currentItem.expediente || '');
      }
      return;
    }

    if (!state.editorMode) return;

    const editBtn = e.target.closest('[data-action="edit-actuacion"]');
    if (editBtn) {
      const entryId = editBtn.dataset.entryId;
      const currentItem = state.expedientes[idx];
      const list =
        actuacionesState.tab === 'escritos'
          ? Array.isArray(currentItem.escritos)
            ? currentItem.escritos
            : []
          : getEffectiveResoluciones(currentItem);
      const entry = list.find((item) => item.id === entryId);
      if (!entry) return;

      actuacionesState.editingEntryId = entry.id;
      actuacionesState.pendingFile = null;
      actuacionesState.existingArchivo = entry.archivo ? { ...entry.archivo } : null;
      actuacionesState.originalArchivoId = entry.archivo?.fileId || '';
      if (actFileInput) actFileInput.value = '';
      actTituloInput.value = entry.titulo || '';
      actFechaInput.value = entry.fecha || '';
      actSumillaInput.value = entry.sumilla || '';
      btnCancelActEdit.classList.remove('hidden');
      btnSubmitActuacion.textContent = 'Guardar cambios';
      renderActFileSelection();
      actTituloInput.focus();
      return;
    }

    const delBtn = e.target.closest('[data-action="delete-actuacion"]');
    if (delBtn) {
      const entryId = delBtn.dataset.entryId;
      const currentItem = state.expedientes[idx];
      const isEscritos = actuacionesState.tab === 'escritos';
      const sourceList = isEscritos
        ? Array.isArray(currentItem.escritos)
          ? currentItem.escritos
          : []
        : getEffectiveResoluciones(currentItem);
      const removedEntry = sourceList.find((item) => item.id === entryId);
      if (removedEntry?.archivo?.fileId) {
        trashActuacionFile(removedEntry.archivo.fileId);
      }

      const nextList = isEscritos
        ? sourceList.filter((item) => item.id !== entryId)
        : sourceList
            .filter((item) => item.id !== entryId)
            .map((entry) => ({
              id: entry.isLegacy ? generateId() : entry.id,
              titulo: entry.titulo,
              fecha: entry.fecha || '',
              sumilla: entry.sumilla || '',
              ...(entry.archivo ? { archivo: entry.archivo } : {})
            }));

      if (actuacionesState.editingEntryId === entryId) {
        resetActuacionForm();
      }

      const updated = {
        ...currentItem,
        ...(isEscritos
          ? { escritos: nextList }
          : {
              resoluciones: nextList,
              ultima_resolucion: nextList[0]?.titulo || '',
              fecha_ultima: nextList[0]?.fecha || ''
            })
      };

      state.expedientes[idx] = updated;
      onWorkspaceChanged();

      try {
        const res = await updateExpediente(updated);
        if (res?.record) {
          const pos = state.expedientes.findIndex((exp) => exp.id === res.record.id);
          if (pos !== -1) state.expedientes[pos] = res.record;
        }
        onWorkspaceChanged();
        onApplySyncFeedback(res, isEscritos ? 'Escrito eliminado' : 'Resolución eliminada');
      } catch (err) {
        console.error(err);
        showToast('Error al eliminar actuación');
      }
    }
  });

}