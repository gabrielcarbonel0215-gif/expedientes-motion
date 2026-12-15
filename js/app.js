import {
  createGrupo,
  createPersona,
  fetchGrupos,
  fetchPersonas,
  getCachedExpedientes,
  getGruposForPersona,
  getSyncState,
  subscribeSyncStatus,
  syncWithCloud,
  updateExpediente
} from './api.js';
import {
  applyAvatarToElement,
  getOrderedPersonas,
  renderDuplicatesModal,
  renderExpedientes,
  renderKpis,
  renderPersonasGrid,
  renderSidebar,
  showToast
} from './ui.js';
import { findDuplicateGroups, getTodayFormatted } from './utils.js';
import {
  animateModalOpen,
  animatePopoverOpen,
  initMotionEngine,
  playInitialBootOverlay,
  playWelcomeEntrance,
  playWorkspaceEntrance,
  refreshIcons,
  runViewTransition,
  scrambleText,
  spawnCopyBurst,
  syncThemeColorMeta,
  updateSlidingIndicator
} from './motion.js';
import {
  closeAndroidQuickSheet,
  initAndroidNavigation,
  initBottomSheetGestures,
  openAndroidQuickSheet,
  syncAndroidNavState
} from './android-gestures.js';
import {
  ADMIN_PIN,
  AUTO_SYNC_INTERVAL_MS,
  FOCUS_SYNC_THROTTLE_MS,
  accountSheetList,
  accountSwitchBackdrop,
  accountSwitchSheet,
  activePersonaAvatar,
  activePersonaName,
  actuacionesModal,
  addGrupoForm,
  addGrupoModal,
  addPersonaForm,
  addPersonaModal,
  adminControlsBody,
  adminPanelBackdrop,
  adminPanelModal,
  adminPinError,
  adminPinForm,
  adminPinInput,
  adminToggleDrive,
  adminToggleEstado,
  adminToggleSort,
  appShell,
  applyAdminSettings,
  applyModeUiState,
  avatarModal,
  btnModeEdit,
  btnModeRead,
  btnSwitchPersona,
  buildProfileHash,
  clearEditorUnlockedSession,
  clearListModal,
  closeAdminPanelModal,
  deletePersonaModal,
  docViewerModal,
  driveConfigModal,
  duplicatesModal,
  editorPinBackdrop,
  editorPinError,
  editorPinForm,
  editorPinInput,
  editorPinModal,
  editorPinSubtitle,
  editorPinTitle,
  expedienteModal,
  getAdminUnlockedInSession,
  getEditorPinForPersona,
  getFilteredExpedientes,
  getPersonaExpedientes,
  getSpecialtyExpedientes,
  grupoBackdrop,
  grupoNombreInput,
  importModal,
  isAnyModalOpen,
  isEditorUnlockedInSession,
  loadAdminSettings,
  loadingBar,
  openAdminPanelModal,
  personaBackdrop,
  personaPopover,
  personaPopoverList,
  personaSwitcher,
  popModalHistory,
  pushModalHistory,
  restoreBackupModal,
  saveAdminSettings,
  searchInput,
  segmentButtons,
  setAdminUnlockedInSession,
  setEditorUnlockedInSession,
  showAdminControlsView,
  sidebar,
  sidebarBackdrop,
  sidebarNav,
  state,
  triggerInputShake,
  updateSyncUi,
  welcomeScreen,
  workspaceSubtitle,
  workspaceTitle,
  btnClearSearch,
  btnDuplicatesPill,
  duplicatesPillLabel
} from './state.js';
import { aiState, bindAiEvents, closeAiPanel, loadAiHistory, openAiPanel, refreshAiContextOptions, renderAiMessages } from './ai-assistant.js';
import { bindAvatarEvents, closeAvatarModal, closeDeletePersonaModal, setWelcomeEditMode } from './avatar-studio.js';
import { bindActuacionesEvents, closeActuacionesModal, closeDocViewerModal, closeDriveConfigModal, openActuacionesModal, renderActuacionesModal } from './actuaciones.js';
import { bindImportBackupEvents, closeClearModal, closeDuplicatesModal, closeImportModal, closeRestoreBackupModal, openClearModal, openImportModal } from './import-backup.js';
import { bindExpedienteModalEvents, closeExpedienteModal, openCreateModal, openEditModal } from './expediente-modal.js';

let hasPlayedWelcomeIntro = false;
let lastScrambledTitle = '';

