/* =========================================================
   MOTION ENGINE — APPLE / LINEAR FUNCTIONAL MICRO-INTERACTIONS
   GPU-Only (transform, opacity) · Zero Forced Reflows
   ========================================================= */

const THEME_STORAGE_KEY = 'expedientes_motion_theme_v1';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const isMobileViewport = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(max-width: 860px)').matches;

const hasGsap = () => typeof window !== 'undefined' && typeof window.gsap !== 'undefined';

let headerObserver = null;
let toolbarObserver = null;
let activeViewKind = 'welcome';

/* ---------------- Lucide Icon Hydration ---------------- */
export function refreshIcons() {
  if (typeof window === 'undefined' || !window.lucide?.createIcons) return;
  try {
    window.lucide.createIcons({
      attrs: { 'stroke-width': 1.75 }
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
  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  meta.setAttribute('content', isDark ? '#000000' : '#F5F5F7');
}

export function getSavedTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
  }
}

export function applyTheme(theme) {
  const mode = theme === 'dark' ? 'dark' : 'light';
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
      const current = document.documentElement.getAttribute('data-theme') === 'dark' ? 'dark' : 'light';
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

/* ---------------- Clean View Transitions (180ms GPU Only) ---------------- */
export function runViewTransition(swapFn, { direction = 'forward' } = {}) {
  scrollToTopInstant();
  if (typeof swapFn === 'function') swapFn();
  refreshIcons();

  if (prefersReducedMotion() || !hasGsap()) return;
  const activeStage = document.querySelector('#appShell:not(.hidden), #welcomeScreen:not(.hidden)');
  if (!activeStage) return;

  window.gsap.fromTo(
    activeStage,
    { opacity: 0.72, y: direction === 'forward' ? 6 : -6 },
    { opacity: 1, y: 0, duration: 0.18, ease: 'power2.out', clearProps: 'transform,opacity' }
  );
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

/* ---------------- Tabular KPI Counter ---------------- */
export function animateKpiValue(el, target) {
  if (!el) return;
  const num = Number(target) || 0;
  const current = Number(String(el.textContent || '').replace(/\D+/g, ''));
  if (current === num) return;

  if (prefersReducedMotion() || !hasGsap() || Number.isNaN(current)) {
    el.textContent = String(num);
    return;
  }

  const counter = { val: current };
  window.gsap.to(counter, {
    val: num,
    duration: 0.24,
    ease: 'power2.out',
    onUpdate: () => {
      el.textContent = String(Math.round(counter.val));
    }
  });
}

/* ---------------- Sliding Active Pill Indicator (RAF Batched) ---------------- */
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

/* ---------------- Modal, Bottom-Sheet & Popover Animations ---------------- */
export function animateModalOpen(modalEl) {
  refreshIcons();
  if (!modalEl || prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;

  if (isMobileViewport()) {
    gsap.fromTo(
      modalEl,
      { yPercent: 100, opacity: 1 },
      { yPercent: 0, opacity: 1, duration: 0.24, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
    return;
  }

  gsap.fromTo(
    modalEl,
    { xPercent: -50, yPercent: -50, y: 8, scale: 0.98, opacity: 0 },
    { xPercent: -50, yPercent: -50, y: 0, scale: 1, opacity: 1, duration: 0.18, ease: 'power2.out', clearProps: 'opacity' }
  );
}

export function animatePopoverOpen(popoverEl) {
  refreshIcons();
  if (!popoverEl || prefersReducedMotion() || !hasGsap()) return;
  window.gsap.fromTo(
    popoverEl,
    { opacity: 0, y: -4, scale: 0.97 },
    { opacity: 1, y: 0, scale: 1, duration: 0.16, ease: 'power2.out', clearProps: 'transform,opacity' }
  );
}

/* ---------------- Compact Copy Pill ---------------- */
export function spawnCopyBurst(anchorEl, label = 'Copiado') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const pill = document.createElement('div');
  pill.className = 'copy-burst-pill';
  pill.textContent = `${label} ✓`;
  pill.style.left = `${rect.left + rect.width / 2}px`;
  pill.style.top = `${rect.top}px`;
  document.body.appendChild(pill);
  setTimeout(() => pill.remove(), 620);
}

/* ---------------- Master Motion Init ---------------- */
export function initMotionEngine() {
  refreshIcons();
  initThemeToggle();
}