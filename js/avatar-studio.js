import { deletePersona, fetchGrupos, fetchPersonas, getCachedExpedientes, updatePersonaProfile } from './api.js';
import { AVATAR_ICONS, AVATAR_PASTEL_SWATCHES, applyAvatarToElement, getLucideIconName, parseAvatarConfig, renderPersonasGrid, showToast } from './ui.js';
import { animateModalOpen, attachMagneticCards, refreshIcons, updateSlidingIndicator } from './motion.js';
import {
  DELETE_PROFILE_PIN,
  activePersonaAvatar,
  activePersonaName,
  btnConfirmDeletePersona,
  deletePersonaBackdrop,
  deletePersonaError,
  deletePersonaForm,
  deletePersonaModal,
  deletePersonaPin,
  deletePersonaTitle,
  deletePersonaWarning,
  personasGrid,
  popModalHistory,
  pushModalHistory,
  state,
  triggerInputShake,
  welcomeScreen
} from './state.js';

let onRefreshActiveView = () => {};
let onEnterWorkspace = () => {};
let onOpenAddPersona = () => {};

const avatarModal = document.getElementById('avatarModal');
const avatarBackdrop = document.getElementById('avatarBackdrop');
const avatarPreviewCircle = document.getElementById('avatarPreviewCircle');
const avatarPreviewName = document.getElementById('avatarPreviewName');
const avatarNameInput = document.getElementById('avatarNameInput');
const avatarModeSegmented = document.getElementById('avatarModeSegmented');
const avatarTabPhoto = document.getElementById('avatarTabPhoto');
const avatarTabMonogram = document.getElementById('avatarTabMonogram');
const avatarTabEmoji = document.getElementById('avatarTabEmoji');
const avatarFileInput = document.getElementById('avatarFileInput');
const avatarPastelPalette = document.getElementById('avatarPastelPalette');
const avatarMonogramInput = document.getElementById('avatarMonogramInput');
const avatarEmojiGrid = document.getElementById('avatarEmojiGrid');
const avatarCustomEmoji = document.getElementById('avatarCustomEmoji');
const btnToggleWelcomeEdit = document.getElementById('btnToggleWelcomeEdit');
const btnToggleWelcomeEditIcon = document.getElementById('btnToggleWelcomeEditIcon');
const btnToggleWelcomeEditText = document.getElementById('btnToggleWelcomeEditText');

let welcomeEditMode = false;

function setWelcomeEditMode(enabled) {
  welcomeEditMode = Boolean(enabled);
  welcomeScreen.classList.toggle('is-editing-personas', welcomeEditMode);
  if (btnToggleWelcomeEdit) {
    btnToggleWelcomeEdit.classList.toggle('is-active', welcomeEditMode);
    btnToggleWelcomeEdit.setAttribute('aria-pressed', String(welcomeEditMode));
  }
  if (btnToggleWelcomeEditIcon) {
    btnToggleWelcomeEditIcon.innerHTML = welcomeEditMode
      ? '<i data-lucide="check"></i>'
      : '<i data-lucide="pencil"></i>';
    refreshIcons();
  }
  if (btnToggleWelcomeEditText) {
    btnToggleWelcomeEditText.textContent = welcomeEditMode ? 'Listo' : 'Editar';
  }
}

const avatarDraft = {
  personaId: null,
  nombre: '',
  tab: 'emoji',
  photoDataUrl: '',
  bg: 'pastel-slate',
  monogramText: '',
  icon: 'pets',
  customEmoji: '',
  resetRequested: false
};

function buildAvatarValueFromDraft() {
  if (avatarDraft.resetRequested) return '';
  if (avatarDraft.tab === 'photo') {
    return avatarDraft.photoDataUrl || '';
  }
  if (avatarDraft.tab === 'monogram') {
    const cleanText = String(avatarDraft.monogramText || '').trim().slice(0, 2).toUpperCase();
    return JSON.stringify({
      type: 'monogram',
      ...(cleanText ? { text: cleanText } : {}),
      bg: avatarDraft.bg || 'pastel-slate'
    });
  }
  if (avatarDraft.customEmoji) {
    return JSON.stringify({
      type: 'emoji',
      emoji: String(avatarDraft.customEmoji).trim(),
      bg: avatarDraft.bg || 'pastel-slate'
    });
  }
  return JSON.stringify({
    type: 'icon',
    icon: avatarDraft.icon || 'pets',
    bg: avatarDraft.bg || 'pastel-slate'
  });
}

