import {
  animateModalOpen,
  applyTheme,
  getSavedTheme,
  isPerfLiteMode,
  refreshIcons
} from './motion.js';
import { applyAvatarToElement } from './ui-avatars.js';
import { popModalHistory, pushModalHistory } from './state.js';

const hasGsap = () => typeof window !== 'undefined' && typeof window.gsap !== 'undefined';
const isMobile = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(max-width: 860px)').matches;
const prefersReduced = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

let quickBackdropEl = null;
let quickSheetEl = null;
let quickPersonasEl = null;
let quickModeTextEl = null;
let quickImportBtnEl = null;
let quickClearBtnEl = null;
let bottomNavEl = null;
let centerFabEl = null;
let quickSelectPersonaCb = null;
let quickActivePersonaId = null;

/* ---------------- 1. Spring Touch Feedback & Water Ripple ---------------- */
function spawnTouchRipple(x, y) {
  if (prefersReduced() || !hasGsap()) return;
  const ring = document.createElement('span');
  ring.className = 'touch-ripple-ring';
  ring.style.left = `${x}px`;
  ring.style.top = `${y}px`;
  document.body.appendChild(ring);

  window.gsap.fromTo(
    ring,
    { scale: 0.3, opacity: 0.45 },
    {
      scale: 1.9,
      opacity: 0,
      duration: 0.42,
      ease: 'power2.out',
      onComplete: () => ring.remove()
    }
  );
}

export function initTouchSpringFeedback() {
  if (typeof document === 'undefined' || document.body.dataset.touchSpringBound === '1') return;
  document.body.dataset.touchSpringBound = '1';

  // On mobile/touch/low-end devices, CSS :active provides instant 60fps feedback with zero JS tweens or DOM ripples
  if (isPerfLiteMode()) return;

  const selector =
    '.persona-card, .mobile-card .actuacion-chip, .btn-primary, .btn-secondary, .android-nav-btn, .android-quick-tile, .android-quick-persona-chip, .sidebar-item, .btn-row-edit';
  let activeEl = null;

  const release = (el) => {
    if (!el) return;
    if (hasGsap() && !prefersReduced()) {
      window.gsap.to(el, {
        scale: 1,
        duration: 0.32,
        ease: 'back.out(2)',
        clearProps: 'transform'
      });
    } else {
      el.style.transform = '';
    }
  };

  document.addEventListener(
    'pointerdown',
    (e) => {
      if (e.button && e.button !== 0) return;
      const target = e.target.closest(selector);
      if (!target || target.disabled) return;
      activeEl = target;

      if (hasGsap() && !prefersReduced()) {
        window.gsap.to(target, { scale: 0.965, duration: 0.11, ease: 'power2.out' });
      }
      if (e.pointerType === 'touch') {
        spawnTouchRipple(e.clientX, e.clientY);
      }
    },
    { passive: true }
  );

  const handleRelease = () => {
    if (!activeEl) return;
    const target = activeEl;
    activeEl = null;
    release(target);
  };

  document.addEventListener('pointerup', handleRelease, { passive: true });
  document.addEventListener('pointercancel', handleRelease, { passive: true });
}

/* ---------------- 2. Native Android Swipe-to-Dismiss Bottom Sheets ---------------- */
function ensureGrabHandle(sheetEl) {
  if (!sheetEl || sheetEl.querySelector('.sheet-grab-handle')) return;
  const handle = document.createElement('div');
  handle.className = 'sheet-grab-handle';
  handle.setAttribute('aria-hidden', 'true');
  handle.innerHTML = '<span></span>';
  sheetEl.prepend(handle);
}

function dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet }) {
  if (sheetEl.id === 'sidebar') {
    onCloseSidebar?.();
    return;
  }
  if (sheetEl.id === 'androidQuickSheet') {
    closeAndroidQuickSheet();
    onCloseQuickSheet?.(true);
    return;
  }
  const closeBtn =
    sheetEl.querySelector('.btn-icon-close, .avatar-studio-close, #btnAiClose') ||
    sheetEl.querySelector('[data-action="close-sheet"]');
  if (closeBtn) {
    closeBtn.click();
  }
}