function refreshWorkspace() {
  if (!state.activePersonaId) return;
  const persona = state.personas.find((p) => p.id === state.activePersonaId);
  const personaItems = getPersonaExpedientes();
  const activePersonaItems = personaItems.filter((item) => !item.archivado);
  const specialtyItems = getSpecialtyExpedientes();
  const isArchiveView = !state.activeGrupo && state.especialidad === 'Archivados';

  const nextTitle = state.activeGrupo
    ? state.activeGrupo
    : state.especialidad === 'Todas'
      ? 'Todas'
      : state.especialidad;
  if (nextTitle !== lastScrambledTitle) {
    lastScrambledTitle = nextTitle;
    scrambleText(workspaceTitle, nextTitle, { duration: 240 });
  } else {
    workspaceTitle.textContent = nextTitle;
  }
  const compactTitleEl = document.getElementById('topbarCompactTitle');
  if (compactTitleEl) compactTitleEl.textContent = nextTitle;
  workspaceSubtitle.textContent = persona
    ? isArchiveView
      ? `${persona.nombre} · Archivados`
      : persona.nombre
    : '';

  applyModeUiState();
  syncAndroidNavState({ isEditorMode: state.editorMode });
  const visibleGrupos = getGruposForPersona(state.grupos, state.activePersonaId);
  if (
    state.activeGrupo &&
    !visibleGrupos.some((g) => g.toLowerCase() === state.activeGrupo.toLowerCase())
  ) {
    state.activeGrupo = null;
  }
  renderSidebar(personaItems, state.especialidad, {
    grupos: visibleGrupos,
    activeGrupo: state.activeGrupo
  });
  renderKpis(isArchiveView ? activePersonaItems : specialtyItems);
  renderExpedientes(getFilteredExpedientes(), {
    hasAnyInPersona: activePersonaItems.length > 0,
    isArchiveView,
    isReadOnly: !state.editorMode
  });

  const { groups: dupGroups, extraCount: dupExtraCount } = findDuplicateGroups(personaItems);
  if (btnDuplicatesPill && duplicatesPillLabel) {
    btnDuplicatesPill.classList.toggle('hidden', dupExtraCount === 0);
    if (dupExtraCount > 0) {
      duplicatesPillLabel.textContent =
        dupExtraCount === 1 ? '1 duplicado' : `${dupExtraCount} duplicados`;
    }
  }
  if (duplicatesModal && !duplicatesModal.classList.contains('hidden')) {
    renderDuplicatesModal(dupGroups, { isReadOnly: !state.editorMode });
  }
  if (actuacionesModal && !actuacionesModal.classList.contains('hidden')) {
    renderActuacionesModal();
  }
  refreshAiContextOptions();
  if (aiState.open) {
    renderAiMessages();
  }
  updateSlidingIndicator('.segmented-control');
  updateSlidingIndicator('#modeSegmented');
}


function renderAccountList(container, { isSheet = false } = {}) {
  if (!container) return;
  container.innerHTML = '';

  const counts = {};
  state.expedientes.forEach((e) => {
    if (!e.archivado && !e.deleted) {
      counts[e.encargado] = (counts[e.encargado] || 0) + 1;
    }
  });

  const itemClass = isSheet ? 'account-sheet-item' : 'account-popover-item';
  const ordered = getOrderedPersonas(state.personas);

  ordered.forEach((persona) => {
    const count = counts[persona.id] || 0;
    const isActive = persona.id === state.activePersonaId;

    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `${itemClass}${isActive ? ' is-active' : ''}`;
    btn.dataset.switchPersonaId = persona.id;
    if (!isSheet) {
      btn.setAttribute('role', 'menuitemradio');
      btn.setAttribute('aria-checked', String(isActive));
    }

    const left = document.createElement('span');
    left.className = 'account-popover-item-left';

    const avEl = document.createElement('span');
    avEl.className = 'option-av';
    applyAvatarToElement(avEl, persona, undefined, { skipIcons: true });

    const nameEl = document.createElement('span');
    nameEl.className = 'account-popover-name';
    nameEl.textContent = persona.nombre;

    left.append(avEl, nameEl);

    const right = document.createElement('span');
    right.className = 'account-popover-right';

    const countEl = document.createElement('span');
    countEl.className = 'account-popover-count';
    countEl.textContent = String(count);
    right.appendChild(countEl);

    if (isActive) {
      const checkIcon = document.createElement('i');
      checkIcon.setAttribute('data-lucide', 'check');
      checkIcon.className = 'account-check';
      checkIcon.setAttribute('aria-hidden', 'true');
      right.appendChild(checkIcon);
    }

    btn.append(left, right);
    container.appendChild(btn);
  });

  refreshIcons();
}

function isPersonaPopoverOpen() {
  return Boolean(personaPopover && !personaPopover.classList.contains('hidden'));
}

function openPersonaPopover() {
  if (!personaPopover || !personaSwitcher || !btnSwitchPersona || !personaPopoverList) return;
  renderAccountList(personaPopoverList, { isSheet: false });
  personaPopover.classList.remove('hidden');
  personaSwitcher.classList.add('is-open');
  btnSwitchPersona.setAttribute('aria-expanded', 'true');
  animatePopoverOpen(personaPopover);
}

function closePersonaPopover() {
  if (!personaPopover || !personaSwitcher || !btnSwitchPersona) return;
  personaPopover.classList.add('hidden');
  personaSwitcher.classList.remove('is-open');
  btnSwitchPersona.setAttribute('aria-expanded', 'false');
}

