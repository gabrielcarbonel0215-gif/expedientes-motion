/* =========================================================
   MOTION ENGINE — GSAP 3.12 + SCROLLTRIGGER + LENIS + LUCIDE
   ========================================================= */

const THEME_STORAGE_KEY = 'expedientes_motion_theme_v1';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const hasGsap = () => typeof window !== 'undefined' && typeof window.gsap !== 'undefined';
const hasScrollTrigger = () => typeof window !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
const hasLenis = () => typeof window !== 'undefined' && typeof window.Lenis !== 'undefined';

let canvasState = null;
let lenisInstance = null;
let tableTriggers = [];
let parallaxBound = false;

/* ---------------- Lucide Icon Hydration ---------------- */
export function refreshIcons() {
  if (typeof window === 'undefined' || !window.lucide?.createIcons) return;
  try {
    window.lucide.createIcons({
      attrs: {
        'stroke-width': 1.65
      }
    });
  } catch {
    // ignore lucide hydration errors on transient DOM nodes
  }
}

/* ---------------- Dual Theme (Obsidian Dark + Alabaster Light) ---------------- */
export function getSavedTheme() {
  try {
    const val = localStorage.getItem(THEME_STORAGE_KEY);
    return val === 'dark' ? 'dark' : 'light';
  } catch {
    return 'light';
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
    lbl.textContent = mode === 'dark' ? 'Modo Claro' : 'Obsidian Dark';
  });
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

/* ---------------- Lenis Smooth Scroll & ScrollTrigger ---------------- */
export function initSmoothScroll() {
  if (!hasGsap()) return;
  const gsap = window.gsap;

  if (hasScrollTrigger()) {
    gsap.registerPlugin(window.ScrollTrigger);
  }

  if (!prefersReducedMotion() && hasLenis() && !lenisInstance) {
    lenisInstance = new window.Lenis({
      duration: 1.15,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.5
    });

    if (hasScrollTrigger()) {
      lenisInstance.on('scroll', window.ScrollTrigger.update);
    }

    gsap.ticker.add((time) => {
      lenisInstance?.raf(time * 1000);
    });
    gsap.ticker.lagSmoothing(0);
  }

  const progressBar = document.getElementById('scrollProgressBar');
  if (progressBar && hasScrollTrigger() && !prefersReducedMotion()) {
    gsap.to(progressBar, {
      scaleX: 1,
      ease: 'none',
      scrollTrigger: {
        trigger: document.documentElement,
        start: 0,
        end: 'max',
        scrub: 0.15
      }
    });
  }
}

export function scrollToTopInstant() {
  if (lenisInstance) {
    lenisInstance.scrollTo(0, { immediate: true });
  } else {
    window.scrollTo(0, 0);
  }
}

export function refreshScrollChoreography() {
  if (!hasScrollTrigger() || prefersReducedMotion()) return;
  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;

  if (!parallaxBound) {
    parallaxBound = true;
    const brandWrap = document.querySelector('.welcome-brand-logo-wrap');
    if (brandWrap) {
      gsap.to(brandWrap, {
        y: -24,
        ease: 'none',
        scrollTrigger: {
          trigger: '#welcomeScreen',
          start: 'top top',
          end: 'bottom top',
          scrub: true
        }
      });
    }
  }

  ScrollTrigger.refresh();
}