function renderAvatarModalUI() {
  const persona = state.personas.find((p) => p.id === avatarDraft.personaId);
  if (!persona) return;

  const displayName = avatarDraft.nombre.trim() || persona.nombre;
  avatarPreviewName.textContent = displayName;
  applyAvatarToElement(
    avatarPreviewCircle,
    { ...persona, nombre: displayName },
    buildAvatarValueFromDraft()
  );

  avatarModeSegmented.querySelectorAll('[data-avatar-tab]').forEach((btn) => {
    const active = btn.dataset.avatarTab === avatarDraft.tab;
    btn.classList.toggle('active', active);
    btn.setAttribute('aria-selected', String(active));
  });

  avatarTabPhoto.classList.toggle('hidden', avatarDraft.tab !== 'photo');
  avatarTabMonogram.classList.toggle('hidden', avatarDraft.tab !== 'monogram');
  avatarTabEmoji.classList.toggle('hidden', avatarDraft.tab !== 'emoji');

  avatarPastelPalette.innerHTML = AVATAR_PASTEL_SWATCHES.map((g) => {
    const active = g.id === avatarDraft.bg ? ' active' : '';
    return `<button type="button" class="avatar-color-swatch${active}" data-swatch-bg="${g.id}" style="background:${g.css}" title="${g.label}" aria-label="${g.label}" aria-pressed="${Boolean(active)}"></button>`;
  }).join('');

  avatarEmojiGrid.innerHTML = AVATAR_ICONS.map((ic) => {
    const active = !avatarDraft.customEmoji && ic.id === avatarDraft.icon ? ' active' : '';
    return `<button type="button" class="avatar-emoji-btn${active}" data-icon-choice="${ic.id}" aria-label="${ic.label}" aria-selected="${Boolean(active)}"><i data-lucide="${getLucideIconName(ic.id)}" aria-hidden="true"></i></button>`;
  }).join('');

  avatarMonogramInput.value = avatarDraft.monogramText;
  avatarCustomEmoji.value = avatarDraft.customEmoji;
  refreshIcons();
  updateSlidingIndicator('#avatarModeSegmented');
}

function openAvatarModal(personaId, { focusName = false } = {}) {
  const persona = state.personas.find((p) => p.id === personaId);
  if (!persona) return;

  const cfg = parseAvatarConfig(persona.avatar || '');
  const defaultInitials = persona.nombre.trim().slice(0, 2).toUpperCase() || 'G';
  avatarDraft.personaId = persona.id;
  avatarDraft.nombre = persona.nombre;
  avatarDraft.resetRequested = false;
  avatarDraft.photoDataUrl = cfg.type === 'photo' ? cfg.src : '';
  avatarDraft.bg = cfg.bg || 'pastel-slate';
  avatarDraft.monogramText = cfg.type === 'monogram' && cfg.text ? cfg.text : defaultInitials;
  avatarDraft.icon = cfg.type === 'icon' ? cfg.icon : 'pets';
  avatarDraft.customEmoji = cfg.type === 'emoji' ? cfg.emoji : '';
  avatarDraft.tab =
    cfg.type === 'photo'
      ? 'photo'
      : cfg.type === 'monogram' || cfg.type === 'default'
        ? 'monogram'
        : 'emoji';

  avatarNameInput.value = persona.nombre;
  avatarFileInput.value = '';
  renderAvatarModalUI();

  avatarBackdrop.classList.remove('hidden');
  avatarModal.classList.remove('hidden');
  animateModalOpen(avatarModal);
  if (history.state?.modal !== 'avatar') {
    history.pushState({ ...(history.state || {}), modal: 'avatar' }, '');
  }
  if (focusName) {
    setTimeout(() => {
      avatarNameInput.focus();
      avatarNameInput.select();
    }, 20);
  }
}

