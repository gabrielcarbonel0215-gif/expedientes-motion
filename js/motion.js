/* =========================================================
   MOTION ENGINE — WATCH DOGS 2 / DEDSEC STOP-MOTION
   Zero GSAP · WAAPI Only (transform, opacity) · 60fps Android
   ========================================================= */

const THEME_STORAGE_KEY = 'expedientes_dedsec_theme_v1';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobileViewport = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(max-width: 860px)').matches;

let headerObserver = null;
let toolbarObserver = null;
let activeViewKind = 'welcome';
let bootCutToken = 0;

/* ---------------- Lucide Icon Hydration ---------------- */
export function refreshIcons() {
  if (typeof window === 'undefined' || !window.lucide?.createIcons) return;
  try {
    window.lucide.createIcons({
      attrs: { 'stroke-width': 2 }
    });
  } catch {
    // ignore transient DOM icon errors
  }
}

/* ---------------- Dynamic Theme & Status Bar Sync ---------------- */
export function syncThemeColorMeta(view = activeViewKind) {
  if (view) activeViewKind = view;
  const meta = document.getElementById('metaThemeColor');
  if (!meta) return;
  const isDark = document.documentElement.getAttribute('data-theme') !== 'light';
  meta.setAttribute('content', isDark ? '#050505' : '#F4F4F0');
}

export function getSavedTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'light' ? 'light' : 'dark';
  } catch {
    return 'dark';
  }
}

export function applyTheme(theme) {
  const mode = theme === 'light' ? 'light' : 'dark';
  document.documentElement.setAttribute('data-theme', mode);
  try {
    localStorage.setItem(THEME_STORAGE_KEY, mode);
  } catch {
    // ignore storage limits
  }

  const iconName = mode === 'dark' ? 'sun' : 'moon';
  document.querySelectorAll('[data-theme-toggle-icon]').forEach((host) => {
    host.innerHTML = `<i data-lucide="${iconName}"></i>`;
  });
  document.querySelectorAll('[data-theme-toggle-label]').forEach((lbl) => {
    lbl.textContent = mode === 'dark' ? 'Claro' : 'Oscuro';
  });

  const quickThemeText = document.getElementById('androidQuickThemeText');
  if (quickThemeText) {
    quickThemeText.textContent = mode === 'dark' ? 'Oscuro' : 'Claro';
  }

  syncThemeColorMeta(activeViewKind);
  refreshIcons();
}

export function initThemeToggle() {
  applyTheme(getSavedTheme());
  document.querySelectorAll('[data-action="toggle-theme"]').forEach((btn) => {
    if (btn.dataset.themeBound === '1') return;
    btn.dataset.themeBound = '1';
    btn.addEventListener('click', () => {
      const current = document.documentElement.getAttribute('data-theme') === 'light' ? 'light' : 'dark';
      applyTheme(current === 'dark' ? 'light' : 'dark');
    });
  });
}

export function scrollToTopInstant() {
  window.scrollTo(0, 0);
}

/* ---------------- Zero-Reflow Header & Toolbar Observers ---------------- */
export function disconnectWorkspaceObservers() {
  headerObserver?.disconnect();
  headerObserver = null;
  toolbarObserver?.disconnect();
  toolbarObserver = null;
}

export function setupWorkspaceHeaderObserver() {
  disconnectWorkspaceObservers();
  if (typeof IntersectionObserver === 'undefined') return;

  const headingBlock = document.querySelector('.workspace-heading-block');
  const compactTitle = document.getElementById('topbarCompactTitle');
  if (headingBlock && compactTitle) {
    compactTitle.classList.remove('is-visible');
    headerObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const passed = !entry.isIntersecting && entry.boundingClientRect.top < 64;
        compactTitle.classList.toggle('is-visible', passed);
      },
      { rootMargin: '-56px 0px 0px 0px', threshold: 0 }
    );
    headerObserver.observe(headingBlock);
  }

  const kpiGrid = document.querySelector('.kpi-grid');
  const toolbar = document.querySelector('.toolbar');
  if (kpiGrid && toolbar && !isMobileViewport()) {
    toolbar.classList.remove('is-stuck');
    toolbarObserver = new IntersectionObserver(
      (entries) => {
        const entry = entries[0];
        if (!entry) return;
        const stuck = !entry.isIntersecting && entry.boundingClientRect.top < 72;
        toolbar.classList.toggle('is-stuck', stuck);
      },
      { rootMargin: '-64px 0px 0px 0px', threshold: 0 }
    );
    toolbarObserver.observe(kpiGrid);
  }
}