/* ---------------- Restrained Architectural Ambient Canvas ---------------- */
export function initWelcomeCanvas() {
  const canvas = document.getElementById('welcomeMotionCanvas');
  if (!canvas || prefersReducedMotion()) return;
  if (canvasState?.running) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  let width = 0;
  let height = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
  let smoothX = 0.5;
  let smoothY = 0.5;
  let t = 0;
  let rafId = 0;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  resize();
  window.addEventListener('resize', resize);

  window.addEventListener(
    'pointermove',
    (e) => {
      pointerX = e.clientX / Math.max(1, width);
      pointerY = e.clientY / Math.max(1, height);
    },
    { passive: true }
  );

  const draw = () => {
    const welcome = document.getElementById('welcomeScreen');
    if (document.hidden || !welcome || welcome.classList.contains('hidden')) {
      rafId = requestAnimationFrame(draw);
      return;
    }

    t += 0.004;
    smoothX += (pointerX - smoothX) * 0.045;
    smoothY += (pointerY - smoothY) * 0.045;

    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

    // 1. Subtle Silk Aura tracking cursor
    const cx = width * (0.45 + smoothX * 0.35 + Math.sin(t) * 0.04);
    const cy = height * (0.3 + smoothY * 0.35 + Math.cos(t * 0.8) * 0.04);
    const radius = Math.max(width, height) * 0.52;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    if (isLight) {
      grad.addColorStop(0, 'rgba(154, 114, 40, 0.09)');
      grad.addColorStop(0.55, 'rgba(13, 15, 20, 0.025)');
      grad.addColorStop(1, 'transparent');
    } else {
      grad.addColorStop(0, 'rgba(212, 175, 106, 0.085)');
      grad.addColorStop(0.5, 'rgba(244, 242, 236, 0.025)');
      grad.addColorStop(1, 'transparent');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // 2. Architectural Hairline Coordinate Grid on Right Stage
    const stageLeft = width > 1020 ? width * 0.39 : 0;
    const step = 110;
    const driftX = (smoothX - 0.5) * -12;
    const driftY = (smoothY - 0.5) * -12;
    ctx.strokeStyle = isLight ? 'rgba(13, 15, 20, 0.04)' : 'rgba(255, 255, 255, 0.032)';
    ctx.lineWidth = 1;

    for (let x = stageLeft + (driftX % step); x < width; x += step) {
      if (x < stageLeft) continue;
      ctx.beginPath();
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
      ctx.stroke();
    }
    for (let y = (driftY % step); y < height; y += step) {
      ctx.beginPath();
      ctx.moveTo(stageLeft, y);
      ctx.lineTo(width, y);
      ctx.stroke();
    }

    rafId = requestAnimationFrame(draw);
  };

  rafId = requestAnimationFrame(draw);
  canvasState = { running: true, stop: () => cancelAnimationFrame(rafId) };
}

/* ---------------- Masked Kinetic Typography ---------------- */
export function animateKineticText(el) {
  if (!el) return;
  const text = String(el.textContent || '').trim();
  if (!text) return;

  if (prefersReducedMotion() || !hasGsap()) return;

  const words = text.split(/\s+/).filter(Boolean);
  el.innerHTML = words
    .map((word) => `<span class="k-word-mask"><span class="k-word-inner">${word.replace(/&/g, '&amp;').replace(/</g, '&lt;')}</span></span>`)
    .join(' ');

  const inners = el.querySelectorAll('.k-word-inner');
  window.gsap.fromTo(
    inners,
    { yPercent: 112, rotateZ: 1.6, opacity: 0 },
    {
      yPercent: 0,
      rotateZ: 0,
      opacity: 1,
      duration: 0.72,
      stagger: 0.055,
      ease: 'power4.out',
      clearProps: 'transform'
    }
  );
}

/* ---------------- Welcome Entrance Stagger ---------------- */
export function playWelcomeEntrance() {
  refreshIcons();
  attachMagneticButtons();
  attachMagneticCards();
  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const cards = document.querySelectorAll('#personasGrid .persona-card');
  const title = document.querySelector('.welcome-title');
  const logo = document.querySelector('.welcome-brand-logo-wrap');

  if (logo) {
    gsap.killTweensOf(logo);
    gsap.fromTo(
      logo,
      { opacity: 0, scale: 0.9, y: 12 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.75,
        ease: 'back.out(1.4)',
        onComplete: () => {
          gsap.to(logo, {
            y: -7,
            duration: 3.1,
            repeat: -1,
            yoyo: true,
            ease: 'sine.inOut'
          });
        }
      }
    );
  }
  if (title) {
    animateKineticText(title);
  }
  if (cards.length) {
    gsap.fromTo(
      cards,
      { opacity: 0, y: 24, scale: 0.94 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: 0.56,
        stagger: 0.055,
        ease: 'back.out(1.45)',
        clearProps: 'opacity,transform'
      }
    );
  }
  refreshScrollChoreography();
}

/* ---------------- Spring Magnetic Physics (Buttons & Bento Cards) ---------------- */
export function attachMagneticButtons(root = document) {
  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const buttons = root.querySelectorAll('[data-magnetic="button"]');

  buttons.forEach((btn) => {
    if (btn.dataset.magneticBtnBound === '1') return;
    btn.dataset.magneticBtnBound = '1';

    const xTo = gsap.quickTo(btn, 'x', { duration: 0.55, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.55, ease: 'elastic.out(1, 0.45)' });

    btn.addEventListener('pointermove', (e) => {
      const rect = btn.getBoundingClientRect();
      const relX = (e.clientX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2);
      const relY = (e.clientY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2);
      xTo(relX * 5.5);
      yTo(relY * 4.5);
    });

    btn.addEventListener('pointerleave', () => {
      xTo(0);
      yTo(0);
    });
  });
}

export function attachMagneticCards(root = document) {
  const cards = root.querySelectorAll('[data-magnetic="card"], [data-magnetic="kpi"]');
  const reduce = prefersReducedMotion();
  const canGsap = hasGsap() && !reduce;
  const gsap = window.gsap;

  cards.forEach((card) => {
    if (card.dataset.magneticBound === '1') return;
    card.dataset.magneticBound = '1';

    const rXTo = canGsap ? gsap.quickTo(card, 'rotationX', { duration: 0.4, ease: 'power3.out' }) : null;
    const rYTo = canGsap ? gsap.quickTo(card, 'rotationY', { duration: 0.4, ease: 'power3.out' }) : null;
    const yTo = canGsap ? gsap.quickTo(card, 'y', { duration: 0.4, ease: 'power3.out' }) : null;

    if (canGsap) {
      gsap.set(card, { transformPerspective: 900 });
    }

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);

      if (!canGsap) return;
      const tiltX = ((y / rect.height) - 0.5) * -4.5;
      const tiltY = ((x / rect.width) - 0.5) * 5;
      rXTo(tiltX);
      rYTo(tiltY);
      yTo(-2.5);
    });

    card.addEventListener('pointerleave', () => {
      if (!canGsap) return;
      rXTo(0);
      rYTo(0);
      yTo(0);
    });
  });
}