function closeAvatarModal(skipHistory = false) {
  avatarModal.classList.add('hidden');
  avatarBackdrop.classList.add('hidden');
  avatarDraft.personaId = null;
  if (!skipHistory && history.state?.modal === 'avatar') {
    history.back();
  }
}

function cropAndCompressAvatarFile(file) {
  return new Promise((resolve, reject) => {
    const objectUrl = URL.createObjectURL(file);
    const img = new Image();
    img.onload = () => {
      try {
        const size = Math.min(img.width, img.height);
        const sx = (img.width - size) / 2;
        const sy = (img.height - size) / 2;
        const canvas = document.createElement('canvas');
        canvas.width = 256;
        canvas.height = 256;
        const ctx = canvas.getContext('2d');
        ctx.drawImage(img, sx, sy, size, size, 0, 0, 256, 256);

        let dataUrl = canvas.toDataURL('image/webp', 0.8);
        if (!dataUrl.startsWith('data:image/webp')) {
          dataUrl = canvas.toDataURL('image/jpeg', 0.8);
        }
        resolve(dataUrl);
      } catch (err) {
        reject(err);
      } finally {
        URL.revokeObjectURL(objectUrl);
      }
    };
    img.onerror = () => {
      URL.revokeObjectURL(objectUrl);
      reject(new Error('No se pudo leer la imagen seleccionada.'));
    };
    img.src = objectUrl;
  });
}


function openDeletePersonaModal(personaId, personaName) {
  state.pendingDeletePersonaId = personaId;
  const count = state.expedientes.filter((e) => e.encargado === personaId).length;
  const countLabel = count === 1 ? '1 expediente asociado' : `${count} expedientes asociados`;

  deletePersonaTitle.textContent = `¿Eliminar a ${personaName}?`;
  deletePersonaWarning.textContent = count > 0
    ? `También se borrarán sus ${countLabel} de este dispositivo y de la nube.`
    : 'Este perfil no tiene expedientes registrados.';

  deletePersonaForm.reset();
  deletePersonaError.classList.add('hidden');
  deletePersonaPin.classList.remove('is-shaking');
  deletePersonaBackdrop.classList.remove('hidden');
  deletePersonaModal.classList.remove('hidden');
  animateModalOpen(deletePersonaModal);
  pushModalHistory('deletePersona');
  setTimeout(() => deletePersonaPin.focus(), 20);
}

function closeDeletePersonaModal(silent = false) {
  state.pendingDeletePersonaId = null;
  deletePersonaBackdrop.classList.add('hidden');
  deletePersonaModal.classList.add('hidden');
  if (!silent) popModalHistory('deletePersona');
}


export { closeAvatarModal, closeDeletePersonaModal, openAvatarModal, openDeletePersonaModal, setWelcomeEditMode };

