import { getGruposForPersona } from './api.js';
import { getCompletenessScore, matchesGrupoSection } from './utils.js';
import { animateModalOpen } from './motion.js';

export const DELETE_PROFILE_PIN = '1234';

// Contraseñas de Modo Editor por perfil (insensible a mayúsculas; vacío = sin contraseña)
export const DEFAULT_EDITOR_PIN = '';
export const EDITOR_PINS_BY_PERSONA = {
  adriana: '1432'
};

const EDITOR_SESSION_KEY = 'expedientes_editor_unlocked_v1';
const ADMIN_SETTINGS_KEY = 'expedientes_admin_settings_v1';
export const ADMIN_PIN = '1234';
export const DEFAULT_ADMIN_SETTINGS = {
  showSortToggle: false,
  showDriveConfig: false,
  showEstadoCol: false
};
let adminUnlockedInSession = false;
export const AUTO_SYNC_INTERVAL_MS = 20000;
export const FOCUS_SYNC_THROTTLE_MS = 2000;

export const state = {
  personas: [],
  grupos: [],
  activePersonaId: null,
  editorMode: false,
  expedientes: [],
  especialidad: 'Todas',
  activeGrupo: null,
  filter: 'todos',
  search: '',
  sortMode: 'completeness',
  editingId: null,
  manualSpecialtyOverride: false,
  pendingWorkbook: null,
  pendingImportRecords: [],
  pendingDeletePersonaId: null
};

// Views
export const welcomeScreen = document.getElementById('welcomeScreen');
export const appShell = document.getElementById('appShell');
export const personasGrid = document.getElementById('personasGrid');

// Add Persona Modal
export const personaBackdrop = document.getElementById('personaBackdrop');
export const addPersonaModal = document.getElementById('addPersonaModal');
export const addPersonaForm = document.getElementById('addPersonaForm');

// Topbar & Sidebar
export const syncStatus = document.getElementById('syncStatus');
export const syncSpinner = document.getElementById('syncSpinner');
export const syncStatusText = document.getElementById('syncStatusText');
export const welcomeSyncStatus = document.getElementById('welcomeSyncStatus');
export const welcomeSyncSpinner = document.getElementById('welcomeSyncSpinner');
export const welcomeSyncText = document.getElementById('welcomeSyncText');
export const sidebarSyncStatus = document.getElementById('sidebarSyncStatus');
export const sidebarSyncSpinner = document.getElementById('sidebarSyncSpinner');
export const sidebarSyncText = document.getElementById('sidebarSyncText');
export const sidebarSyncMeta = document.getElementById('sidebarSyncMeta');
export const personaSwitcher = document.getElementById('personaSwitcher');
export const btnSwitchPersona = document.getElementById('btnSwitchPersona');
export const personaPopover = document.getElementById('personaPopover');
export const personaPopoverList = document.getElementById('personaPopoverList');
export const activePersonaAvatar = document.getElementById('activePersonaAvatar');
export const activePersonaName = document.getElementById('activePersonaName');
export const accountSwitchBackdrop = document.getElementById('accountSwitchBackdrop');
export const accountSwitchSheet = document.getElementById('accountSwitchSheet');
export const accountSheetList = document.getElementById('accountSheetList');
export const sidebar = document.getElementById('sidebar');
export const sidebarBackdrop = document.getElementById('sidebarBackdrop');
export const sidebarNav = document.getElementById('sidebarNav');
export const workspaceTitle = document.getElementById('workspaceTitle');
export const workspaceSubtitle = document.getElementById('workspaceSubtitle');

// Toolbar & List
export const searchInput = document.getElementById('searchInput');
export const btnClearSearch = document.getElementById('btnClearSearch');
export const segmentButtons = document.querySelectorAll('.segment-btn');
export const loadingBar = document.getElementById('loadingBar');

