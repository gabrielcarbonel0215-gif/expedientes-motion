import {
  bulkImportExpedientes,
  clearExpedientesForPersona,
  createFullBackupPayload,
  deleteExpediente,
  deleteMultipleExpedientes,
  getSyncState,
  restoreFromBackupPayload,
  undoLastImport
} from './api.js';
import { renderDuplicatesModal, renderPersonasGrid, showToast } from './ui.js';
import { analyzeImportDuplicates, ensureXlsxLoaded, findDuplicateGroups, getTodayFormatted, parseWorkbookSheets, readExcelWorkbook } from './utils.js';
import { animateModalOpen, attachMagneticCards } from './motion.js';
import {
  DELETE_PROFILE_PIN,
  btnCleanAllDuplicates,
  btnConfirmImport,
  btnConfirmRestoreBackup,
  btnDownloadBackup,
  btnDuplicatesPill,
  btnOpenRestoreBackup,
  btnToggleSort,
  clearBackdrop,
  clearListModal,
  clearModalText,
  dropZone,
  duplicatesBackdrop,
  duplicatesListContainer,
  duplicatesModal,
  excelFileInput,
  getPersonaExpedientes,
  importBackdrop,
  importDupBanner,
  importFileCount,
  importFileName,
  importModal,
  importSheetGroup,
  importSheetSelect,
  importSummary,
  personasGrid,
  popModalHistory,
  pushModalHistory,
  restoreBackupBackdrop,
  restoreBackupError,
  restoreBackupFile,
  restoreBackupForm,
  restoreBackupModal,
  restoreBackupPin,
  restoreFileSummary,
  sortToggleLabel,
  state,
  triggerInputShake
} from './state.js';

let onWorkspaceChanged = () => {};
let onOpenCreate = () => {};
let onApplySyncFeedback = () => {};
let pendingRestorePayload = null;

function openImportModal() {
  ensureXlsxLoaded().catch(() => {});
  state.pendingWorkbook = null;
  state.pendingImportRecords = [];
  excelFileInput.value = '';
  importSummary.classList.add('hidden');
  importSheetGroup.classList.add('hidden');
  importSheetSelect.innerHTML = '';
  btnConfirmImport.disabled = true;
  btnConfirmImport.textContent = 'Importar';

  importBackdrop.classList.remove('hidden');
  importModal.classList.remove('hidden');
  animateModalOpen(importModal);
  pushModalHistory('import');
}

function closeImportModal(silent = false) {
  state.pendingWorkbook = null;
  state.pendingImportRecords = [];
  if (importDupBanner) {
    importDupBanner.classList.add('hidden');
    importDupBanner.textContent = '';
  }
  importBackdrop.classList.add('hidden');
  importModal.classList.add('hidden');
  if (!silent) popModalHistory('import');
}

function openDuplicatesModal() {
  const { groups } = findDuplicateGroups(getPersonaExpedientes());
  renderDuplicatesModal(groups, { isReadOnly: !state.editorMode });
  duplicatesBackdrop.classList.remove('hidden');
  duplicatesModal.classList.remove('hidden');
  animateModalOpen(duplicatesModal);
  pushModalHistory('duplicates');
}

function closeDuplicatesModal(silent = false) {
  duplicatesBackdrop.classList.add('hidden');
  duplicatesModal.classList.add('hidden');
  if (!silent) popModalHistory('duplicates');
}


function openRestoreBackupModal() {
  pendingRestorePayload = null;
  restoreBackupForm.reset();
  restoreFileSummary.textContent = '';
  restoreFileSummary.classList.add('hidden');
  restoreBackupError.classList.add('hidden');
  restoreBackupPin.classList.remove('is-shaking');
  restoreBackupBackdrop.classList.remove('hidden');
  restoreBackupModal.classList.remove('hidden');
  animateModalOpen(restoreBackupModal);
  pushModalHistory('restoreBackup');
}

function closeRestoreBackupModal(silent = false) {
  pendingRestorePayload = null;
  restoreBackupBackdrop.classList.add('hidden');
  restoreBackupModal.classList.add('hidden');
  if (!silent) popModalHistory('restoreBackup');
}

function downloadFullBackupFile() {
  const payload = createFullBackupPayload();
  const dateSlug = getTodayFormatted().split('/').reverse().join('-');
  const blob = new Blob([JSON.stringify(payload, null, 2)], {
    type: 'application/json;charset=utf-8'
  });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = `respaldo-expedientes-${dateSlug}.json`;
  document.body.appendChild(a);
  a.click();
  document.body.removeChild(a);
  URL.revokeObjectURL(url);
  showToast('Respaldo completo descargado');
}

