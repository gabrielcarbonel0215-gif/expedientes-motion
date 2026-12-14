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
  renderDuplicatesModal,
  renderExpedientes,
  renderKpis,
  renderPersonasGrid,
  renderSidebar,
  renderStudioPulse,
  showToast
} from './ui.js';
import { findDuplicateGroups, getTodayFormatted } from './utils.js';
import {
  animateKineticText,
  animateModalOpen,
  animateTableCascade,
  attachMagneticButtons,
  attachMagneticCards,
  initMotionEngine,
  isPerfLiteMode,
  playWelcomeEntrance,
  playWorkspaceEntrance,
  runSharedElementTransition,
  spawnCopyBurst,
  syncThemeColorMeta,
  updateSlidingIndicator
} from './motion.js';
import {
  closeAndroidQuickSheet,
  initAndroidNavigation,
  initBottomSheetGestures,
  initTouchSpringFeedback,
  openAndroidQuickSheet,
  syncAndroidNavState
} from './android-gestures.js';
import {
  ADMIN_PIN,
  AUTO_SYNC_INTERVAL_MS,
  FOCUS_SYNC_THROTTLE_MS,
  activePersonaAvatar,
  activePersonaCount,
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
  personaDropdown,
  personaDropdownList,
  personaSwitcher,
  personasGrid,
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

function refreshWorkspace({ skipCascade = false } = {}) {
  if (!state.activePersonaId) return;
  const persona = state.personas.find((p) => p.id === state.activePersonaId);
  const personaItems = getPersonaExpedientes();
  const activePersonaItems = personaItems.filter((item) => !item.archivado);
  const specialtyItems = getSpecialtyExpedientes();
  const isArchiveView = !state.activeGrupo && state.especialidad === 'Archivados';

  const nextTitle = state.activeGrupo
    ? state.activeGrupo
    : state.especialidad === 'Todas'
      ? 'Todas las especialidades'
      : state.especialidad;
  const titleChanged = workspaceTitle.dataset.rawTitle !== nextTitle;
  workspaceTitle.dataset.rawTitle = nextTitle;
  workspaceTitle.textContent = nextTitle;
  const compactTitleEl = document.getElementById('topbarCompactTitle');
  if (compactTitleEl) compactTitleEl.textContent = nextTitle;
  workspaceSubtitle.textContent = persona
    ? isArchiveView
      ? `Expedientes archivados de ${persona.nombre}`
      : `Gestionando procesos de ${persona.nombre}`
    : '';

  const activeCount = personaItems.filter((item) => !item.archivado).length;
  if (activePersonaCount) activePersonaCount.textContent = String(activeCount);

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
  if (!skipCascade) {
    animateTableCascade();
  }
  attachMagneticCards(document.querySelector('.kpi-grid'));
  updateSlidingIndicator('.segmented-control');
  updateSlidingIndicator('#modeSegmented');
  if (titleChanged) {
    animateKineticText(workspaceTitle);
  }
}


function renderPersonaDropdownList() {
  if (!personaDropdownList) return;
  personaDropdownList.innerHTML = '';
  const others = state.personas.filter((p) => p.id !== state.activePersonaId);
  others.forEach((persona, idx) => {
    const count = state.expedientes.filter((e) => e.encargado === persona.id && !e.archivado).length;
    const btn = document.createElement('button');
    btn.type = 'button';
    btn.className = `owner-option${count === 0 ? ' zero' : ''}`;
    btn.style.transitionDelay = `${(others.length - 1 - idx) * 22}ms`;
    btn.dataset.switchPersonaId = persona.id;

    const avEl = document.createElement('span');
    avEl.className = 'option-av';
    applyAvatarToElement(avEl, persona);

    const nameEl = document.createElement('span');
    nameEl.textContent = persona.nombre;

    const countEl = document.createElement('span');
    countEl.className = 'option-count';
    countEl.textContent = String(count);

    btn.append(avEl, nameEl, countEl);
    personaDropdownList.appendChild(btn);
  });

  if (others.length > 0) {
    const divider = document.createElement('span');
    divider.className = 'tray-divider';
    personaDropdownList.appendChild(divider);
  }
}

function isPersonaDropdownOpen() {
  return Boolean(personaSwitcher && personaSwitcher.classList.contains('is-open'));
}

function openPersonaDropdown() {
  if (!personaDropdown || !personaSwitcher || !btnSwitchPersona || !personaDropdownList) return;
  renderPersonaDropdownList();
  personaSwitcher.classList.add('is-open');
  btnSwitchPersona.setAttribute('aria-expanded', 'true');
  personaDropdown.setAttribute('aria-hidden', 'false');
}

function closePersonaDropdown() {
  if (!personaDropdown || !personaSwitcher || !btnSwitchPersona) return;
  personaSwitcher.classList.remove('is-open');
  btnSwitchPersona.setAttribute('aria-expanded', 'false');
  personaDropdown.setAttribute('aria-hidden', 'true');
}

function togglePersonaDropdown() {
  if (isPersonaDropdownOpen()) {
    closePersonaDropdown();
  } else {
    openPersonaDropdown();
  }
}

function closeAllModalsSilently() {
  closePersonaDropdown();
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


function enterWorkspace(personaId, { skipHistory = false, sourceEl = null } = {}) {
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
  if (workspaceTitle) delete workspaceTitle.dataset.rawTitle;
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
    const morphSource = sourceEl?.querySelector?.('.persona-avatar') || sourceEl;
    runSharedElementTransition(swap, {
      sourceEl: morphSource,
      targetSelector: '#activePersonaAvatar',
      direction: 'forward'
    });
  }

  if (!skipHistory) {
    window.history.pushState(
      { view: 'workspace', personaId: persona.id, fromWelcome: true },
      '',
      buildProfileHash(persona)
    );
  }
}

function returnToWelcome({ skipHistory = false } = {}) {
  closeAllModalsSilently();
  closeSidebarMobile();
  closeAiPanel();

  const leavingPersonaId = state.activePersonaId;
  state.activePersonaId = null;
  state.editorMode = false;
  clearEditorUnlockedSession();
  syncThemeColorMeta('welcome');

  const swapBack = () => {
    appShell.classList.add('hidden');
    renderPersonasGrid(state.personas, state.expedientes);
    renderStudioPulse(state.personas, state.expedientes);
    welcomeScreen.classList.remove('hidden');
    attachMagneticCards(personasGrid);
    playWelcomeEntrance();
  };
  if (skipHistory) {
    swapBack();
  } else {
    const targetAvatarSelector = leavingPersonaId
      ? `.persona-card[data-persona-id="${leavingPersonaId}"] .persona-avatar`
      : '';
    runSharedElementTransition(swapBack, {
      sourceEl: activePersonaAvatar,
      targetSelector: targetAvatarSelector,
      direction: 'back'
    });
  }

  if (!skipHistory) {
    window.history.pushState({ view: 'welcome' }, '', '#/');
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
  editorPinSubtitle.textContent = persona
    ? `Ingresa la contraseña de ${persona.nombre} para habilitar la edición.`
    : 'Ingresa tu contraseña para habilitar la edición.';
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
    renderStudioPulse(state.personas, state.expedientes);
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

function buildDataSignature(personas = [], grupos = [], expedientes = []) {
  let maxPersonaTs = '';
  for (let i = 0; i < personas.length; i++) {
    const p = personas[i];
    const ts = `${p.updated_at || p.created_at || ''}|${p.nombre || ''}|${p.avatar || ''}`;
    if (ts > maxPersonaTs) maxPersonaTs = ts;
  }
  let maxExpTs = '';
  for (let i = 0; i < expedientes.length; i++) {
    const ts = expedientes[i].updated_at || '';
    if (ts > maxExpTs) maxExpTs = ts;
  }
  return `${personas.length}:${maxPersonaTs}|${grupos.length}|${expedientes.length}:${maxExpTs}`;
}

let lastRenderedDataSignature = '';

async function loadData() {
  // 1. Carga instantánea desde caché localStorage (Instant-First)
  state.personas = fetchPersonas();
  state.grupos = fetchGrupos();
  state.expedientes = getCachedExpedientes();
  const isColdCache = state.expedientes.length === 0;
  lastRenderedDataSignature = buildDataSignature(state.personas, state.grupos, state.expedientes);

  renderPersonasGrid(state.personas, state.expedientes);
  renderStudioPulse(state.personas, state.expedientes, { loading: isColdCache });
  attachMagneticCards(personasGrid);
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
  const showInitialBar = isColdCache && Boolean(state.activePersonaId);
  if (showInitialBar) loadingBar.classList.remove('hidden');

  lastBackgroundSyncAt = Date.now();
  try {
    const res = await syncWithCloud();
    const nextPersonas = res.personas || fetchPersonas();
    const nextGrupos = res.grupos || fetchGrupos();
    const nextRecords = res.records;
    const nextSignature = buildDataSignature(nextPersonas, nextGrupos, nextRecords);

    state.personas = nextPersonas;
    state.grupos = nextGrupos;
    state.expedientes = nextRecords;

    if (nextSignature !== lastRenderedDataSignature || isColdCache) {
      lastRenderedDataSignature = nextSignature;
      refreshActiveView();
    }
  } finally {
    if (showInitialBar) loadingBar.classList.add('hidden');
  }
}


function bindEvents() {
  attachMagneticButtons(document);
  initTouchSpringFeedback();
  initBottomSheetGestures({
    onCloseSidebar: closeSidebarMobile,
    onCloseQuickSheet: closeAndroidQuickSheet
  });
  initAndroidNavigation({
    getContextData: () => ({
      personas: state.personas,
      activePersonaId: state.activePersonaId,
      expedientes: state.expedientes,
      isEditorMode: state.editorMode
    }),
    onGoHome: () => returnToWelcome(),
    onOpenSections: openSidebarMobile,
    onOpenCreate: openCreateModal,
    onFocusSearch: () => {
      searchInput?.scrollIntoView({ behavior: 'smooth', block: 'center' });
      setTimeout(() => searchInput?.focus(), 220);
    },
    onSelectPersona: (targetId, sourceEl) => enterWorkspace(targetId, { sourceEl }),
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
    renderStudioPulse(state.personas, state.expedientes);
    closeAddPersonaModal();
    showToast(`Encargado "${created.nombre}" agregado`);
  });

  // Switch Persona Dropdown, Top-left Brand Back Button & Mode Selector
  btnSwitchPersona?.addEventListener('click', (e) => {
    e.stopPropagation();
    if (window.matchMedia('(max-width: 860px)').matches) {
      openAndroidQuickSheet({
        personas: state.personas,
        activePersonaId: state.activePersonaId,
        expedientes: state.expedientes,
        isEditorMode: state.editorMode,
        onSelectPersona: (targetId, sourceEl) => enterWorkspace(targetId, { sourceEl })
      });
      return;
    }
    togglePersonaDropdown();
  });

  personaDropdownList?.addEventListener('click', (e) => {
    const itemBtn = e.target.closest('[data-switch-persona-id]');
    if (!itemBtn) return;
    const targetId = itemBtn.dataset.switchPersonaId;
    closePersonaDropdown();
    if (targetId && targetId !== state.activePersonaId) {
      enterWorkspace(targetId);
    }
  });

  document.addEventListener('click', (e) => {
    if (isPersonaDropdownOpen() && personaSwitcher && !personaSwitcher.contains(e.target)) {
      closePersonaDropdown();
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
  document.getElementById('btnCloseSidebarMobile')?.addEventListener('click', closeSidebarMobile);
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

  // Search (debounced 120ms, instant filtering with zero cascade animation)
  let searchDebounceTimer = 0;
  searchInput.addEventListener('input', (e) => {
    state.search = e.target.value;
    btnClearSearch.classList.toggle('hidden', !state.search);
    clearTimeout(searchDebounceTimer);
    searchDebounceTimer = setTimeout(() => {
      refreshWorkspace({ skipCascade: true });
    }, 120);
  });

  btnClearSearch.addEventListener('click', () => {
    clearTimeout(searchDebounceTimer);
    searchInput.value = '';
    state.search = '';
    btnClearSearch.classList.add('hidden');
    refreshWorkspace({ skipCascade: true });
    searchInput.focus();
  });

  // Re-render list when crossing the desktop/mobile 860px breakpoint
  let lastCompactViewport = window.matchMedia('(max-width: 860px)').matches;
  let breakpointTimer = 0;
  window.addEventListener(
    'resize',
    () => {
      clearTimeout(breakpointTimer);
      breakpointTimer = setTimeout(() => {
        const isNowCompact = window.matchMedia('(max-width: 860px)').matches;
        if (isNowCompact !== lastCompactViewport) {
          lastCompactViewport = isNowCompact;
          if (state.activePersonaId) {
            const personaItems = getPersonaExpedientes();
            const activePersonaItems = personaItems.filter((item) => !item.archivado);
            const isArchiveView = !state.activeGrupo && state.especialidad === 'Archivados';
            renderExpedientes(getFilteredExpedientes(), {
              hasAnyInPersona: activePersonaItems.length > 0,
              isArchiveView,
              isReadOnly: !state.editorMode
            });
            updateSlidingIndicator('.segmented-control');
            updateSlidingIndicator('#modeSegmented');
          }
        }
      }, 180);
    },
    { passive: true }
  );

  // Segmented Control (single delegated listener)
  const segmentedControlEl = document.querySelector('.segmented-control');
  segmentedControlEl?.addEventListener('click', (e) => {
    const btn = e.target.closest('.segment-btn');
    if (!btn) return;
    segmentButtons.forEach((b) => {
      const isSelected = b === btn;
      b.classList.toggle('active', isSelected);
      b.setAttribute('aria-selected', String(isSelected));
    });
    state.filter = btn.dataset.filter;
    refreshWorkspace({ skipCascade: isPerfLiteMode() });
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
      if (isPersonaDropdownOpen()) {
        closePersonaDropdown();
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
applyAdminSettings();
subscribeSyncStatus(updateSyncUi);
bindEvents();
loadData();
startAutoSyncLoop();