/* ---------------- Luminous Morph View Transition (No Black Curtain) ---------------- */
export function runViewTransition(swapFn) {
  scrollToTopInstant();
  if (typeof swapFn === 'function') swapFn();
  refreshIcons();

  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const bar = document.getElementById('scrollProgressBar');
  const activeStage = document.querySelector('#appShell:not(.hidden), #welcomeScreen:not(.hidden)');

  if (bar) {
    gsap.fromTo(bar, { scaleX: 0, opacity: 1 }, { scaleX: 1, duration: 0.45, ease: 'power3.out' });
    gsap.to(bar, { scaleX: 0, opacity: 0, duration: 0.35, delay: 0.35, ease: 'power2.in' });
  }

  if (activeStage) {
    gsap.fromTo(
      activeStage,
      { opacity: 0.25, y: 18, scale: 0.985 },
      { opacity: 1, y: 0, scale: 1, duration: 0.48, ease: 'expo.out', clearProps: 'transform,opacity' }
    );
  }
}

export function playWorkspaceEntrance() {
  refreshIcons();
  attachMagneticButtons();
  attachMagneticCards();
  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;

  const kpis = document.querySelectorAll('.kpi-card');
  if (kpis.length) {
    gsap.fromTo(
      kpis,
      { opacity: 0, y: 22, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.55, stagger: 0.06, ease: 'back.out(1.4)', clearProps: 'transform' }
    );
  }
  refreshScrollChoreography();
}