// Wide Modal (Create / Edit)
export const modalBackdrop = document.getElementById('modalBackdrop');
export const expedienteModal = document.getElementById('expedienteModal');
export const expedienteForm = document.getElementById('expedienteForm');
export const modalTitle = document.getElementById('modalTitle');
export const modalSubtitle = document.getElementById('modalSubtitle');
export const modalSpecialtyBadge = document.getElementById('modalSpecialtyBadge');
export const btnSubmitModal = document.getElementById('btnSubmitModal');

export const fieldId = document.getElementById('field_id');
export const fieldExpediente = document.getElementById('field_expediente');
export const fieldEspecialidad = document.getElementById('field_especialidad');
export const fieldMateria = document.getElementById('field_materia');
export const fieldJuzgado = document.getElementById('field_juzgado_sala');
export const fieldEspecialista = document.getElementById('field_especialista_legal');
export const fieldGrupo = document.getElementById('field_grupo');
export const fieldDemandante = document.getElementById('field_demandante');
export const fieldDemandado = document.getElementById('field_demandado');
export const patrocinadoSegmented = document.getElementById('patrocinadoSegmented');
export const fieldTelefono = document.getElementById('field_telefono_demandante');
export const fieldUltimaRes = document.getElementById('field_ultima_resolucion');
export const fieldFechaUltima = document.getElementById('field_fecha_ultima');
export const fieldFechaRevision = document.getElementById('field_fecha_revision');
export const fieldNotas = document.getElementById('field_notas');
export const fieldRevisado = document.getElementById('field_revisado');
export const fieldPendiente = document.getElementById('field_pendiente');
export const fieldArchivado = document.getElementById('field_archivado');

export const modalCopyPhone = document.getElementById('modalCopyPhone');
export const modalWhatsapp = document.getElementById('modalWhatsapp');

// Delete Controls
export const modalDeleteZone = document.getElementById('modalDeleteZone');
export const btnAskDelete = document.getElementById('btnAskDelete');
export const deleteConfirm = document.getElementById('deleteConfirm');
export const btnCancelDelete = document.getElementById('btnCancelDelete');
export const btnConfirmDelete = document.getElementById('btnConfirmDelete');

// Import Excel Modal Controls
export const importBackdrop = document.getElementById('importBackdrop');
export const importModal = document.getElementById('importModal');
export const dropZone = document.getElementById('dropZone');
export const excelFileInput = document.getElementById('excelFileInput');
export const importSummary = document.getElementById('importSummary');
export const importFileName = document.getElementById('importFileName');
export const importFileCount = document.getElementById('importFileCount');
export const importSheetGroup = document.getElementById('importSheetGroup');
export const importSheetSelect = document.getElementById('importSheetSelect');
export const btnConfirmImport = document.getElementById('btnConfirmImport');
export const btnToggleSort = document.getElementById('btnToggleSort');
export const sortToggleLabel = document.getElementById('sortToggleLabel');
export const btnDuplicatesPill = document.getElementById('btnDuplicatesPill');
export const duplicatesPillLabel = document.getElementById('duplicatesPillLabel');
export const expDupWarnings = document.getElementById('expDupWarnings');
export const importDupBanner = document.getElementById('importDupBanner');

// Duplicates Scanner Modal Controls
export const duplicatesBackdrop = document.getElementById('duplicatesBackdrop');
export const duplicatesModal = document.getElementById('duplicatesModal');
export const duplicatesListContainer = document.getElementById('duplicatesListContainer');
export const btnCleanAllDuplicates = document.getElementById('btnCleanAllDuplicates');