export function initBottomSheetGestures({ onCloseSidebar, onCloseQuickSheet } = {}) {
  const sheetIds = [
    'expedienteModal',
    'addPersonaModal',
    'importModal',
    'clearListModal',
    'deletePersonaModal',
    'addGrupoModal',
    'editorPinModal',
    'avatarModal',
    'duplicatesModal',
    'restoreBackupModal',
    'actuacionesModal',
    'docViewerModal',
    'driveConfigModal',
    'adminPanelModal',
    'androidQuickSheet',
    'sidebar',
    'aiPanel'
  ];

  sheetIds.forEach((id) => {
    const sheetEl = document.getElementById(id);
    if (!sheetEl) return;
    ensureGrabHandle(sheetEl);
    if (sheetEl.dataset.swipeSheetBound === '1') return;
    sheetEl.dataset.swipeSheetBound = '1';

    let dragging = false;
    let startY = 0;
    let startTime = 0;
    let currentDy = 0;
    let startedFromHeader = false;
    let dragRafId = 0;

    const findScrollableParent = (target) => {
      return target.closest(
        '.mini-modal-body, .wide-modal-body, .duplicates-modal-body, .actuaciones-modal-body, .sidebar-scroll, .ai-messages, .avatar-studio-grid'
      );
    };

    sheetEl.addEventListener(
      'pointerdown',
      (e) => {
        if (!isMobile()) return;
        if (e.button && e.button !== 0) return;

        const handleOrHeader = e.target.closest(
          '.sheet-grab-handle, .mini-modal-header, .wide-modal-header, .duplicates-modal-header, .actuaciones-modal-header, .doc-viewer-header, .avatar-studio-header, .ai-panel-header'
        );
        const scrollBody = findScrollableParent(e.target);

        if (!handleOrHeader && (!scrollBody || scrollBody.scrollTop > 2)) {
          return;
        }
        if (e.target.closest('button, a, input, select, textarea, label')) {
          return;
        }

        startedFromHeader = Boolean(handleOrHeader);
        dragging = true;
        startY = e.clientY;
        startTime = performance.now();
        currentDy = 0;
      },
      { passive: true }
    );

    sheetEl.addEventListener(
      'pointermove',
      (e) => {
        if (!dragging || !isMobile()) return;
        const dy = e.clientY - startY;

        if (!startedFromHeader && dy < 0) {
          dragging = false;
          sheetEl.style.transform = '';
          return;
        }

        currentDy = Math.max(0, dy);
        if (currentDy > 4) {
          sheetEl.style.transition = 'none';
          if (!dragRafId) {
            dragRafId = requestAnimationFrame(() => {
              dragRafId = 0;
              if (dragging) {
                sheetEl.style.transform = `translate3d(0, ${currentDy}px, 0)`;
              }
            });
          }
        }
      },
      { passive: true }
    );

    const endDrag = () => {
      if (dragRafId) {
        cancelAnimationFrame(dragRafId);
        dragRafId = 0;
      }
      if (!dragging) return;
      dragging = false;
      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = currentDy / elapsed;
      const shouldDismiss = currentDy > 110 || (currentDy > 36 && velocity > 0.55);

      sheetEl.style.transition = '';

      if (shouldDismiss) {
        if (hasGsap() && !prefersReduced()) {
          window.gsap.to(sheetEl, {
            yPercent: 100,
            y: 0,
            duration: 0.22,
            ease: 'power2.in',
            onComplete: () => {
              sheetEl.style.transform = '';
              if (hasGsap()) window.gsap.set(sheetEl, { clearProps: 'transform' });
              dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet });
            }
          });
        } else {
          sheetEl.style.transform = '';
          dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet });
        }
      } else if (currentDy > 0) {
        if (hasGsap() && !prefersReduced()) {
          window.gsap.to(sheetEl, {
            y: 0,
            duration: 0.34,
            ease: 'back.out(1.6)',
            clearProps: 'transform'
          });
        } else {
          sheetEl.style.transform = '';
        }
      }

      currentDy = 0;
    };

    sheetEl.addEventListener('pointerup', endDrag, { passive: true });
    sheetEl.addEventListener('pointercancel', endDrag, { passive: true });
  });
}