export function bindAvatarEvents({ refreshActiveView, enterWorkspace, openAddPersonaModal } = {}) {
  if (typeof refreshActiveView === 'function') onRefreshActiveView = refreshActiveView;
  if (typeof enterWorkspace === 'function') onEnterWorkspace = enterWorkspace;
  if (typeof openAddPersonaModal === 'function') onOpenAddPersona = openAddPersonaModal;
  // Welcome Screen: Toggle Edit Mode, Select Persona, Edit Avatar, Delete Persona or Add Persona
  btnToggleWelcomeEdit.addEventListener('click', () => {
    setWelcomeEditMode(!welcomeEditMode);
  });

  personasGrid.addEventListener('click', (e) => {
    const editNameBtn = e.target.closest('[data-action="edit-persona-name"]');
    if (editNameBtn) {
      e.stopPropagation();
      openAvatarModal(editNameBtn.dataset.personaId, { focusName: true });
      return;
    }
    const editAvatarBtn = e.target.closest('[data-action="edit-avatar"]');
    if (editAvatarBtn) {
      e.stopPropagation();
      openAvatarModal(editAvatarBtn.dataset.personaId);
      return;
    }
    const deleteBtn = e.target.closest('[data-action="delete-persona"]');
    if (deleteBtn) {
      e.stopPropagation();
      openDeletePersonaModal(deleteBtn.dataset.personaId, deleteBtn.dataset.personaName);
      return;
    }
    if (e.target.closest('#btnOpenAddPersona')) {
      onOpenAddPersona();
      return;
    }
    const card = e.target.closest('[data-persona-id]');
    if (card) {
      if (welcomeEditMode && e.target.closest('.persona-name-row')) {
        openAvatarModal(card.dataset.personaId, { focusName: true });
        return;
      }
      if (welcomeEditMode && e.target.closest('.persona-avatar-wrap')) {
        openAvatarModal(card.dataset.personaId);
        return;
      }
      onEnterWorkspace(card.dataset.personaId, { sourceEl: card });
    }
  });

  personasGrid.addEventListener('keydown', (e) => {
    if (e.key !== 'Enter' && e.key !== ' ') return;
    if (e.target.closest('[data-action="delete-persona"], [data-action="edit-avatar"]')) return;
    const card = e.target.closest('.persona-card[data-persona-id]');
    if (card) {
      e.preventDefault();
      onEnterWorkspace(card.dataset.personaId, { sourceEl: card });
    }
  });

  // Avatar Customizer Flow
  document.getElementById('btnCloseAvatarModal').addEventListener('click', () => closeAvatarModal());
  document.getElementById('btnCancelAvatar').addEventListener('click', () => closeAvatarModal());
  avatarBackdrop.addEventListener('click', () => closeAvatarModal());

  avatarModeSegmented.addEventListener('click', (e) => {
    const tabBtn = e.target.closest('[data-avatar-tab]');
    if (!tabBtn) return;
    avatarDraft.tab = tabBtn.dataset.avatarTab;
    avatarDraft.resetRequested = false;
    renderAvatarModalUI();
  });

  document.getElementById('btnChooseAvatarPhoto').addEventListener('click', () => {
    avatarFileInput.click();
  });

  avatarFileInput.addEventListener('change', async (e) => {
    const file = e.target.files?.[0];
    if (!file) return;
    try {
      const dataUrl = await cropAndCompressAvatarFile(file);
      avatarDraft.photoDataUrl = dataUrl;
      avatarDraft.tab = 'photo';
      avatarDraft.resetRequested = false;
      renderAvatarModalUI();
    } catch (err) {
      showToast(err.message || 'No se pudo procesar la imagen.', 'error');
    }
  });

  avatarPastelPalette.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-swatch-bg]');
    if (!btn) return;
    avatarDraft.bg = btn.dataset.swatchBg;
    avatarDraft.resetRequested = false;
    renderAvatarModalUI();
  });

  avatarMonogramInput.addEventListener('input', (e) => {
    avatarDraft.monogramText = String(e.target.value || '').toUpperCase().slice(0, 2);
    avatarDraft.resetRequested = false;
    const persona = state.personas.find((p) => p.id === avatarDraft.personaId);
    if (!persona) return;
    const displayName = avatarDraft.nombre.trim() || persona.nombre;
    applyAvatarToElement(
      avatarPreviewCircle,
      { ...persona, nombre: displayName },
      buildAvatarValueFromDraft()
    );
  });

  avatarEmojiGrid.addEventListener('click', (e) => {
    const btn = e.target.closest('[data-icon-choice]');
    if (!btn) return;
    avatarDraft.icon = btn.dataset.iconChoice;
    avatarDraft.customEmoji = '';
    avatarDraft.resetRequested = false;
    renderAvatarModalUI();
  });

  avatarCustomEmoji.addEventListener('input', (e) => {
    const val = String(e.target.value || '').trim();
    avatarDraft.customEmoji = val;
    avatarDraft.resetRequested = false;
    const persona = state.personas.find((p) => p.id === avatarDraft.personaId);
    if (persona) {
      applyAvatarToElement(avatarPreviewCircle, persona, buildAvatarValueFromDraft());
    }
    avatarEmojiGrid.querySelectorAll('.avatar-emoji-btn').forEach((b) => {
      b.classList.toggle('active', !val && b.dataset.iconChoice === avatarDraft.icon);
    });
  });

  document.getElementById('btnResetAvatar').addEventListener('click', () => {
    const persona = state.personas.find((p) => p.id === avatarDraft.personaId);
    avatarDraft.resetRequested = true;
    avatarDraft.photoDataUrl = '';
    avatarDraft.customEmoji = '';
    avatarDraft.icon = 'pets';
    avatarDraft.bg = 'pastel-slate';
    avatarDraft.tab = 'monogram';
    avatarDraft.monogramText = (persona?.nombre || 'G').trim().slice(0, 2).toUpperCase();
    renderAvatarModalUI();
    if (persona) {
      applyAvatarToElement(avatarPreviewCircle, persona, '');
    }
  });

  avatarNameInput.addEventListener('input', (e) => {
    avatarDraft.nombre = e.target.value;
    const persona = state.personas.find((p) => p.id === avatarDraft.personaId);
    if (!persona) return;
    const displayName = avatarDraft.nombre.trim() || persona.nombre;
    avatarPreviewName.textContent = displayName;
    applyAvatarToElement(
      avatarPreviewCircle,
      { ...persona, nombre: displayName },
      buildAvatarValueFromDraft()
    );
  });

  document.getElementById('btnSaveAvatar').addEventListener('click', async () => {
    if (!avatarDraft.personaId) return;
    const cleanName = avatarNameInput.value.trim();
    if (!cleanName) {
      showToast('El nombre no puede estar vacío.', 'error');
      avatarNameInput.focus();
      return;
    }
    if (avatarDraft.tab === 'photo' && !avatarDraft.photoDataUrl && !avatarDraft.resetRequested) {
      showToast('Elige una foto primero o selecciona Monograma/Emoji.', 'error');
      return;
    }
    const saveBtn = document.getElementById('btnSaveAvatar');
    saveBtn.disabled = true;
    try {
      const oldId = avatarDraft.personaId;
      const oldPersona = state.personas.find((p) => p.id === oldId);
      const nameChanged = oldPersona && oldPersona.nombre !== cleanName;
      const nextValue = buildAvatarValueFromDraft();
      const updated = await updatePersonaProfile(oldId, {
        nombre: cleanName,
        avatar: nextValue
      });
      state.personas = fetchPersonas();
      state.expedientes = getCachedExpedientes();
      state.grupos = fetchGrupos();
      renderPersonasGrid(state.personas, state.expedientes);
      attachMagneticCards(personasGrid);
      if (state.activePersonaId === oldId || state.activePersonaId === updated.id) {
        state.activePersonaId = updated.id;
        activePersonaName.textContent = updated.nombre;
        applyAvatarToElement(activePersonaAvatar, updated);
      }
      closeAvatarModal();
      showToast(nameChanged ? 'Perfil actualizado.' : nextValue ? 'Avatar actualizado.' : 'Avatar restablecido.');
    } catch (err) {
      showToast(err.message || 'No se pudo guardar el perfil.', 'error');
    } finally {
      saveBtn.disabled = false;
    }
  });

  // Delete Persona Modal Flow (PIN protegido)
  document.getElementById('btnCloseDeletePersonaModal').addEventListener('click', () => closeDeletePersonaModal());
  document.getElementById('btnCancelDeletePersona').addEventListener('click', () => closeDeletePersonaModal());
  deletePersonaBackdrop.addEventListener('click', () => closeDeletePersonaModal());

  deletePersonaForm.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (!state.pendingDeletePersonaId) return;

    const pin = deletePersonaPin.value.trim();
    if (pin !== DELETE_PROFILE_PIN) {
      deletePersonaError.classList.remove('hidden');
      triggerInputShake(deletePersonaPin);
      deletePersonaPin.focus();
      deletePersonaPin.select();
      return;
    }

    btnConfirmDeletePersona.disabled = true;
    btnConfirmDeletePersona.textContent = 'Eliminando...';
    try {
      const result = await deletePersona(state.pendingDeletePersonaId);
      state.personas = result.personas;
      state.expedientes = result.expedientes;
      renderPersonasGrid(state.personas, state.expedientes);
      attachMagneticCards(personasGrid);
      closeDeletePersonaModal();
      showToast('Perfil y expedientes eliminados');
    } catch (err) {
      console.error(err);
      showToast('Error al eliminar perfil');
    } finally {
      btnConfirmDeletePersona.disabled = false;
      btnConfirmDeletePersona.textContent = 'Eliminar';
    }
  });

}