// Actuaciones (Resoluciones & Escritos) Modal Controls
export const actuacionesBackdrop = document.getElementById('actuacionesBackdrop');
export const actuacionesModal = document.getElementById('actuacionesModal');
export const actuacionesModalSubtitle = document.getElementById('actuacionesModalSubtitle');
export const actuacionesTabBar = document.getElementById('actuacionesTabBar');
export const actuacionForm = document.getElementById('actuacionForm');
export const actTituloInput = document.getElementById('act_titulo');
export const actFechaInput = document.getElementById('act_fecha');
export const actSumillaInput = document.getElementById('act_sumilla');
export const btnActFechaHoy = document.getElementById('btnActFechaHoy');
export const btnCancelActEdit = document.getElementById('btnCancelActEdit');
export const btnSubmitActuacion = document.getElementById('btnSubmitActuacion');
export const actuacionesList = document.getElementById('actuacionesList');
export const btnOpenDriveConfig = document.getElementById('btnOpenDriveConfig');
export const driveStatusDot = document.getElementById('driveStatusDot');
export const actFileInput = document.getElementById('actFileInput');
export const btnChooseActFile = document.getElementById('btnChooseActFile');
export const btnChooseActFileText = document.getElementById('btnChooseActFileText');
export const actFileChip = document.getElementById('actFileChip');
export const actFileName = document.getElementById('actFileName');
export const actFileSize = document.getElementById('actFileSize');
export const btnRemoveActFile = document.getElementById('btnRemoveActFile');
export const actDriveHint = document.getElementById('actDriveHint');
export const btnDriveHintConfig = document.getElementById('btnDriveHintConfig');

// Document Viewer Modal Controls
export const docViewerBackdrop = document.getElementById('docViewerBackdrop');
export const docViewerModal = document.getElementById('docViewerModal');
export const docViewerTitle = document.getElementById('docViewerTitle');
export const docViewerSubtitle = document.getElementById('docViewerSubtitle');
export const docViewerLoading = document.getElementById('docViewerLoading');
export const docViewerFrame = document.getElementById('docViewerFrame');
export const btnDocDownload = document.getElementById('btnDocDownload');
export const btnDocOpenTab = document.getElementById('btnDocOpenTab');

// Drive Config Modal Controls
export const driveConfigBackdrop = document.getElementById('driveConfigBackdrop');
export const driveConfigModal = document.getElementById('driveConfigModal');
export const driveConfigForm = document.getElementById('driveConfigForm');
export const driveScriptUrlInput = document.getElementById('drive_script_url');
export const driveScriptSecretInput = document.getElementById('drive_script_secret');
export const driveConfigStatusBanner = document.getElementById('driveConfigStatusBanner');
export const driveConfigStatusText = document.getElementById('driveConfigStatusText');
export const btnTestDriveConfig = document.getElementById('btnTestDriveConfig');

export const actuacionesState = {
  expedienteId: null,
  tab: 'resoluciones',
  editingEntryId: null,
  pendingFile: null,
  existingArchivo: null,
  originalArchivoId: ''
};

// Backup & Restore Controls
export const avatarModal = document.getElementById('avatarModal');
export const btnDownloadBackup = document.getElementById('btnDownloadBackup');
export const btnOpenRestoreBackup = document.getElementById('btnOpenRestoreBackup');
export const restoreBackupBackdrop = document.getElementById('restoreBackupBackdrop');
export const restoreBackupModal = document.getElementById('restoreBackupModal');
export const restoreBackupForm = document.getElementById('restoreBackupForm');
export const restoreBackupFile = document.getElementById('restore_backup_file');
export const restoreFileSummary = document.getElementById('restoreFileSummary');
export const restoreBackupPin = document.getElementById('restore_backup_pin');
export const restoreBackupError = document.getElementById('restoreBackupError');
export const btnConfirmRestoreBackup = document.getElementById('btnConfirmRestoreBackup');

// Clear List Modal Controls
export const clearBackdrop = document.getElementById('clearBackdrop');
export const clearListModal = document.getElementById('clearListModal');
export const clearModalText = document.getElementById('clearModalText');