function togglePersonaPopover() {
  if (isPersonaPopoverOpen()) {
    closePersonaPopover();
  } else {
    openPersonaPopover();
  }
}

function openAccountSheet() {
  if (!accountSwitchBackdrop || !accountSwitchSheet || !accountSheetList) return;
  renderAccountList(accountSheetList, { isSheet: true });
  accountSwitchBackdrop.classList.remove('hidden');
  accountSwitchSheet.classList.remove('hidden');
  animateModalOpen(accountSwitchSheet);
  pushModalHistory('accountSwitch');
}

function closeAccountSheet(silent = false) {
  if (!accountSwitchBackdrop || !accountSwitchSheet) return;
  accountSwitchBackdrop.classList.add('hidden');
  accountSwitchSheet.classList.add('hidden');
  if (!silent) popModalHistory('accountSwitch');
}

function closeAllModalsSilently() {
  closePersonaPopover();
  closeAccountSheet(true);
  if (!expedienteModal.classList.contains('hidden')) closeExpedienteModal(true);
  if (!addPersonaModal.classList.contains('hidden')) closeAddPersonaModal(true);
  if (!importModal.classList.contains('hidden')) closeImportModal(true);
  if (!clearListModal.classList.contains('hidden')) closeClearModal(true);
  if (!deletePersonaModal.classList.contains('hidden')) closeDeletePersonaModal(true);
  if (!addGrupoModal.classList.contains('hidden')) closeAddGrupoModal(true);
  if (!editorPinModal.classList.contains('hidden')) closeEditorPinModal(true);
  if (avatarModal && !avatarModal.classList.contains('hidden')) closeAvatarModal(true);
  if (duplicatesModal && !duplicatesModal.classList.contains('hidden')) closeDuplicatesModal(true);
  if (restoreBackupModal && !restoreBackupModal.classList.contains('hidden')) closeRestoreBackupModal(true);
  if (docViewerModal && !docViewerModal.classList.contains('hidden')) closeDocViewerModal(true);
  if (driveConfigModal && !driveConfigModal.classList.contains('hidden')) closeDriveConfigModal(true);
  if (actuacionesModal && !actuacionesModal.classList.contains('hidden')) closeActuacionesModal(true);
  if (adminPanelModal && !adminPanelModal.classList.contains('hidden')) closeAdminPanelModal(true);
  closeAndroidQuickSheet(true);
}


function enterWorkspace(personaId, { skipHistory = false, replaceHistory = false } = {}) {
  const persona = state.personas.find((p) => p.id === personaId);
  if (!persona) return;

  state.activePersonaId = persona.id;
  const requiresEditorPin = Boolean(getEditorPinForPersona(persona));
  if (!requiresEditorPin) {
    state.editorMode = true;
    setEditorUnlockedInSession(persona.id);
  } else if (skipHistory) {
    state.editorMode = isEditorUnlockedInSession(persona.id);
  } else {
    clearEditorUnlockedSession();
    state.editorMode = false;
  }
  state.especialidad = 'Todas';
  state.activeGrupo = null;
  state.filter = 'todos';
  state.search = '';
  searchInput.value = '';
  btnClearSearch.classList.add('hidden');
  segmentButtons.forEach((b) => {
    const isAll = b.dataset.filter === 'todos';
    b.classList.toggle('active', isAll);
    b.setAttribute('aria-selected', String(isAll));
  });

  applyAvatarToElement(activePersonaAvatar, persona);
  activePersonaName.textContent = persona.nombre;
  setWelcomeEditMode(false);
  loadAiHistory(persona.id);
  closeAiPanel();
  syncThemeColorMeta('workspace');

  const swap = () => {
    welcomeScreen.classList.add('hidden');
    appShell.classList.remove('hidden');
    refreshWorkspace();
    playWorkspaceEntrance();
  };
  if (skipHistory) {
    swap();
  } else {
    runViewTransition(swap, { direction: 'forward', label: `// ${persona.nombre.toUpperCase()}` });
  }

  if (!skipHistory) {
    const nextState = { view: 'workspace', personaId: persona.id, fromWelcome: true };
    const nextHash = buildProfileHash(persona);
    if (replaceHistory) {
      window.history.replaceState(nextState, '', nextHash);
    } else {
      window.history.pushState(nextState, '', nextHash);
    }
  }
}

function returnToWelcome({ skipHistory = false, replaceHistory = false } = {}) {
  closeAllModalsSilently();
  closeSidebarMobile();
  closeAiPanel();

  lastScrambledTitle = '';
  state.activePersonaId = null;
  state.editorMode = false;
  clearEditorUnlockedSession();
  syncThemeColorMeta('welcome');

  const swapBack = () => {
    appShell.classList.add('hidden');
    renderPersonasGrid(state.personas, state.expedientes);
    welcomeScreen.classList.remove('hidden');
    playWelcomeEntrance();
  };
  if (skipHistory) {
    swapBack();
  } else {
    runViewTransition(swapBack, { direction: 'back', label: '// INICIO' });
  }

  if (!skipHistory) {
    if (replaceHistory) {
      window.history.replaceState({ view: 'welcome' }, '', '#/');
    } else {
      window.history.pushState({ view: 'welcome' }, '', '#/');
    }
  }
}

