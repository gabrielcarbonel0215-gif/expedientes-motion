import {
  animateModalOpen,
  applyTheme,
  getSavedTheme,
  refreshIcons
} from './motion.js';
import { popModalHistory, pushModalHistory } from './state.js';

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
let quickModeTextEl = null;
let quickImportBtnEl = null;
let quickClearBtnEl = null;
let bottomNavEl = null;
let centerFabEl = null;

/* ---------------- 1. Mobile Swipe-to-Dismiss Bottom Sheets (Zero GSAP) ---------------- */
function ensureGrabHandle(sheetEl) {
  if (!sheetEl || sheetEl.querySelector('.sheet-grab-handle')) return;
  const handle = document.createElement('div');
  handle.className = 'sheet-grab-handle';
  handle.setAttribute('aria-hidden', 'true');
  handle.innerHTML = '<span></span>';
  sheetEl.prepend(handle);
}

function dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet, onCloseAccountSheet }) {
  if (sheetEl.id === 'sidebar') {
    onCloseSidebar?.();
    return;
  }
  if (sheetEl.id === 'androidQuickSheet') {
    closeAndroidQuickSheet();
    onCloseQuickSheet?.(true);
    return;
  }
  if (sheetEl.id === 'accountSwitchSheet') {
    onCloseAccountSheet?.();
    return;
  }
  const closeBtn =
    sheetEl.querySelector('.btn-icon-close, .avatar-studio-close, #btnAiClose') ||
    sheetEl.querySelector('[data-action="close-sheet"]');
  if (closeBtn) closeBtn.click();
}

export function initBottomSheetGestures({ onCloseSidebar, onCloseQuickSheet, onCloseAccountSheet } = {}) {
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
    'accountSwitchSheet',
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

    const findScrollableParent = (target) =>
      target.closest(
        '.mini-modal-body, .wide-modal-body, .duplicates-modal-body, .actuaciones-modal-body, .sidebar-scroll, .ai-messages, .avatar-studio-grid'
      );

    sheetEl.addEventListener(
      'pointerdown',
      (e) => {
        if (!isMobile()) return;
        if (e.button && e.button !== 0) return;

        const handleOrHeader = e.target.closest(
          '.sheet-grab-handle, .mini-modal-header, .wide-modal-header, .duplicates-modal-header, .actuaciones-modal-header, .doc-viewer-header, .avatar-studio-header, .ai-panel-header'
        );
        const scrollBody = findScrollableParent(e.target);

        if (!handleOrHeader && (!scrollBody || scrollBody.scrollTop > 2)) return;
        if (e.target.closest('button, a, input, select, textarea, label')) return;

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
          sheetEl.style.transform = `translate3d(0, ${currentDy}px, 0)`;
        }
      },
      { passive: true }
    );

    const endDrag = () => {
      if (!dragging) return;
      dragging = false;
      const elapsed = Math.max(1, performance.now() - startTime);
      const velocity = currentDy / elapsed;
      const shouldDismiss = currentDy > 110 || (currentDy > 36 && velocity > 0.55);

      sheetEl.style.transition = '';

      if (shouldDismiss) {
        if (typeof sheetEl.animate === 'function' && !prefersReduced()) {
          const anim = sheetEl.animate(
            [
              { transform: `translate3d(0, ${currentDy}px, 0)` },
              { transform: 'translate3d(0, 100%, 0)' }
            ],
            { duration: 160, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
          );
          anim.onfinish = () => {
            sheetEl.style.transform = '';
            dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet, onCloseAccountSheet });
          };
        } else {
          sheetEl.style.transform = '';
          dismissSheetEl(sheetEl, { onCloseSidebar, onCloseQuickSheet, onCloseAccountSheet });
        }
      } else if (currentDy > 0) {
        if (typeof sheetEl.animate === 'function' && !prefersReduced()) {
          const anim = sheetEl.animate(
            [
              { transform: `translate3d(0, ${currentDy}px, 0)` },
              { transform: 'translate3d(0, 0, 0)' }
            ],
            { duration: 170, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
          );
          anim.onfinish = () => {
            sheetEl.style.transform = '';
          };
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

/* ---------------- 2. Mobile Bottom Navigation & Quick Options Sheet ---------------- */
export function renderAndroidQuickSheet({ isEditorMode = false } = {}) {
  if (quickModeTextEl) {
    quickModeTextEl.textContent = isEditorMode ? 'Editor' : 'Lectura';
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
    quickThemeText.textContent = themeMode === 'dark' ? 'Oscuro' : 'Claro';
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
  if (!silent) popModalHistory('androidQuick');
}

export function syncAndroidNavState({ isEditorMode = false, activeTab = '' } = {}) {
  if (!bottomNavEl) return;
  if (centerFabEl) {
    const iconName = isEditorMode ? 'plus' : 'search';
    const label = isEditorMode ? 'Nuevo expediente' : 'Buscar expediente';
    centerFabEl.setAttribute('aria-label', label);
    centerFabEl.innerHTML = `<i data-lucide="${iconName}" aria-hidden="true"></i>`;
  }
  if (activeTab) {
    bottomNavEl.querySelectorAll('.android-nav-btn[data-android-nav]').forEach((btn) => {
      if (btn.classList.contains('android-nav-fab')) return;
      btn.classList.toggle('is-active', btn.dataset.androidNav === activeTab);
    });
  }
  refreshIcons();
}

export function initAndroidNavigation({
  getContextData,
  onGoHome,
  onOpenSections,
  onOpenCreate,
  onFocusSearch,
  onToggleMode,
  onOpenImport,
  onOpenAi,
  onOpenAdmin,
  onOpenClear
} = {}) {
  quickBackdropEl = document.getElementById('androidQuickBackdrop');
  quickSheetEl = document.getElementById('androidQuickSheet');
  quickModeTextEl = document.getElementById('androidQuickModeText');
  quickImportBtnEl = document.getElementById('btnAndroidQuickImport');
  quickClearBtnEl = document.getElementById('btnAndroidQuickClear');
  bottomNavEl = document.getElementById('androidBottomNav');
  centerFabEl = document.getElementById('btnAndroidCenterAction');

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
        openAndroidQuickSheet(ctx);
      }
    });
  }

  document.getElementById('btnCloseAndroidQuick')?.addEventListener('click', () => closeAndroidQuickSheet());
  quickBackdropEl?.addEventListener('click', () => closeAndroidQuickSheet());

  document.getElementById('btnAndroidQuickMode')?.addEventListener('click', () => {
    closeAndroidQuickSheet(true);
    onToggleMode?.();
    if (document.getElementById('editorPinModal')?.classList.contains('hidden')) {
      popModalHistory('androidQuick');
    }
  });

  quickImportBtnEl?.addEventListener('click', () => {
    const ctx = getContextData?.() || {};
    if (!ctx.isEditorMode) return;
    closeAndroidQuickSheet(true);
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
    closeAndroidQuickSheet(true);
    onOpenAdmin?.();
  });

  quickClearBtnEl?.addEventListener('click', () => {
    const ctx = getContextData?.() || {};
    if (!ctx.isEditorMode) return;
    closeAndroidQuickSheet(true);
    onOpenClear?.();
  });
}