/* ---------------- DedSec Boot / Cut Transitions (< 400ms) ---------------- */
export function playBootCut({ label = '// EXPEDIENTES', onMidpoint = null } = {}) {
  const token = ++bootCutToken;
  const overlay = document.getElementById('dedsecBootOverlay');
  const labelEl = document.getElementById('bootLabel');
  const barFill = document.getElementById('bootBarFill');

  if (!overlay || prefersReducedMotion()) {
    onMidpoint?.();
    overlay?.classList.add('hidden');
    return;
  }

  if (labelEl) labelEl.textContent = label;
  overlay.classList.remove('hidden');

  if (barFill) {
    barFill.classList.remove('is-running');
    void barFill.offsetWidth;
    barFill.classList.add('is-running');
  }

  if (typeof overlay.animate === 'function') {
    overlay.animate(
      [
        { opacity: 0.92, transform: 'translate3d(-4%, 0, 0)' },
        { opacity: 1, transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 90, easing: 'steps(3, end)', fill: 'forwards' }
    );
  }

  setTimeout(() => {
    if (token !== bootCutToken) return;
    onMidpoint?.();
  }, 85);

  setTimeout(() => {
    if (token !== bootCutToken) return;
    if (typeof overlay.animate === 'function') {
      const exitAnim = overlay.animate(
        [
          { transform: 'translate3d(0, 0, 0)', opacity: 1 },
          { transform: 'translate3d(100%, 0, 0)', opacity: 0.9 }
        ],
        { duration: 140, easing: 'steps(4, end)' }
      );
      exitAnim.onfinish = () => {
        if (token !== bootCutToken) return;
        overlay.classList.add('hidden');
        barFill?.classList.remove('is-running');
      };
    } else {
      overlay.classList.add('hidden');
      barFill?.classList.remove('is-running');
    }
  }, 240);

  // Safety guarantee so curtain never remains visible after rapid transitions
  setTimeout(() => {
    if (token !== bootCutToken) return;
    overlay.classList.add('hidden');
    barFill?.classList.remove('is-running');
  }, 460);
}

export function playInitialBootOverlay() {
  if (prefersReducedMotion()) return;
  const label = (window.location.hash || '').startsWith('#/perfil/') ? '// WORKSPACE' : '// EXPEDIENTES';
  playBootCut({ label });
}

export function runViewTransition(swapFn, { direction = 'forward', label = '' } = {}) {
  const cutLabel = label || (direction === 'back' ? '// INICIO' : '// EXPEDIENTES');
  playBootCut({
    label: cutLabel,
    onMidpoint: () => {
      scrollToTopInstant();
      if (typeof swapFn === 'function') swapFn();
      refreshIcons();
    }
  });
}

export function playWelcomeEntrance() {
  disconnectWorkspaceObservers();
  syncThemeColorMeta('welcome');
  refreshIcons();
}

export function playWorkspaceEntrance() {
  syncThemeColorMeta('workspace');
  refreshIcons();
  setupWorkspaceHeaderObserver();
}

/* ---------------- Stepped Digital KPI Counter (Zero GSAP) ---------------- */
const kpiTimerMap = new WeakMap();

export function animateKpiValue(el, target) {
  if (!el) return;
  const num = Number(target) || 0;
  const prevTimer = kpiTimerMap.get(el);
  if (prevTimer) clearTimeout(prevTimer);

  const current = Number(String(el.textContent || '').replace(/\D+/g, ''));
  if (current === num || prefersReducedMotion() || Number.isNaN(current)) {
    el.textContent = String(num);
    return;
  }

  const steps = [0.35, 0.72, 1];
  let idx = 0;

  const tick = () => {
    const ratio = steps[idx];
    el.textContent = String(Math.round(current + (num - current) * ratio));
    idx += 1;
    if (idx < steps.length) {
      kpiTimerMap.set(el, setTimeout(tick, 40));
    } else {
      kpiTimerMap.delete(el);
    }
  };

  kpiTimerMap.set(el, setTimeout(tick, 20));
}

/* ---------------- Sliding Active Block Indicator (RAF Batched) ---------------- */
const indicatorRafMap = new WeakMap();

export function updateSlidingIndicator(containerSelector) {
  const container =
    typeof containerSelector === 'string' ? document.querySelector(containerSelector) : containerSelector;
  if (!container) return;

  const prevRaf = indicatorRafMap.get(container);
  if (prevRaf) cancelAnimationFrame(prevRaf);

  const rafId = requestAnimationFrame(() => {
    indicatorRafMap.delete(container);
    if (!container.isConnected || container.offsetParent === null) return;

    let indicator = container.querySelector('.sliding-indicator');
    if (!indicator) {
      indicator = document.createElement('span');
      indicator.className = 'sliding-indicator';
      indicator.setAttribute('aria-hidden', 'true');
      container.classList.add('has-sliding-indicator');
      container.prepend(indicator);
    }

    const active = container.querySelector('.active, .is-active');
    if (!active || active.offsetWidth === 0) {
      indicator.style.opacity = '0';
      return;
    }

    const width = active.offsetWidth;
    const left = active.offsetLeft;
    indicator.style.opacity = '1';
    indicator.style.width = `${width}px`;
    indicator.style.transform = `translateX(${left}px)`;
  });

  indicatorRafMap.set(container, rafId);
}

/* ---------------- Modal, Bottom-Sheet & Popover Cuts (WAAPI) ---------------- */
export function animateModalOpen(modalEl) {
  refreshIcons();
  if (!modalEl || prefersReducedMotion() || typeof modalEl.animate !== 'function') return;

  if (isMobileViewport()) {
    modalEl.animate(
      [
        { transform: 'translate3d(0, 100%, 0)' },
        { transform: 'translate3d(0, 0, 0)' }
      ],
      { duration: 190, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
    );
    return;
  }

  modalEl.animate(
    [
      { opacity: 0.25, transform: 'translate(-50%, -50%) translate3d(0, 10px, 0) scale(0.98)' },
      { opacity: 1, transform: 'translate(-50%, -50%) translate3d(0, 0, 0) scale(1)' }
    ],
    { duration: 150, easing: 'cubic-bezier(0.16, 1, 0.3, 1)' }
  );
}

export function animatePopoverOpen(popoverEl) {
  refreshIcons();
  if (!popoverEl || prefersReducedMotion() || typeof popoverEl.animate !== 'function') return;
  popoverEl.animate(
    [
      { opacity: 0, transform: 'translate3d(0, -6px, 0)' },
      { opacity: 1, transform: 'translate3d(0, 0, 0)' }
    ],
    { duration: 120, easing: 'steps(3, end)' }
  );
}

/* ---------------- Signal Yellow Copy Sticker ---------------- */
export function spawnCopyBurst(anchorEl, label = 'Copiado') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const pill = document.createElement('div');
  pill.className = 'copy-burst-pill';
  pill.textContent = `${label} ✓`;
  pill.style.left = `${rect.left + rect.width / 2}px`;
  pill.style.top = `${rect.top}px`;
  document.body.appendChild(pill);
  setTimeout(() => pill.remove(), 540);
}

/* ---------------- Master Motion Init ---------------- */
export function initMotionEngine() {
  refreshIcons();
  initThemeToggle();
}