/* ---------------- ScrollTrigger Table & Mobile Card Choreography ---------------- */
export function animateTableCascade() {
  tableTriggers.forEach((tr) => tr?.kill?.());
  tableTriggers = [];

  if (prefersReducedMotion() || !hasGsap()) return;
  const rows = document.querySelectorAll('[data-stagger-row]');
  if (!rows.length) return;

  if (hasScrollTrigger()) {
    const ScrollTrigger = window.ScrollTrigger;
    const created = ScrollTrigger.batch('[data-stagger-row]', {
      start: 'top 96%',
      once: true,
      onEnter: (batch) => {
        window.gsap.fromTo(
          batch,
          { opacity: 0, y: 18, scale: 0.99 },
          { opacity: 1, y: 0, scale: 1, duration: 0.48, stagger: 0.028, ease: 'power3.out', clearProps: 'transform' }
        );
      }
    });
    if (Array.isArray(created)) {
      tableTriggers = created;
    }
    ScrollTrigger.refresh();
    return;
  }

  const subset = Array.from(rows).slice(0, 24);
  window.gsap.fromTo(
    subset,
    { opacity: 0, y: 12 },
    { opacity: 1, y: 0, duration: 0.36, stagger: 0.024, ease: 'power3.out', clearProps: 'transform' }
  );
}

/* ---------------- Tabular KPI Counter Tween ---------------- */
export function animateKpiValue(el, target) {
  if (!el) return;
  const num = Number(target) || 0;
  if (prefersReducedMotion() || !hasGsap()) {
    el.textContent = String(num);
    return;
  }
  const current = Number(String(el.textContent || '').replace(/\D+/g, '')) || 0;
  const counter = { val: current };
  window.gsap.to(counter, {
    val: num,
    duration: 0.5,
    ease: 'power3.out',
    onUpdate: () => {
      el.textContent = String(Math.round(counter.val));
    }
  });
}

/* ---------------- Sliding Indicator Pill ---------------- */
export function updateSlidingIndicator(containerSelector) {
  const container =
    typeof containerSelector === 'string' ? document.querySelector(containerSelector) : containerSelector;
  if (!container) return;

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

  indicator.style.opacity = '1';
  indicator.style.width = `${active.offsetWidth}px`;
  indicator.style.transform = `translateX(${active.offsetLeft}px)`;
}

/* ---------------- Modal Open / Close Choreo ---------------- */
export function animateModalOpen(modalEl) {
  refreshIcons();
  if (!modalEl || prefersReducedMotion() || !hasGsap()) return;
  window.gsap.fromTo(
    modalEl,
    { opacity: 0, scale: 0.95 },
    { opacity: 1, scale: 1, duration: 0.32, ease: 'back.out(1.2)', clearProps: 'opacity' }
  );
}

/* ---------------- Electric Ice-Sky Copy Spring Burst ---------------- */
export function spawnCopyBurst(anchorEl, label = 'Copiado') {
  if (!anchorEl) return;
  const rect = anchorEl.getBoundingClientRect();
  const pill = document.createElement('div');
  pill.className = 'copy-burst-pill';
  pill.textContent = `${label} ✓`;
  pill.style.left = `${rect.left + rect.width / 2}px`;
  pill.style.top = `${rect.top}px`;
  document.body.appendChild(pill);
  setTimeout(() => pill.remove(), 760);
}

/* ---------------- Master Motion Init ---------------- */
export function initMotionEngine() {
  refreshIcons();
  initThemeToggle();
  initSmoothScroll();
  initWelcomeCanvas();
  attachMagneticButtons(document);
  attachMagneticCards(document);
}