function openSidebarMobile() {
  sidebar.classList.add('is-open');
  sidebarBackdrop.classList.remove('hidden');
}

function closeSidebarMobile() {
  sidebar.classList.remove('is-open');
  sidebarBackdrop.classList.add('hidden');
}

// Add Persona Modal
function openAddPersonaModal() {
  addPersonaForm.reset();
  personaBackdrop.classList.remove('hidden');
  addPersonaModal.classList.remove('hidden');
  animateModalOpen(addPersonaModal);
  pushModalHistory('addPersona');
  document.getElementById('persona_nombre').focus();
}

function closeAddPersonaModal(silent = false) {
  personaBackdrop.classList.add('hidden');
  addPersonaModal.classList.add('hidden');
  if (!silent) popModalHistory('addPersona');
}

function openAddGrupoModal() {
  addGrupoForm.reset();
  grupoBackdrop.classList.remove('hidden');
  addGrupoModal.classList.remove('hidden');
  animateModalOpen(addGrupoModal);
  pushModalHistory('addGrupo');
  setTimeout(() => grupoNombreInput.focus(), 20);
}

function closeAddGrupoModal(silent = false) {
  grupoBackdrop.classList.add('hidden');
  addGrupoModal.classList.add('hidden');
  if (!silent) popModalHistory('addGrupo');
}

function openEditorPinModal() {
  const persona = state.personas.find((p) => p.id === state.activePersonaId);
  editorPinTitle.textContent = persona ? `Modo Editor · ${persona.nombre}` : 'Modo Editor';
  editorPinSubtitle.textContent = 'Ingresa el PIN para editar.';
  editorPinForm.reset();
  editorPinError.classList.add('hidden');
  editorPinInput.classList.remove('is-shaking');
  editorPinBackdrop.classList.remove('hidden');
  editorPinModal.classList.remove('hidden');
  animateModalOpen(editorPinModal);
  pushModalHistory('editorPin');
  setTimeout(() => editorPinInput.focus(), 20);
}

function closeEditorPinModal(silent = false) {
  editorPinBackdrop.classList.add('hidden');
  editorPinModal.classList.add('hidden');
  if (!silent) popModalHistory('editorPin');
}


function applySyncFeedback(res, successMessage) {
  if (res?.hadConflicts && Array.isArray(res.records)) {
    state.expedientes = res.records;
    refreshWorkspace();
    showToast('Se conservó una versión más reciente desde la nube');
    return;
  }
  if (res && !res.synced) {
    showToast(`${successMessage} (pendiente de sincronizar)`);
    return;
  }
  showToast(successMessage);
}

// Inline Table/Card Actions
async function handleToggleRevisado(id, checked) {
  if (!state.editorMode) return;
  const idx = state.expedientes.findIndex((exp) => exp.id === id);
  if (idx === -1) return;

  const updated = {
    ...state.expedientes[idx],
    revisado: checked,
    fecha_revision: checked ? getTodayFormatted() : state.expedientes[idx].fecha_revision
  };

  state.expedientes[idx] = updated;
  refreshWorkspace();

  try {
    const res = await updateExpediente(updated);
    if (res?.record) {
      const pos = state.expedientes.findIndex((exp) => exp.id === res.record.id);
      if (pos !== -1) state.expedientes[pos] = res.record;
    }
    applySyncFeedback(
      res,
      checked ? `Revisado hoy (${updated.fecha_revision})` : 'Marcado como sin revisar'
    );
  } catch (err) {
    console.error(err);
    showToast('Error al actualizar estado');
  }
}

async function handleTogglePendiente(id) {
  if (!state.editorMode) return;
  const idx = state.expedientes.findIndex((exp) => exp.id === id);
  if (idx === -1) return;

  const updated = {
    ...state.expedientes[idx],
    pendiente: !state.expedientes[idx].pendiente
  };

  state.expedientes[idx] = updated;
  refreshWorkspace();

  try {
    const res = await updateExpediente(updated);
    if (res?.record) {
      const pos = state.expedientes.findIndex((exp) => exp.id === res.record.id);
      if (pos !== -1) state.expedientes[pos] = res.record;
    }
    applySyncFeedback(
      res,
      updated.pendiente ? 'Marcado como pendiente' : 'Pendiente desactivado'
    );
  } catch (err) {
    console.error(err);
    showToast('Error al actualizar pendiente');
  }
}