// Delete Persona Modal Controls
export const deletePersonaBackdrop = document.getElementById('deletePersonaBackdrop');
export const deletePersonaModal = document.getElementById('deletePersonaModal');
export const deletePersonaTitle = document.getElementById('deletePersonaTitle');
export const deletePersonaWarning = document.getElementById('deletePersonaWarning');
export const deletePersonaForm = document.getElementById('deletePersonaForm');
export const deletePersonaPin = document.getElementById('delete_persona_pin');
export const deletePersonaError = document.getElementById('deletePersonaError');
export const btnConfirmDeletePersona = document.getElementById('btnConfirmDeletePersona');

// Add Grupo Modal Controls
export const grupoBackdrop = document.getElementById('grupoBackdrop');
export const addGrupoModal = document.getElementById('addGrupoModal');
export const addGrupoForm = document.getElementById('addGrupoForm');
export const grupoNombreInput = document.getElementById('grupo_nombre');

// Editor Mode & PIN Modal Controls
export const btnModeRead = document.getElementById('btnModeRead');
export const btnModeEdit = document.getElementById('btnModeEdit');
export const btnCancelModal = document.getElementById('btnCancelModal');
export const btnFechaHoy = document.getElementById('btnFechaHoy');
export const editorPinBackdrop = document.getElementById('editorPinBackdrop');
export const editorPinModal = document.getElementById('editorPinModal');
export const editorPinTitle = document.getElementById('editorPinTitle');
export const editorPinSubtitle = document.getElementById('editorPinSubtitle');
export const editorPinForm = document.getElementById('editorPinForm');
export const editorPinInput = document.getElementById('editor_pin_input');
export const editorPinError = document.getElementById('editorPinError');

// Admin Panel Controls
export const adminPanelBackdrop = document.getElementById('adminPanelBackdrop');
export const adminPanelModal = document.getElementById('adminPanelModal');
export const adminPanelSubtitle = document.getElementById('adminPanelSubtitle');
export const adminPinForm = document.getElementById('adminPinForm');
export const adminPinInput = document.getElementById('admin_pin_input');
export const adminPinError = document.getElementById('adminPinError');
export const adminControlsBody = document.getElementById('adminControlsBody');
export const adminToggleSort = document.getElementById('adminToggleSort');
export const adminToggleDrive = document.getElementById('adminToggleDrive');
export const adminToggleEstado = document.getElementById('adminToggleEstado');

export function loadAdminSettings() {
  try {
    const raw = localStorage.getItem(ADMIN_SETTINGS_KEY);
    if (!raw) return { ...DEFAULT_ADMIN_SETTINGS };
    const parsed = JSON.parse(raw);
    return {
      showSortToggle: Boolean(parsed?.showSortToggle),
      showDriveConfig: Boolean(parsed?.showDriveConfig),
      showEstadoCol: Boolean(parsed?.showEstadoCol)
    };
  } catch {
    return { ...DEFAULT_ADMIN_SETTINGS };
  }
}

export function saveAdminSettings(settings) {
  try {
    localStorage.setItem(ADMIN_SETTINGS_KEY, JSON.stringify(settings));
  } catch {
    // Ignorar si localStorage no está disponible
  }
}

export function applyAdminSettings(settings = loadAdminSettings()) {
  document.body.classList.toggle('hide-sort-toggle', !settings.showSortToggle);
  document.body.classList.toggle('hide-drive-config', !settings.showDriveConfig);
  document.body.classList.toggle('hide-estado-col', !settings.showEstadoCol);
  if (!settings.showEstadoCol && state.filter !== 'todos') {
    state.filter = 'todos';
    segmentButtons.forEach((b) => {
      const isTodos = b.dataset.filter === 'todos';
      b.classList.toggle('active', isTodos);
      b.setAttribute('aria-selected', isTodos ? 'true' : 'false');
    });
  }
  if (adminToggleSort) adminToggleSort.checked = Boolean(settings.showSortToggle);
  if (adminToggleDrive) adminToggleDrive.checked = Boolean(settings.showDriveConfig);
  if (adminToggleEstado) adminToggleEstado.checked = Boolean(settings.showEstadoCol);
}