/* ---------------- 3. Android Floating Bottom Dock & Quick Sheet ---------------- */
export function renderAndroidQuickSheet({
  personas = [],
  activePersonaId = null,
  expedientes = [],
  isEditorMode = false,
  onSelectPersona
} = {}) {
  if (!quickPersonasEl) return;
  quickSelectPersonaCb = onSelectPersona;
  quickActivePersonaId = activePersonaId;
  quickPersonasEl.innerHTML = '';

  const fragment = document.createDocumentFragment();
  personas.forEach((persona) => {
    const count = expedientes.filter((e) => e.encargado === persona.id && !e.archivado).length;
    const isCurrent = persona.id === activePersonaId;
    const chip = document.createElement('button');
    chip.type = 'button';
    chip.className = `android-quick-persona-chip${isCurrent ? ' is-current' : ''}`;
    chip.dataset.quickPersonaId = persona.id;

    const av = document.createElement('span');
    av.className = 'option-av';
    applyAvatarToElement(av, persona);

    const label = document.createElement('span');
    label.textContent = `${persona.nombre} (${count})`;

    chip.append(av, label);
    fragment.appendChild(chip);
  });
  quickPersonasEl.appendChild(fragment);

  if (quickModeTextEl) {
    quickModeTextEl.textContent = isEditorMode ? 'Modo Editor activo' : 'Modo Lectura (toca para editar)';
  }
  if (quickImportBtnEl) {
    quickImportBtnEl.classList.toggle('is-disabled', !isEditorMode);
  }
  if (quickClearBtnEl) {
    quickClearBtnEl.classList.toggle('is-disabled', !isEditorMode);
  }

  const themeMode = getSavedTheme();
  const quickThemeText = document.getElementById('androidQuickThemeText');
  if (quickThemeText) {
    quickThemeText.textContent = themeMode === 'dark' ? 'Obsidian Dark' : 'Modo Claro';
  }
  refreshIcons();
}

export function openAndroidQuickSheet(renderOpts = {}) {
  if (!quickBackdropEl || !quickSheetEl) return;
  renderAndroidQuickSheet(renderOpts);
  quickBackdropEl.classList.remove('hidden');
  quickSheetEl.classList.remove('hidden');
  animateModalOpen(quickSheetEl);
  pushModalHistory('androidQuick');
  syncAndroidNavState({ activeTab: 'more', isEditorMode: renderOpts.isEditorMode });
}

export function closeAndroidQuickSheet(silent = false) {
  if (!quickBackdropEl || !quickSheetEl) return;
  quickBackdropEl.classList.add('hidden');
  quickSheetEl.classList.add('hidden');
  bottomNavEl?.querySelector('[data-android-nav="more"]')?.classList.remove('is-active');
  if (!silent) popModalHistory('androidQuick');
}

export function syncAndroidNavState({ isEditorMode = false, activeTab = '' } = {}) {
  if (!bottomNavEl) return;
  let needsIconRefresh = false;
  if (centerFabEl) {
    const iconName = isEditorMode ? 'plus' : 'search';
    const label = isEditorMode ? 'Nuevo expediente' : 'Buscar expediente';
    centerFabEl.setAttribute('aria-label', label);
    if (centerFabEl.dataset.icon !== iconName) {
      centerFabEl.dataset.icon = iconName;
      centerFabEl.innerHTML = `<i data-lucide="${iconName}" aria-hidden="true"></i>`;
      needsIconRefresh = true;
    }
  }
  if (activeTab) {
    bottomNavEl.querySelectorAll('.android-nav-btn[data-android-nav]').forEach((btn) => {
      if (btn.classList.contains('android-nav-fab')) return;
      btn.classList.toggle('is-active', btn.dataset.androidNav === activeTab);
    });
  }
  if (needsIconRefresh) refreshIcons();
}