function copyTextToClipboard(text, label = '', el = null) {
  const value = String(text || '').trim();
  if (!value) return;

  if (el) {
    el.classList.add('is-copied');
    spawnCopyBurst(el, label ? `${label} copiado` : 'Copiado');
    setTimeout(() => el.classList.remove('is-copied'), 650);
  }
  showToast(label ? `${label} copiado: ${value}` : `Copiado: ${value}`, { duration: 1800 });

  if (navigator.clipboard?.writeText) {
    navigator.clipboard.writeText(value).catch(() => {
      const ta = document.createElement('textarea');
      ta.value = value;
      ta.style.position = 'fixed';
      ta.style.opacity = '0';
      document.body.appendChild(ta);
      ta.select();
      try {
        document.execCommand('copy');
      } finally {
        document.body.removeChild(ta);
      }
    });
    return;
  }

  const ta = document.createElement('textarea');
  ta.value = value;
  ta.style.position = 'fixed';
  ta.style.opacity = '0';
  document.body.appendChild(ta);
  ta.select();
  try {
    document.execCommand('copy');
  } finally {
    document.body.removeChild(ta);
  }
}

async function copyPhoneToClipboard(phone) {
  await copyTextToClipboard(phone, 'Teléfono');
}

async function handleUnarchiveExpediente(id) {
  if (!state.editorMode) return;
  const idx = state.expedientes.findIndex((exp) => exp.id === id);
  if (idx === -1) return;

  const updated = {
    ...state.expedientes[idx],
    archivado: false
  };

  state.expedientes[idx] = updated;
  refreshWorkspace();

  try {
    const res = await updateExpediente(updated);
    if (res?.record) {
      const pos = state.expedientes.findIndex((exp) => exp.id === res.record.id);
      if (pos !== -1) state.expedientes[pos] = res.record;
    }
    applySyncFeedback(res, 'Expediente desarchivado');
  } catch (err) {
    console.error(err);
    showToast('Error al desarchivar expediente');
  }
}

function setupListInteractions(container) {
  container.addEventListener('click', (e) => {
    const actBtn = e.target.closest('[data-action="open-actuaciones"]');
    if (actBtn) {
      e.stopPropagation();
      openActuacionesModal(actBtn.dataset.id, actBtn.dataset.tab);
      return;
    }

    const unarchiveBtn = e.target.closest('[data-action="unarchive"]');
    if (unarchiveBtn) {
      e.stopPropagation();
      handleUnarchiveExpediente(unarchiveBtn.dataset.id);
      return;
    }

    const copyBtn = e.target.closest('[data-action="copy-phone"]');
    if (copyBtn) {
      e.stopPropagation();
      copyPhoneToClipboard(copyBtn.dataset.phone);
      return;
    }

    const waLink = e.target.closest('[data-action="whatsapp"]');
    if (waLink) {
      e.stopPropagation();
      return;
    }

    const pendienteBtn = e.target.closest('[data-action="toggle-pendiente"]');
    if (pendienteBtn) {
      e.stopPropagation();
      handleTogglePendiente(pendienteBtn.dataset.id);
      return;
    }

    const switchWrapper = e.target.closest('[data-action="switch-wrapper"]');
    if (switchWrapper) {
      e.stopPropagation();
      return;
    }

    const editBtn = e.target.closest('[data-action="edit-expediente"]');
    if (editBtn) {
      e.stopPropagation();
      openEditModal(editBtn.dataset.id);
      return;
    }

    const copyEl = e.target.closest('[data-copy]');
    if (copyEl) {
      if (window.getSelection()?.toString().trim()) return;
      e.stopPropagation();
      copyTextToClipboard(copyEl.dataset.copy, copyEl.dataset.copyLabel || '', copyEl);
    }
  });

  container.addEventListener('change', (e) => {
    const toggle = e.target.closest('[data-action="toggle-revisado"]');
    if (toggle) {
      e.stopPropagation();
      handleToggleRevisado(toggle.dataset.id, toggle.checked);
    }
  });
}

function refreshActiveView() {
  if (state.activePersonaId) {
    const activePersona = state.personas.find((p) => p.id === state.activePersonaId);
    if (!activePersona) {
      returnToWelcome({ skipHistory: true });
      return;
    }
    applyAvatarToElement(activePersonaAvatar, activePersona);
    refreshWorkspace();
  } else {
    renderPersonasGrid(state.personas, state.expedientes);
  }
}

let lastBackgroundSyncAt = 0;

async function runBackgroundSync() {
  if (document.hidden || isAnyModalOpen()) return;
  const now = Date.now();
  if (now - lastBackgroundSyncAt < FOCUS_SYNC_THROTTLE_MS) return;
  lastBackgroundSyncAt = now;

  const res = await syncWithCloud({ silent: true });
  if (res.synced && !isAnyModalOpen()) {
    state.personas = res.personas || fetchPersonas();
    state.grupos = res.grupos || fetchGrupos();
    state.expedientes = res.records;
    refreshActiveView();
  }
}

function startAutoSyncLoop() {
  setInterval(() => {
    runBackgroundSync();
  }, AUTO_SYNC_INTERVAL_MS);

  document.addEventListener('visibilitychange', () => {
    if (!document.hidden) {
      runBackgroundSync();
    }
  });

  window.addEventListener('focus', () => {
    runBackgroundSync();
  });
}