export function showAdminControlsView() {
  const settings = loadAdminSettings();
  applyAdminSettings(settings);
  adminPinForm?.classList.add('hidden');
  adminControlsBody?.classList.remove('hidden');
  if (adminPanelSubtitle) {
    adminPanelSubtitle.textContent = '';
  }
}

export function openAdminPanelModal() {
  if (!adminPanelModal || !adminPanelBackdrop) return;
  adminPinForm?.reset();
  adminPinError?.classList.add('hidden');
  adminPinInput?.classList.remove('is-shaking');

  if (adminUnlockedInSession) {
    showAdminControlsView();
  } else {
    adminControlsBody?.classList.add('hidden');
    adminPinForm?.classList.remove('hidden');
    if (adminPanelSubtitle) {
      adminPanelSubtitle.textContent = 'Ingresa el PIN';
    }
  }

  adminPanelBackdrop.classList.remove('hidden');
  adminPanelModal.classList.remove('hidden');
  animateModalOpen(adminPanelModal);
  pushModalHistory('adminPanel');
  if (!adminUnlockedInSession) {
    setTimeout(() => adminPinInput?.focus(), 20);
  }
}

export function closeAdminPanelModal(silent = false) {
  adminPanelBackdrop?.classList.add('hidden');
  adminPanelModal?.classList.add('hidden');
  if (!silent) popModalHistory('adminPanel');
}

export function getEditorPinForPersona(persona) {
  const keys = [
    String(persona?.id || '').trim().toLowerCase(),
    String(persona?.nombre || '').trim().toLowerCase()
  ].filter(Boolean);
  for (const key of keys) {
    if (Object.prototype.hasOwnProperty.call(EDITOR_PINS_BY_PERSONA, key)) {
      return EDITOR_PINS_BY_PERSONA[key];
    }
  }
  return DEFAULT_EDITOR_PIN;
}

export function isEditorUnlockedInSession(personaId) {
  if (!personaId) return false;
  try {
    return sessionStorage.getItem(EDITOR_SESSION_KEY) === String(personaId).toLowerCase();
  } catch {
    return false;
  }
}

export function setEditorUnlockedInSession(personaId) {
  try {
    if (personaId) {
      sessionStorage.setItem(EDITOR_SESSION_KEY, String(personaId).toLowerCase());
    }
  } catch {
    // Ignorar si sessionStorage no está disponible
  }
}

export function clearEditorUnlockedSession() {
  try {
    sessionStorage.removeItem(EDITOR_SESSION_KEY);
  } catch {
    // Ignorar
  }
}

export function applyModeUiState() {
  const isReadOnly = !state.editorMode;
  appShell.classList.toggle('is-read-mode', isReadOnly);
  btnModeRead.classList.toggle('active', isReadOnly);
  btnModeRead.setAttribute('aria-selected', String(isReadOnly));
  btnModeEdit.classList.toggle('active', !isReadOnly);
  btnModeEdit.setAttribute('aria-selected', String(!isReadOnly));
}

const STATUS_CLASSES = ['is-synced', 'is-syncing', 'is-pending', 'is-error'];

function applyStatusClasses(el, mode) {
  if (!el) return;
  el.classList.remove(...STATUS_CLASSES);
  el.classList.add(`is-${mode}`);
}

export function updateSyncUi(syncState) {
  const isSyncing = syncState.mode === 'syncing';

  [
    { el: syncStatus, spinner: syncSpinner, text: syncStatusText },
    { el: welcomeSyncStatus, spinner: welcomeSyncSpinner, text: welcomeSyncText },
    { el: sidebarSyncStatus, spinner: sidebarSyncSpinner, text: sidebarSyncText }
  ].forEach(({ el, spinner, text }) => {
    if (!el) return;
    applyStatusClasses(el, syncState.mode);
    const dot = el.querySelector('.sync-dot');
    if (dot) dot.classList.toggle('hidden', isSyncing);
    if (spinner) spinner.classList.toggle('hidden', !isSyncing);
    if (text) text.textContent = syncState.message;
  });

  if (sidebarSyncMeta) {
    sidebarSyncMeta.textContent =
      syncState.mode === 'syncing'
        ? 'Actualizando...'
        : syncState.mode === 'pending'
          ? 'Cambios locales'
          : syncState.mode === 'error'
            ? 'Sin conexión'
            : 'Sincronizado';
  }
}