function updateImportSelection(sheetSelection) {
  if (!state.pendingWorkbook) return;
  const records = parseWorkbookSheets(state.pendingWorkbook, {
    sheetSelection,
    activePersonaId: state.activePersonaId
  });
  state.pendingImportRecords = records;

  if (!records.length) {
    importFileCount.textContent = '0 expedientes';
    if (importDupBanner) importDupBanner.classList.add('hidden');
    btnConfirmImport.disabled = true;
    btnConfirmImport.textContent = 'Importar';
    showToast('No se encontraron expedientes válidos en la hoja seleccionada');
    return;
  }

  const { newCount, existingCount, internalDupCount } = analyzeImportDuplicates(
    records,
    getPersonaExpedientes()
  );

  if (importDupBanner) {
    const parts = [`${newCount} ${newCount === 1 ? 'nuevo' : 'nuevos'}`];
    if (existingCount > 0) {
      parts.push(`${existingCount} ya ${existingCount === 1 ? 'existente' : 'existentes'}`);
    }
    if (internalDupCount > 0) {
      parts.push(`${internalDupCount} ${internalDupCount === 1 ? 'repetido' : 'repetidos'} en el Excel`);
    }
    importDupBanner.textContent = parts.join(' · ');
    importDupBanner.classList.toggle('has-duplicates', existingCount > 0 || internalDupCount > 0);
    importDupBanner.classList.remove('hidden');
  }

  importFileCount.textContent =
    records.length === 1 ? '1 expediente' : `${records.length} expedientes`;
  btnConfirmImport.disabled = false;
  btnConfirmImport.textContent = `Importar (${records.length})`;
}

async function handleExcelFileSelected(file) {
  if (!file) return;
  try {
    const { workbook, sheetNames } = await readExcelWorkbook(file);
    if (!sheetNames.length) {
      showToast('El archivo Excel no contiene hojas');
      return;
    }

    state.pendingWorkbook = workbook;
    importFileName.textContent = file.name;

    if (sheetNames.length > 1) {
      const optionsHtml = [
        `<option value="__ALL__">Todas las pestañas (${sheetNames.length})</option>`,
        ...sheetNames.map((name) => `<option value="${name.replace(/"/g, '&quot;')}">${name}</option>`)
      ].join('');
      importSheetSelect.innerHTML = optionsHtml;
      importSheetGroup.classList.remove('hidden');
      updateImportSelection('__ALL__');
    } else {
      importSheetGroup.classList.add('hidden');
      updateImportSelection(sheetNames[0]);
    }

    importSummary.classList.remove('hidden');
  } catch (err) {
    console.error(err);
    showToast(err.message || 'Error al leer el archivo Excel');
  }
}

// Clear List Modal
function openClearModal() {
  const personaItems = getPersonaExpedientes();
  if (!personaItems.length) {
    showToast('La lista ya está vacía');
    return;
  }
  const persona = state.personas.find((p) => p.id === state.activePersonaId);
  clearModalText.textContent = `¿Seguro que deseas vaciar los ${personaItems.length} expedientes de ${persona ? persona.nombre : 'esta lista'}? Podrás volver a cargar un archivo Excel cuando quieras.`;
  clearBackdrop.classList.remove('hidden');
  clearListModal.classList.remove('hidden');
  animateModalOpen(clearListModal);
  pushModalHistory('clear');
}

function closeClearModal(silent = false) {
  clearBackdrop.classList.add('hidden');
  clearListModal.classList.add('hidden');
  if (!silent) popModalHistory('clear');
}


export {
  closeClearModal,
  closeDuplicatesModal,
  closeImportModal,
  closeRestoreBackupModal,
  openClearModal,
  openDuplicatesModal,
  openImportModal,
  openRestoreBackupModal
};