export function initAndroidNavigation({
  getContextData,
  onGoHome,
  onOpenSections,
  onOpenCreate,
  onFocusSearch,
  onSelectPersona,
  onToggleMode,
  onOpenImport,
  onOpenAi,
  onOpenAdmin,
  onOpenClear
} = {}) {
  quickBackdropEl = document.getElementById('androidQuickBackdrop');
  quickSheetEl = document.getElementById('androidQuickSheet');
  quickPersonasEl = document.getElementById('androidQuickPersonas');
  quickModeTextEl = document.getElementById('androidQuickModeText');
  quickImportBtnEl = document.getElementById('btnAndroidQuickImport');
  quickClearBtnEl = document.getElementById('btnAndroidQuickClear');
  bottomNavEl = document.getElementById('androidBottomNav');
  centerFabEl = document.getElementById('btnAndroidCenterAction');

  if (quickPersonasEl && quickPersonasEl.dataset.bound !== '1') {
    quickPersonasEl.dataset.bound = '1';
    quickPersonasEl.addEventListener('click', (e) => {
      const chip = e.target.closest('.android-quick-persona-chip');
      if (!chip) return;
      const personaId = chip.dataset.quickPersonaId;
      closeAndroidQuickSheet();
      if (personaId && personaId !== quickActivePersonaId) {
        quickSelectPersonaCb?.(personaId, chip);
      }
    });
  }

  if (bottomNavEl && bottomNavEl.dataset.bound !== '1') {
    bottomNavEl.dataset.bound = '1';
    bottomNavEl.addEventListener('click', (e) => {
      const btn = e.target.closest('[data-android-nav]');
      if (!btn) return;
      const action = btn.dataset.androidNav;
      const ctx = getContextData?.() || {};

      if (action === 'home') {
        syncAndroidNavState({ activeTab: 'home', isEditorMode: ctx.isEditorMode });
        onGoHome?.();
      } else if (action === 'sections') {
        syncAndroidNavState({ activeTab: 'sections', isEditorMode: ctx.isEditorMode });
        onOpenSections?.();
      } else if (action === 'new') {
        if (ctx.isEditorMode) {
          onOpenCreate?.();
        } else {
          syncAndroidNavState({ activeTab: 'search', isEditorMode: ctx.isEditorMode });
          onFocusSearch?.();
        }
      } else if (action === 'search') {
        syncAndroidNavState({ activeTab: 'search', isEditorMode: ctx.isEditorMode });
        onFocusSearch?.();
      } else if (action === 'more') {
        openAndroidQuickSheet({
          ...ctx,
          onSelectPersona
        });
      }
    });
  }

  document.getElementById('btnCloseAndroidQuick')?.addEventListener('click', () => closeAndroidQuickSheet());
  quickBackdropEl?.addEventListener('click', () => closeAndroidQuickSheet());

  document.getElementById('btnAndroidQuickMode')?.addEventListener('click', () => {
    closeAndroidQuickSheet();
    onToggleMode?.();
  });

  quickImportBtnEl?.addEventListener('click', () => {
    const ctx = getContextData?.() || {};
    if (!ctx.isEditorMode) return;
    closeAndroidQuickSheet();
    onOpenImport?.();
  });

  document.getElementById('btnAndroidQuickTheme')?.addEventListener('click', () => {
    const next = getSavedTheme() === 'dark' ? 'light' : 'dark';
    applyTheme(next);
  });

  document.getElementById('btnAndroidQuickAi')?.addEventListener('click', () => {
    closeAndroidQuickSheet();
    onOpenAi?.();
  });

  document.getElementById('btnAndroidQuickAdmin')?.addEventListener('click', () => {
    closeAndroidQuickSheet();
    onOpenAdmin?.();
  });

  quickClearBtnEl?.addEventListener('click', () => {
    const ctx = getContextData?.() || {};
    if (!ctx.isEditorMode) return;
    closeAndroidQuickSheet();
    onOpenClear?.();
  });
}