export function getPersonaExpedientes() {
  return state.expedientes.filter((item) => item.encargado === state.activePersonaId);
}

export function getSpecialtyExpedientes() {
  const personaItems = getPersonaExpedientes();
  if (!state.activeGrupo && state.especialidad === 'Archivados') {
    return personaItems.filter((item) => item.archivado);
  }
  const activeItems = personaItems.filter((item) => !item.archivado);
  if (state.activeGrupo) {
    return activeItems.filter((item) => matchesGrupoSection(item, state.activeGrupo));
  }
  if (state.especialidad === 'Todas') return activeItems;
  return activeItems.filter((item) => item.especialidad === state.especialidad);
}

export function getFilteredExpedientes() {
  const scoped = getSpecialtyExpedientes();
  const isArchiveView = state.especialidad === 'Archivados';
  const query = state.search.trim().toLowerCase();

  const filtered = scoped.filter((item) => {
    if (!isArchiveView) {
      if (state.filter === 'pendientes' && !item.pendiente) return false;
      if (state.filter === 'revisados' && !item.revisado) return false;
      if (state.filter === 'sin_revisar' && item.revisado) return false;
    }

    if (!query) return true;

    const searchable = [
      item.expediente,
      item.especialidad,
      item.grupo,
      item.demandante,
      item.demandado,
      item.materia,
      item.juzgado_sala
    ]
      .join(' ')
      .toLowerCase();

    return searchable.includes(query);
  });

  if (state.sortMode === 'completeness') {
    return [...filtered].sort((a, b) => getCompletenessScore(b) - getCompletenessScore(a));
  }
  return filtered;
}

// ==========================================================================
// Asistente Jurídico IA Flotante (solo en sesión de perfil activo)
// ==========================================================================


export function getAdminUnlockedInSession() {
  return adminUnlockedInSession;
}

export function setAdminUnlockedInSession(val) {
  adminUnlockedInSession = Boolean(val);
}

export function isAnyModalOpen() {
  return [
    expedienteModal,
    addPersonaModal,
    importModal,
    clearListModal,
    deletePersonaModal,
    addGrupoModal,
    editorPinModal,
    avatarModal,
    duplicatesModal,
    restoreBackupModal,
    actuacionesModal,
    docViewerModal,
    driveConfigModal,
    adminPanelModal,
    accountSwitchSheet,
    document.getElementById('androidQuickSheet')
  ].some((modal) => modal && !modal.classList.contains('hidden'));
}

export function buildProfileHash(persona) {
  return `#/perfil/${encodeURIComponent(persona.nombre.trim())}`;
}

export function pushModalHistory(modalName) {
  const currentState = window.history.state || {
    view: state.activePersonaId ? 'workspace' : 'welcome',
    personaId: state.activePersonaId
  };
  if (currentState.modal === modalName) return;
  const nextState = { ...currentState, modal: modalName };
  const nextUrl = window.location.hash || '#/';
  if (currentState.modal) {
    window.history.replaceState(nextState, '', nextUrl);
  } else {
    window.history.pushState(nextState, '', nextUrl);
  }
}

export function popModalHistory(modalName) {
  if (window.history.state?.modal === modalName) {
    window.history.back();
  }
}

export function triggerInputShake(inputEl) {
  if (!inputEl || typeof inputEl.animate !== 'function') return;
  inputEl.animate(
    [
      { transform: 'translateX(0)' },
      { transform: 'translateX(-5px)' },
      { transform: 'translateX(5px)' },
      { transform: 'translateX(0)' }
    ],
    { duration: 220, easing: 'ease-out' }
  );
}