export function bindImportBackupEvents({ refreshWorkspace, applySyncFeedback, openCreateModal } = {}) {
  if (typeof refreshWorkspace === 'function') onWorkspaceChanged = refreshWorkspace;
  if (typeof applySyncFeedback === 'function') onApplySyncFeedback = applySyncFeedback;
  if (typeof openCreateModal === 'function') onOpenCreate = openCreateModal;
  // Import Excel Triggers
  document.getElementById('btnImportExcel').addEventListener('click', openImportModal);
  document.getElementById('btnEmptyImport').addEventListener('click', openImportModal);
  document.getElementById('btnEmptyNew').addEventListener('click', () => onOpenCreate());
  document.getElementById('btnCloseImportModal').addEventListener('click', () => closeImportModal());
  document.getElementById('btnCancelImportModal').addEventListener('click', () => closeImportModal());
  importBackdrop.addEventListener('click', () => closeImportModal());

  dropZone.addEventListener('click', () => excelFileInput.click());
  dropZone.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' || e.key === ' ') {
      e.preventDefault();
      excelFileInput.click();
    }
  });
  dropZone.addEventListener('dragover', (e) => {
    e.preventDefault();
    dropZone.classList.add('is-dragover');
  });
  dropZone.addEventListener('dragleave', () => {
    dropZone.classList.remove('is-dragover');
  });
  dropZone.addEventListener('drop', (e) => {
    e.preventDefault();
    dropZone.classList.remove('is-dragover');
    const file = e.dataTransfer?.files?.[0];
    if (file) handleExcelFileSelected(file);
  });

  excelFileInput.addEventListener('change', (e) => {
    const file = e.target.files?.[0];
    if (file) handleExcelFileSelected(file);
  });

  importSheetSelect.addEventListener('change', (e) => {
    updateImportSelection(e.target.value);
  });

  btnToggleSort.addEventListener('click', () => {
    state.sortMode = state.sortMode === 'completeness' ? 'original' : 'completeness';
    sortToggleLabel.textContent =
      state.sortMode === 'completeness' ? 'Más completos primero' : 'Orden original';
    onWorkspaceChanged();
  });

  btnConfirmImport.addEventListener('click', async () => {
    if (!state.pendingImportRecords.length) return;
    const mode = document.querySelector('input[name="importMode"]:checked')?.value || 'skip';
    const { newCount } = analyzeImportDuplicates(state.pendingImportRecords, getPersonaExpedientes());
    const count = mode === 'skip' ? newCount : state.pendingImportRecords.length;

    btnConfirmImport.disabled = true;
    btnConfirmImport.textContent = 'Importando...';
    try {
      state.expedientes = await bulkImportExpedientes(state.pendingImportRecords, {
        personaId: state.activePersonaId || 'gabriel',
        mode
      });
      onWorkspaceChanged();
      closeImportModal();
      const baseMsg =
        mode === 'skip' && count === 0
          ? 'No hubo expedientes nuevos por importar (duplicados omitidos)'
          : count === 1
            ? 'Se importó 1 expediente correctamente'
            : `Se importaron ${count} expedientes correctamente`;
      const syncMode = getSyncState().mode;
      const fullMsg =
        syncMode === 'pending' || syncMode === 'error'
          ? `${baseMsg} (pendiente de sincronizar)`
          : baseMsg;

      showToast(fullMsg, {
        duration: 15000,
        actionLabel: 'Deshacer',
        onAction: async () => {
          try {
            const undoRes = await undoLastImport();
            state.expedientes = undoRes.records;
            onWorkspaceChanged();
            showToast('Se deshizo la última importación');
          } catch (undoErr) {
            console.error(undoErr);
            showToast(undoErr.message || 'No se pudo deshacer la importación');
          }
        }
      });
    } catch (err) {
      console.error(err);
      showToast('Error al importar expedientes');
      btnConfirmImport.disabled = false;
      btnConfirmImport.textContent = `Importar (${state.pendingImportRecords.length})`;
    }
  });

  // Full Backup & Restore Triggers
  btnDownloadBackup.addEventListener('click', downloadFullBackupFile);
  btnOpenRestoreBackup.addEventListener('click', openRestoreBackupModal);
  document.getElementById('btnCloseRestoreBackupModal').addEventListener('click', () => closeRestoreBackupModal());
  document.getElementById('btnCancelRestoreBackup').addEventListener('click', () => closeRestoreBackupModal());
  restoreBackupBackdrop.addEventListener('click', () => closeRestoreBackupModal());

  restoreBackupFile.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    pendingRestorePayload = null;
    restoreFileSummary.classList.add('hidden');
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      if (!parsed || !Array.isArray(parsed.personas) || !Array.isArray(parsed.expedientes)) {
        throw new Error('Formato inválido');
      }
      pendingRestorePayload = parsed;
      restoreFileSummary.textContent = `Archivo listo: ${parsed.personas.length} perfiles y ${parsed.expedientes.length} expedientes.`;
      restoreFileSummary.classList.remove('hidden');
    } catch {
      showToast('El archivo seleccionado no es un respaldo válido');
      restoreBackupFile.value = '';
    }
  });

  restoreBackupForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!pendingRestorePayload) {
      showToast('Selecciona un archivo de respaldo válido primero');
      return;
    }
    const pin = restoreBackupPin.value.trim();
    if (pin !== DELETE_PROFILE_PIN) {
      restoreBackupError.classList.remove('hidden');
      triggerInputShake(restoreBackupPin);
      restoreBackupPin.focus();
      restoreBackupPin.select();
      return;
    }

    btnConfirmRestoreBackup.disabled = true;
    btnConfirmRestoreBackup.textContent = 'Restaurando...';
    try {
      const restored = await restoreFromBackupPayload(pendingRestorePayload);
      state.personas = restored.personas;
      state.grupos = restored.grupos;
      state.expedientes = restored.expedientes;
      renderPersonasGrid(state.personas, state.expedientes);
      attachMagneticCards(personasGrid);
      closeRestoreBackupModal();
      showToast('Respaldo restaurado correctamente');
    } catch (err) {
      console.error(err);
      showToast(err.message || 'Error al restaurar el respaldo');
    } finally {
      btnConfirmRestoreBackup.disabled = false;
      btnConfirmRestoreBackup.textContent = 'Restaurar';
    }
  });

  // Duplicates Scanner Triggers
  btnDuplicatesPill.addEventListener('click', openDuplicatesModal);
  document.getElementById('btnCloseDuplicatesModal').addEventListener('click', () => closeDuplicatesModal());
  duplicatesBackdrop.addEventListener('click', () => closeDuplicatesModal());

  duplicatesListContainer.addEventListener('click', async (e) => {
    const delBtn = e.target.closest('[data-action="delete-dup-copy"]');
    if (!delBtn || !state.editorMode) return;
    const idToDelete = delBtn.dataset.id;
    const { groups } = findDuplicateGroups(getPersonaExpedientes());
    const parentGroup = groups.find((g) => g.items.some((i) => i.id === idToDelete));
    if (!parentGroup || parentGroup.items.length <= 1) {
      showToast('Debe conservarse al menos una copia del expediente');
      return;
    }

    delBtn.disabled = true;
    delBtn.textContent = 'Eliminando...';
    try {
      const res = await deleteExpediente(idToDelete);
      state.expedientes = state.expedientes.filter((exp) => exp.id !== idToDelete);
      onWorkspaceChanged();
      onApplySyncFeedback(res, 'Copia duplicada eliminada');
    } catch (err) {
      console.error(err);
      showToast('Error al eliminar copia');
      delBtn.disabled = false;
      delBtn.textContent = 'Eliminar copia';
    }
  });

  btnCleanAllDuplicates.addEventListener('click', async () => {
    if (!state.editorMode) return;
    const { groups } = findDuplicateGroups(getPersonaExpedientes());
    const idsToDelete = groups.flatMap((g) => g.items.slice(1).map((item) => item.id));
    if (!idsToDelete.length) return;

    btnCleanAllDuplicates.disabled = true;
    btnCleanAllDuplicates.textContent = 'Limpiando...';
    try {
      const res = await deleteMultipleExpedientes(idsToDelete);
      state.expedientes = res.records || state.expedientes.filter((exp) => !idsToDelete.includes(exp.id));
      onWorkspaceChanged();
      const count = idsToDelete.length;
      onApplySyncFeedback(
        res,
        count === 1 ? 'Se eliminó 1 copia duplicada' : `Se eliminaron ${count} copias duplicadas`
      );
    } catch (err) {
      console.error(err);
      showToast('Error al limpiar duplicados');
    } finally {
      btnCleanAllDuplicates.disabled = false;
      btnCleanAllDuplicates.textContent = 'Limpiar todos (conservar el más completo)';
    }
  });

  // Clear List Triggers
  document.getElementById('btnClearList').addEventListener('click', openClearModal);
  document.getElementById('btnCloseClearModal').addEventListener('click', () => closeClearModal());
  document.getElementById('btnCancelClearModal').addEventListener('click', () => closeClearModal());
  clearBackdrop.addEventListener('click', () => closeClearModal());

  document.getElementById('btnConfirmClearList').addEventListener('click', async () => {
    try {
      state.expedientes = await clearExpedientesForPersona(state.activePersonaId || 'gabriel');
      state.especialidad = 'Todas';
      onWorkspaceChanged();
      closeClearModal();
      const syncMode = getSyncState().mode;
      showToast(
        syncMode === 'pending' || syncMode === 'error'
          ? 'Lista vaciada localmente (pendiente de sincronizar)'
          : 'Lista vaciada correctamente'
      );
    } catch (err) {
      console.error(err);
      showToast('Error al vaciar la lista');
    }
  });

}