async function loadData() {
  // 1. Carga instantánea desde caché localStorage
  state.personas = fetchPersonas();
  state.grupos = fetchGrupos();
  state.expedientes = getCachedExpedientes();
  renderPersonasGrid(state.personas, state.expedientes);
  if (!hasPlayedWelcomeIntro && !(window.location.hash || '').startsWith('#/perfil/')) {
    hasPlayedWelcomeIntro = true;
    playWelcomeEntrance();
  }

  const hash = window.location.hash || '';
  const profileMatch = hash.match(/^#\/perfil\/(.+)$/);
  let enteredFromHash = false;
  if (profileMatch) {
    const targetName = decodeURIComponent(profileMatch[1]).trim().toLowerCase();
    const matchedPersona = state.personas.find(
      (p) => p.nombre.trim().toLowerCase() === targetName || p.id.toLowerCase() === targetName
    );
    if (matchedPersona) {
      window.history.replaceState(
        { view: 'workspace', personaId: matchedPersona.id, fromWelcome: false },
        '',
        buildProfileHash(matchedPersona)
      );
      enterWorkspace(matchedPersona.id, { skipHistory: true });
      enteredFromHash = true;
    }
  }

  if (!enteredFromHash) {
    window.history.replaceState({ view: 'welcome' }, '', '#/');
  }

  // 2. Sincronización automática en segundo plano con Cloudflare Worker + D1
  const showInitialBar = state.expedientes.length === 0 && Boolean(state.activePersonaId);
  if (showInitialBar) loadingBar.classList.remove('hidden');

  try {
    const res = await syncWithCloud();
    lastBackgroundSyncAt = Date.now();
    state.personas = res.personas || fetchPersonas();
    state.grupos = res.grupos || fetchGrupos();
    state.expedientes = res.records;
    refreshActiveView();
  } finally {
    if (showInitialBar) loadingBar.classList.add('hidden');
  }
}


function bindEvents() {
  initBottomSheetGestures({
    onCloseSidebar: closeSidebarMobile,
    onCloseQuickSheet: closeAndroidQuickSheet,
    onCloseAccountSheet: closeAccountSheet
  });
  initAndroidNavigation({
    getContextData: () => ({
      isEditorMode: state.editorMode
    }),
    onGoHome: () => returnToWelcome(),
    onOpenSections: openSidebarMobile,
    onOpenCreate: openCreateModal,
    onFocusSearch: () => {
      searchInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => searchInput?.focus(), 180);
    },
    onToggleMode: () => {
      if (state.editorMode) btnModeRead.click();
      else btnModeEdit.click();
    },
    onOpenImport: openImportModal,
    onOpenAi: openAiPanel,
    onOpenAdmin: openAdminPanelModal,
    onOpenClear: openClearModal
  });
  bindAvatarEvents({ refreshActiveView, enterWorkspace, openAddPersonaModal });
  bindExpedienteModalEvents({ refreshWorkspace, applySyncFeedback, copyPhoneToClipboard });
  bindActuacionesEvents({ refreshWorkspace, applySyncFeedback });
  bindImportBackupEvents({ refreshWorkspace, applySyncFeedback, openCreateModal });
  bindAiEvents({ refreshWorkspace, applySyncFeedback });

  // Add Persona Flow
  document.getElementById('btnClosePersonaModal').addEventListener('click', () => closeAddPersonaModal());
  document.getElementById('btnCancelPersonaModal').addEventListener('click', () => closeAddPersonaModal());
  personaBackdrop.addEventListener('click', () => closeAddPersonaModal());

  addPersonaForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    const formData = new FormData(addPersonaForm);
    const nombre = String(formData.get('nombre') || '').trim();
    if (!nombre) return;

    const created = await createPersona({
      nombre,
      rol: formData.get('rol')
    });
    state.personas = fetchPersonas();
    renderPersonasGrid(state.personas, state.expedientes);
    closeAddPersonaModal();
    showToast(`Encargado "${created.nombre}" agregado`);
  });

  // Switch Persona Popover (Desktop) & Bottom Sheet (Mobile)
  btnSwitchPersona?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.matchMedia('(max-width: 860px)').matches) {
      openAccountSheet();
      return;
    }
    togglePersonaPopover();
  });

  personaPopoverList?.addEventListener('click', (e) => {
    const itemBtn = e.target.closest('[data-switch-persona-id]');
    if (!itemBtn) return;
    const targetId = itemBtn.dataset.switchPersonaId;
    closePersonaPopover();
    if (targetId && targetId !== state.activePersonaId) {
      enterWorkspace(targetId);
    }
  });

  document.getElementById('btnPopoverGoHome')?.addEventListener('click', () => {
    closePersonaPopover();
    returnToWelcome();
  });

  document.getElementById('btnCloseAccountSheet')?.addEventListener('click', () => closeAccountSheet());
  accountSwitchBackdrop?.addEventListener('click', () => closeAccountSheet());

  accountSheetList?.addEventListener('click', (e) => {
    const itemBtn = e.target.closest('[data-switch-persona-id]');
    if (!itemBtn) return;
    const targetId = itemBtn.dataset.switchPersonaId;
    closeAccountSheet(true);
    if (targetId && targetId !== state.activePersonaId) {
      enterWorkspace(targetId, { replaceHistory: true });
    } else if (window.history.state?.modal === 'accountSwitch') {
      popModalHistory('accountSwitch');
    }
  });

  document.getElementById('btnAccountSheetHome')?.addEventListener('click', () => {
    closeAccountSheet(true);
    returnToWelcome({ replaceHistory: true });
  });

  window.matchMedia('(max-width: 860px)').addEventListener('change', () => {
    closePersonaPopover();
    closeAccountSheet(true);
    if (state.activePersonaId) {
      refreshWorkspace();
      playWorkspaceEntrance();
    }
  });

  document.addEventListener('click', (e) => {
    if (isPersonaPopoverOpen() && personaSwitcher && !personaSwitcher.contains(e.target)) {
      closePersonaPopover();
    }
  });

  document.getElementById('btnBrandBack').addEventListener('click', () => returnToWelcome());
  document.getElementById('btnBrandTitleBack').addEventListener('click', () => returnToWelcome());

  btnModeRead.addEventListener('click', () => {
    if (!state.editorMode) return;
    state.editorMode = false;
    clearEditorUnlockedSession();
    refreshWorkspace();
    showToast('Modo Lectura activado');
  });

  btnModeEdit.addEventListener('click', () => {
    if (state.editorMode) return;
    const persona = state.personas.find((p) => p.id === state.activePersonaId);
    const expectedPin = getEditorPinForPersona(persona);
    if (!expectedPin) {
      state.editorMode = true;
      setEditorUnlockedInSession(state.activePersonaId);
      refreshWorkspace();
      showToast('Modo Editor activado');
      return;
    }
    openEditorPinModal();
  });

  document.getElementById('btnCloseEditorPinModal').addEventListener('click', () => closeEditorPinModal());
  document.getElementById('btnCancelEditorPin').addEventListener('click', () => closeEditorPinModal());
  editorPinBackdrop.addEventListener('click', () => closeEditorPinModal());

  editorPinForm.addEventListener('submit', (e) => {
    e.preventDefault();
    const persona = state.personas.find((p) => p.id === state.activePersonaId);
    const expectedPin = getEditorPinForPersona(persona);
    const enteredPin = editorPinInput.value.trim();

    if (enteredPin !== expectedPin) {
      editorPinError.classList.remove('hidden');
      triggerInputShake(editorPinInput);
      editorPinInput.focus();
      editorPinInput.select();
      return;
    }

    state.editorMode = true;
    setEditorUnlockedInSession(state.activePersonaId);
    closeEditorPinModal();
    refreshWorkspace();
    showToast('Modo Editor activado');
  });


  // Sidebar Navigation & Mobile Toggle
  document.getElementById('btnToggleSidebar').addEventListener('click', openSidebarMobile);
  sidebarBackdrop.addEventListener('click', closeSidebarMobile);

  sidebarNav.addEventListener('click', (e) => {
    if (e.target.closest('#btnAddGrupo')) {
      openAddGrupoModal();
      return;
    }
    const grupoBtn = e.target.closest('[data-grupo]');
    if (grupoBtn) {
      state.activeGrupo = grupoBtn.dataset.grupo;
      state.especialidad = 'Todas';
      closeSidebarMobile();
      refreshWorkspace();
      return;
    }
    const btn = e.target.closest('[data-especialidad]');
    if (!btn) return;
    state.activeGrupo = null;
    state.especialidad = btn.dataset.especialidad;
    closeSidebarMobile();
    refreshWorkspace();
  });

  // Add Grupo Modal Flow
  document.getElementById('btnCloseGrupoModal').addEventListener('click', () => closeAddGrupoModal());
  document.getElementById('btnCancelGrupoModal').addEventListener('click', () => closeAddGrupoModal());
  grupoBackdrop.addEventListener('click', () => closeAddGrupoModal());

  addGrupoForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.editorMode) return;
    const nombre = grupoNombreInput.value.trim();
    if (!nombre) return;

    const createdName = await createGrupo(nombre, state.activePersonaId);
    state.grupos = fetchGrupos();
    if (createdName) {
      state.activeGrupo = createdName;
      state.especialidad = 'Todas';
    }
    refreshWorkspace();
    closeAddGrupoModal();
    showToast(`Sección "${createdName || nombre}" agregada`);
  });

  // Search
  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    btnClearSearch.classList.toggle('hidden', !state.search);
    refreshWorkspace();
  });

  btnClearSearch.addEventListener('click', () => {
    searchInput.value = '';
    state.search = '';
    btnClearSearch.classList.add('hidden');
    refreshWorkspace();
    searchInput.focus();
  });

  // Segmented Control
  segmentButtons.forEach((btn) => {
    btn.addEventListener('click', () => {
      segmentButtons.forEach((b) => {
        b.classList.remove('active');
        b.setAttribute('aria-selected', 'false');
      });
      btn.classList.add('active');
      btn.setAttribute('aria-selected', 'true');
      state.filter = btn.dataset.filter;
      refreshWorkspace();
    });
  });

  // Admin Panel Triggers
  document.getElementById('btnOpenAdminWelcome')?.addEventListener('click', openAdminPanelModal);
  document.getElementById('btnOpenAdminTopbar')?.addEventListener('click', openAdminPanelModal);
  document.getElementById('btnCloseAdminPanel')?.addEventListener('click', () => closeAdminPanelModal());
  document.getElementById('btnCancelAdminPin')?.addEventListener('click', () => closeAdminPanelModal());
  document.getElementById('btnDoneAdminPanel')?.addEventListener('click', () => closeAdminPanelModal());
  adminPanelBackdrop?.addEventListener('click', () => closeAdminPanelModal());

  adminPinForm?.addEventListener('submit', (e) => {
    e.preventDefault();
    const entered = adminPinInput?.value.trim() || '';
    if (entered !== ADMIN_PIN) {
      adminPinError?.classList.remove('hidden');
      if (adminPinInput) {
        triggerInputShake(adminPinInput);
        adminPinInput.focus();
        adminPinInput.select();
      }
      return;
    }
    setAdminUnlockedInSession(true);
    showAdminControlsView();
  });

  const handleAdminToggleChange = () => {
    const filterWasActive = state.filter !== 'todos';
    const next = {
      showSortToggle: Boolean(adminToggleSort?.checked),
      showDriveConfig: Boolean(adminToggleDrive?.checked),
      showEstadoCol: Boolean(adminToggleEstado?.checked)
    };
    saveAdminSettings(next);
    applyAdminSettings(next);
    if (!next.showEstadoCol && filterWasActive) {
      refreshWorkspace();
    }
  };
  adminToggleSort?.addEventListener('change', handleAdminToggleChange);
  adminToggleDrive?.addEventListener('change', handleAdminToggleChange);
  adminToggleEstado?.addEventListener('change', handleAdminToggleChange);

  // Table & Mobile Card interactions
  setupListInteractions(document.getElementById('tableBody'));
  setupListInteractions(document.getElementById('mobileCards'));

  // Escape key
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (aiState.open) {
        closeAiPanel();
        return;
      }
      if (isPersonaPopoverOpen()) {
        closePersonaPopover();
        return;
      }
      if (accountSwitchSheet && !accountSwitchSheet.classList.contains('hidden')) {
        closeAccountSheet();
        return;
      }
      if (!expedienteModal.classList.contains('hidden')) closeExpedienteModal();
      if (!addPersonaModal.classList.contains('hidden')) closeAddPersonaModal();
      if (!importModal.classList.contains('hidden')) closeImportModal();
      if (!clearListModal.classList.contains('hidden')) closeClearModal();
      if (!deletePersonaModal.classList.contains('hidden')) closeDeletePersonaModal();
      if (!addGrupoModal.classList.contains('hidden')) closeAddGrupoModal();
      if (!editorPinModal.classList.contains('hidden')) closeEditorPinModal();
      if (!avatarModal.classList.contains('hidden')) closeAvatarModal();
      if (!duplicatesModal.classList.contains('hidden')) closeDuplicatesModal();
      if (!restoreBackupModal.classList.contains('hidden')) closeRestoreBackupModal();
      if (!docViewerModal.classList.contains('hidden')) {
        closeDocViewerModal();
        return;
      }
      if (!driveConfigModal.classList.contains('hidden')) {
        closeDriveConfigModal();
        return;
      }
      if (!actuacionesModal.classList.contains('hidden')) closeActuacionesModal();
      if (adminPanelModal && !adminPanelModal.classList.contains('hidden')) closeAdminPanelModal();
      if (!document.getElementById('androidQuickSheet')?.classList.contains('hidden')) {
        closeAndroidQuickSheet();
      }
    }
  });

  // Browser Back / Forward navigation (popstate)
  window.addEventListener('popstate', (e) => {
    const nextState = e.state;
    closeAllModalsSilently();

    const currentHash = window.location.hash || '';
    if (nextState?.view === 'workspace' && nextState.personaId && currentHash.startsWith('#/perfil/')) {
      if (state.activePersonaId !== nextState.personaId) {
        enterWorkspace(nextState.personaId, { skipHistory: true });
      }
      return;
    }

    if (state.activePersonaId) {
      returnToWelcome({ skipHistory: true });
    }
  });
}

// Init
initMotionEngine();
playInitialBootOverlay();
applyAdminSettings();
subscribeSyncStatus(updateSyncUi);
bindEvents();
loadData();
startAutoSyncLoop();
