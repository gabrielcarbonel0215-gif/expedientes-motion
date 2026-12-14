/* =========================================================
   CONTINUOUS MOTION GRAPHICS ENGINE — GSAP + SCROLLTRIGGER + LENIS + LUCIDE
   GPU-Only (transform, opacity, clip-path) · Desktop & Android Adaptive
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
const hasScrollTrigger = () => typeof window !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
const hasLenis = () => typeof window !== 'undefined' && typeof window.Lenis !== 'undefined';

let canvasState = null;
let lenisInstance = null;
let tableTriggers = [];
let welcomeMm = null;
let workspaceMm = null;
let activeViewKind = 'welcome';
let morphInFlight = false;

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

/* ---------------- Dynamic Theme & Android Status Bar Sync ---------------- */
export function syncThemeColorMeta(view = activeViewKind) {
  if (view) activeViewKind = view;
  const meta = document.getElementById('metaThemeColor');
  if (!meta) return;

  const isDark = document.documentElement.getAttribute('data-theme') === 'dark';
  if (isDark) {
    meta.setAttribute('content', '#08090C');
    return;
  }

  const isMobile = isMobileViewport();
  if (activeViewKind === 'welcome' && isMobile) {
    meta.setAttribute('content', '#0B172A');
  } else {
    meta.setAttribute('content', '#FAF8F5');
  }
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

  const quickThemeText = document.getElementById('androidQuickThemeText');
  if (quickThemeText) {
    quickThemeText.textContent = mode === 'dark' ? 'Obsidian Dark' : 'Modo Claro';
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

  if (typeof window !== 'undefined' && !window.__themeMetaResizeBound) {
    window.__themeMetaResizeBound = true;
    window.addEventListener('resize', () => syncThemeColorMeta(activeViewKind), { passive: true });
  }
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
      duration: 1.05,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.95,
      touchMultiplier: 1.35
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
  window.ScrollTrigger.refresh();
}

/* ---------------- Desktop-Only Ambient Silk Canvas ---------------- */
export function initWelcomeCanvas() {
  if (isMobileViewport() || prefersReducedMotion()) {
    canvasState?.stop?.();
    canvasState = null;
    return;
  }

  const canvas = document.getElementById('welcomeMotionCanvas');
  if (!canvas) return;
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
  let stopped = false;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const onPointerMove = (e) => {
    pointerX = e.clientX / Math.max(1, width);
    pointerY = e.clientY / Math.max(1, height);
  };

  resize();
  window.addEventListener('resize', resize, { passive: true });
  window.addEventListener('pointermove', onPointerMove, { passive: true });

  const draw = () => {
    if (stopped) return;
    if (isMobileViewport()) {
      ctx.clearRect(0, 0, width, height);
      rafId = requestAnimationFrame(draw);
      return;
    }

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

    // Subtle Editorial Silk Aura
    const cx = width * (0.45 + smoothX * 0.35 + Math.sin(t) * 0.04);
    const cy = height * (0.3 + smoothY * 0.35 + Math.cos(t * 0.8) * 0.04);
    const radius = Math.max(width, height) * 0.52;
    const grad = ctx.createRadialGradient(cx, cy, 0, cx, cy, radius);
    if (isLight) {
      grad.addColorStop(0, 'rgba(212, 175, 55, 0.09)');
      grad.addColorStop(0.55, 'rgba(0, 82, 255, 0.025)');
      grad.addColorStop(1, 'transparent');
    } else {
      grad.addColorStop(0, 'rgba(212, 175, 106, 0.085)');
      grad.addColorStop(0.5, 'rgba(244, 242, 236, 0.025)');
      grad.addColorStop(1, 'transparent');
    }
    ctx.fillStyle = grad;
    ctx.fillRect(0, 0, width, height);

    // Subtle Hairline Coordinate Grid on Right Stage
    const stageLeft = width > 1020 ? width * 0.39 : 0;
    const step = 110;
    const driftX = (smoothX - 0.5) * -10;
    const driftY = (smoothY - 0.5) * -10;
    ctx.strokeStyle = isLight ? 'rgba(11, 23, 42, 0.035)' : 'rgba(255, 255, 255, 0.032)';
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
  canvasState = {
    running: true,
    stop: () => {
      stopped = true;
      cancelAnimationFrame(rafId);
      window.removeEventListener('resize', resize);
      window.removeEventListener('pointermove', onPointerMove);
    }
  };
}

/* ---------------- Masked Kinetic Typography ---------------- */
export function animateKineticText(el) {
  if (!el) return;
  const text = String(el.textContent || '').trim();
  if (!text) return;

  if (prefersReducedMotion() || !hasGsap()) return;

  const words = text.split(/\s+/).filter(Boolean);
  el.innerHTML = words
    .map(
      (word) =>
        `<span class="k-word-mask"><span class="k-word-inner">${word
          .replace(/&/g, '&amp;')
          .replace(/</g, '&lt;')}</span></span>`
    )
    .join(' ');

  const inners = el.querySelectorAll('.k-word-inner');
  window.gsap.fromTo(
    inners,
    { yPercent: 112, rotateZ: 1.5, opacity: 0 },
    {
      yPercent: 0,
      rotateZ: 0,
      opacity: 1,
      duration: 0.72,
      stagger: 0.05,
      ease: 'power4.out',
      clearProps: 'transform'
    }
  );
}

/* ---------------- Connected Welcome Scrollytelling (matchMedia) ---------------- */
export function setupWelcomeScrollytelling() {
  if (welcomeMm) {
    welcomeMm.revert();
    welcomeMm = null;
  }
  if (!hasGsap() || !hasScrollTrigger() || prefersReducedMotion()) return;

  const welcome = document.getElementById('welcomeScreen');
  if (!welcome || welcome.classList.contains('hidden')) return;

  const gsap = window.gsap;
  welcomeMm = gsap.matchMedia();

  // Desktop Continuous Scrollytelling
  welcomeMm.add('(min-width: 861px)', () => {
    initWelcomeCanvas();

    const waveSvg = document.querySelector('.brand-wave-svg');
    const logoWrap = document.querySelector('.welcome-brand-logo-wrap');
    const rings = document.querySelector('.brand-architectural-rings');
    const tonalVeil = document.getElementById('welcomeTonalVeil');
    const thread = document.getElementById('welcomeNarrativeThread');
    const pulseCards = document.querySelectorAll('#welcomePulseAct .pulse-card');
    const specFills = document.querySelectorAll('#welcomePulseAct .pulse-spec-fill');

    if (logoWrap || rings || waveSvg || tonalVeil) {
      const heroTl = gsap.timeline({
        scrollTrigger: {
          trigger: '#welcomeScreen',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.65
        }
      });
      if (waveSvg) heroTl.to(waveSvg, { yPercent: -4, ease: 'none' }, 0);
      if (logoWrap) heroTl.to(logoWrap, { scale: 0.92, y: -22, ease: 'none' }, 0);
      if (rings) heroTl.to(rings, { rotation: 75, ease: 'none' }, 0);
      if (tonalVeil) heroTl.to(tonalVeil, { opacity: 0.9, ease: 'none' }, 0);
    }

    if (thread) {
      gsap.fromTo(
        thread,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '#welcomeHeroAct',
            start: 'bottom 88%',
            end: 'bottom 42%',
            scrub: 0.45
          }
        }
      );
    }

    if (pulseCards.length) {
      gsap.fromTo(
        pulseCards,
        { opacity: 0, y: 28, clipPath: 'inset(14% 0% 0% 0% round 20px)' },
        {
          opacity: 1,
          y: 0,
          clipPath: 'inset(0% 0% 0% 0% round 20px)',
          duration: 0.65,
          stagger: 0.09,
          ease: 'power3.out',
          clearProps: 'transform,clipPath',
          scrollTrigger: {
            trigger: '#welcomePulseAct',
            start: 'top 84%',
            once: true
          }
        }
      );
    }

    if (specFills.length) {
      gsap.fromTo(
        specFills,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.72,
          stagger: 0.08,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: '#welcomePulseAct',
            start: 'top 80%',
            once: true
          }
        }
      );
    }
  });

  // Android / Mobile GPU-Only Scrollytelling (Canvas off, 60fps locked)
  welcomeMm.add('(max-width: 860px)', () => {
    canvasState?.stop?.();
    canvasState = null;

    const logoWrap = document.querySelector('.welcome-brand-logo-wrap');
    const thread = document.getElementById('welcomeNarrativeThread');
    const pulseCards = document.querySelectorAll('#welcomePulseAct .pulse-card');
    const specFills = document.querySelectorAll('#welcomePulseAct .pulse-spec-fill');

    if (logoWrap) {
      gsap.to(logoWrap, {
        scale: 0.86,
        y: -14,
        opacity: 0.68,
        ease: 'none',
        scrollTrigger: {
          trigger: '.welcome-brand-panel',
          start: 'top top',
          end: 'bottom top',
          scrub: 0.4
        }
      });
    }

    if (thread) {
      gsap.fromTo(
        thread,
        { scaleY: 0 },
        {
          scaleY: 1,
          ease: 'none',
          scrollTrigger: {
            trigger: '#welcomeHeroAct',
            start: 'bottom 92%',
            end: 'bottom 55%',
            scrub: 0.4
          }
        }
      );
    }

    if (pulseCards.length) {
      gsap.fromTo(
        pulseCards,
        { opacity: 0, y: 20 },
        {
          opacity: 1,
          y: 0,
          duration: 0.5,
          stagger: 0.07,
          ease: 'power3.out',
          clearProps: 'transform',
          scrollTrigger: {
            trigger: '#welcomePulseAct',
            start: 'top 88%',
            once: true
          }
        }
      );
    }

    if (specFills.length) {
      gsap.fromTo(
        specFills,
        { scaleX: 0 },
        {
          scaleX: 1,
          duration: 0.58,
          stagger: 0.06,
          ease: 'expo.out',
          scrollTrigger: {
            trigger: '#welcomePulseAct',
            start: 'top 85%',
            once: true
          }
        }
      );
    }
  });

  window.ScrollTrigger.refresh();
}

/* ---------------- Connected Workspace Scrollytelling (matchMedia) ---------------- */
export function setupWorkspaceScrollytelling() {
  if (workspaceMm) {
    workspaceMm.revert();
    workspaceMm = null;
  }
  if (!hasGsap() || !hasScrollTrigger() || prefersReducedMotion()) return;

  const shell = document.getElementById('appShell');
  if (!shell || shell.classList.contains('hidden')) return;

  const gsap = window.gsap;
  const ScrollTrigger = window.ScrollTrigger;
  workspaceMm = gsap.matchMedia();

  const bindCommonScrollHandoff = () => {
    const headingBlock = document.querySelector('.workspace-heading-block');
    const compactTitle = document.getElementById('topbarCompactTitle');
    const tonalVeil = document.getElementById('workspaceTonalVeil');

    if (headingBlock && compactTitle) {
      gsap.set(compactTitle, { opacity: 0, y: 8 });
      const titleTl = gsap.timeline({
        scrollTrigger: {
          trigger: '.workspace-header',
          start: 'top 64px',
          end: 'bottom 48px',
          scrub: 0.4
        }
      });
      titleTl
        .to(headingBlock, { y: -14, scale: 0.96, opacity: 0.18, ease: 'none' }, 0)
        .to(compactTitle, { opacity: 1, y: 0, ease: 'none' }, 0.15);
    }

    if (tonalVeil) {
      gsap.to(tonalVeil, {
        opacity: 0.85,
        ease: 'none',
        scrollTrigger: {
          trigger: '#appShell',
          start: 'top top',
          end: 'bottom bottom',
          scrub: 0.65
        }
      });
    }
  };

  workspaceMm.add('(min-width: 861px)', () => {
    bindCommonScrollHandoff();

    const kpiGrid = document.querySelector('.kpi-grid');
    if (kpiGrid) {
      gsap.to(kpiGrid, {
        y: -6,
        scale: 0.985,
        ease: 'none',
        scrollTrigger: {
          trigger: '.kpi-grid',
          start: 'top 76px',
          end: 'bottom 64px',
          scrub: 0.45
        }
      });
    }

    const toolbar = document.querySelector('.toolbar');
    if (toolbar) {
      ScrollTrigger.create({
        trigger: toolbar,
        start: 'top 70px',
        onEnter: () => toolbar.classList.add('is-stuck'),
        onLeaveBack: () => toolbar.classList.remove('is-stuck')
      });
    }
  });

  workspaceMm.add('(max-width: 860px)', () => {
    bindCommonScrollHandoff();
  });

  ScrollTrigger.refresh();
}

/* ---------------- Welcome Entrance Choreography ---------------- */
export function playWelcomeEntrance() {
  syncThemeColorMeta('welcome');
  refreshIcons();
  attachMagneticButtons();
  attachMagneticCards();

  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const cards = document.querySelectorAll('#personasGrid .persona-card');
  const title = document.querySelector('.welcome-title');
  const logo = document.querySelector('.welcome-brand-logo-wrap');
  const ringPath = document.querySelector('.brand-crest-ring-path');
  const waveSvg = document.querySelector('.brand-wave-svg');

  if (ringPath) {
    gsap.fromTo(ringPath, { strokeDashoffset: 930 }, { strokeDashoffset: 0, duration: 1.05, ease: 'expo.out' });
  }

  if (waveSvg && !isMobileViewport()) {
    gsap.fromTo(
      waveSvg,
      { clipPath: 'inset(0% 0% 100% 0%)' },
      { clipPath: 'inset(0% 0% 0% 0%)', duration: 0.78, ease: 'expo.out', clearProps: 'clipPath' }
    );
  }

  if (logo) {
    gsap.killTweensOf(logo);
    gsap.fromTo(
      logo,
      { opacity: 0, scale: 0.9, y: 12 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: 0.72,
        ease: 'back.out(1.4)',
        onComplete: () => {
          if (!isMobileViewport()) {
            gsap.to(logo, {
              y: -6,
              duration: 3.1,
              repeat: -1,
              yoyo: true,
              ease: 'sine.inOut'
            });
          }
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
        stagger: 0.05,
        ease: 'back.out(1.38)',
        clearProps: 'opacity,transform'
      }
    );
  }

  setupWelcomeScrollytelling();
}

/* ---------------- Desktop-Only Spring Magnetic Physics ---------------- */
export function attachMagneticButtons(root = document) {
  if (prefersReducedMotion() || !hasGsap() || isMobileViewport()) return;
  const gsap = window.gsap;
  const buttons = root.querySelectorAll('[data-magnetic="button"]');

  buttons.forEach((btn) => {
    if (btn.dataset.magneticBtnBound === '1') return;
    btn.dataset.magneticBtnBound = '1';

    const xTo = gsap.quickTo(btn, 'x', { duration: 0.55, ease: 'elastic.out(1, 0.45)' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.55, ease: 'elastic.out(1, 0.45)' });

    btn.addEventListener('pointermove', (e) => {
      if (e.pointerType === 'touch' || isMobileViewport()) return;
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
  if (!root || isMobileViewport()) return;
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
      if (e.pointerType === 'touch' || isMobileViewport()) return;
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);

      if (!canGsap) return;
      const tiltX = ((y / rect.height) - 0.5) * -4.2;
      const tiltY = ((x / rect.width) - 0.5) * 4.8;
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

/* ---------------- Shared-Element FLIP Morph Transition (No Black Curtain) ---------------- */
export function runSharedElementTransition(
  swapFn,
  { sourceEl = null, targetSelector = '', direction = 'forward' } = {}
) {
  const morphLayer = document.getElementById('sharedMorphLayer');

  if (prefersReducedMotion() || !hasGsap() || !morphLayer || morphInFlight) {
    scrollToTopInstant();
    if (typeof swapFn === 'function') swapFn();
    refreshIcons();
    return;
  }

  morphInFlight = true;
  const gsap = window.gsap;
  morphLayer.innerHTML = '';

  const fallbackOriginX = Math.round(window.innerWidth / 2);
  const fallbackOriginY = Math.round(window.innerHeight / 2);

  let sourceRect = null;
  let ghostAvatar = null;

  try {
    if (sourceEl && typeof sourceEl.getBoundingClientRect === 'function') {
      const r = sourceEl.getBoundingClientRect();
      if (r.width > 0 && r.height > 0) {
        sourceRect = r;
        const clone = sourceEl.cloneNode(true);
        clone.className = 'shared-morph-avatar';
        clone.style.cssText = '';
        if (sourceEl.style.background) clone.style.background = sourceEl.style.background;
        if (sourceEl.style.color) clone.style.color = sourceEl.style.color;
        clone.style.left = `${r.left}px`;
        clone.style.top = `${r.top}px`;
        clone.style.width = `${r.width}px`;
        clone.style.height = `${r.height}px`;
        ghostAvatar = clone;
      }
    }

    const originX = sourceRect ? Math.round(sourceRect.left + sourceRect.width / 2) : fallbackOriginX;
    const originY = sourceRect ? Math.round(sourceRect.top + sourceRect.height / 2) : fallbackOriginY;

    const veil = document.createElement('div');
    veil.className = 'shared-morph-veil';
    morphLayer.appendChild(veil);
    if (ghostAvatar) morphLayer.appendChild(ghostAvatar);

    const tl = gsap.timeline({
      onComplete: () => {
        morphLayer.innerHTML = '';
        morphInFlight = false;
      }
    });

    tl.fromTo(
      veil,
      { clipPath: `circle(0% at ${originX}px ${originY}px)`, opacity: 0.92 },
      {
        clipPath: `circle(150% at ${originX}px ${originY}px)`,
        opacity: 1,
        duration: 0.24,
        ease: 'power3.inOut'
      },
      0
    );

    tl.add(() => {
      scrollToTopInstant();
      if (typeof swapFn === 'function') swapFn();
      refreshIcons();

      const targetEl = targetSelector ? document.querySelector(targetSelector) : null;
      const targetRect = targetEl?.getBoundingClientRect();
      const activeStage = document.querySelector('#appShell:not(.hidden), #welcomeScreen:not(.hidden)');

      if (ghostAvatar && sourceRect && targetRect && targetRect.width > 0 && targetRect.height > 0) {
        const dx = targetRect.left + targetRect.width / 2 - (sourceRect.left + sourceRect.width / 2);
        const dy = targetRect.top + targetRect.height / 2 - (sourceRect.top + sourceRect.height / 2);
        const scaleRatio = targetRect.width / Math.max(1, sourceRect.width);

        gsap.set(targetEl, { opacity: 0 });
        gsap.to(ghostAvatar, {
          x: dx,
          y: dy,
          scale: scaleRatio,
          duration: 0.42,
          ease: 'expo.out',
          onComplete: () => {
            if (targetEl) gsap.set(targetEl, { opacity: 1, clearProps: 'opacity' });
            gsap.to(ghostAvatar, { opacity: 0, duration: 0.14 });
          }
        });
      } else if (ghostAvatar) {
        gsap.to(ghostAvatar, {
          y: direction === 'forward' ? -24 : 24,
          scale: 0.8,
          opacity: 0,
          duration: 0.28,
          ease: 'power2.out'
        });
      }

      if (activeStage) {
        gsap.fromTo(
          activeStage,
          { opacity: 0.4, y: direction === 'forward' ? 14 : -14 },
          { opacity: 1, y: 0, duration: 0.44, ease: 'expo.out', clearProps: 'transform,opacity' }
        );
      }
    });

    tl.to(veil, { opacity: 0, duration: 0.26, ease: 'power2.out' }, '+=0.06');
  } catch {
    morphLayer.innerHTML = '';
    morphInFlight = false;
    scrollToTopInstant();
    if (typeof swapFn === 'function') swapFn();
    refreshIcons();
  }
}

export function runViewTransition(swapFn, opts = {}) {
  if (typeof opts === 'string') {
    runSharedElementTransition(swapFn, {});
    return;
  }
  runSharedElementTransition(swapFn, opts);
}

export function playWorkspaceEntrance() {
  if (welcomeMm) {
    welcomeMm.revert();
    welcomeMm = null;
  }
  syncThemeColorMeta('workspace');
  refreshIcons();
  attachMagneticButtons();
  attachMagneticCards();

  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;

  const kpis = document.querySelectorAll('.kpi-card');
  if (kpis.length) {
    gsap.fromTo(
      kpis,
      { opacity: 0, y: 20, scale: 0.94 },
      { opacity: 1, y: 0, scale: 1, duration: 0.52, stagger: 0.055, ease: 'back.out(1.4)', clearProps: 'transform' }
    );
  }
  setupWorkspaceScrollytelling();
}

/* ---------------- ScrollTrigger Table & Android Card Choreography ---------------- */
export function animateTableCascade() {
  tableTriggers.forEach((tr) => tr?.kill?.());
  tableTriggers = [];

  if (prefersReducedMotion() || !hasGsap()) return;
  const selector = isMobileViewport() ? '#mobileCards .mobile-card' : '#tableBody tr[data-stagger-row]';
  const rows = document.querySelectorAll(selector);
  if (!rows.length) return;

  if (hasScrollTrigger()) {
    const ScrollTrigger = window.ScrollTrigger;
    const created = ScrollTrigger.batch(selector, {
      start: 'top 98%',
      once: true,
      onEnter: (batch) => {
        window.gsap.fromTo(
          batch,
          { opacity: 0.35, y: 14, scale: 0.99 },
          { opacity: 1, y: 0, scale: 1, duration: 0.42, stagger: 0.02, ease: 'power3.out', clearProps: 'transform,opacity' }
        );
      }
    });
    if (Array.isArray(created)) {
      tableTriggers = created;
    }
    ScrollTrigger.refresh();
    return;
  }

  const subset = Array.from(rows).slice(0, 20);
  window.gsap.fromTo(
    subset,
    { opacity: 0.35, y: 10 },
    { opacity: 1, y: 0, duration: 0.34, stagger: 0.02, ease: 'power3.out', clearProps: 'transform,opacity' }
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
    duration: 0.52,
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

/* ---------------- Adaptive Modal / Android Bottom-Sheet Choreo ---------------- */
export function animateModalOpen(modalEl) {
  refreshIcons();
  if (!modalEl || prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;

  if (isMobileViewport()) {
    gsap.fromTo(
      modalEl,
      { xPercent: 0, yPercent: 100, y: 0, scale: 1, opacity: 1 },
      { xPercent: 0, yPercent: 0, y: 0, scale: 1, opacity: 1, duration: 0.4, ease: 'expo.out', clearProps: 'transform,opacity' }
    );
    return;
  }

  gsap.fromTo(
    modalEl,
    { xPercent: -50, yPercent: -50, y: 16, scale: 0.95, opacity: 0 },
    { xPercent: -50, yPercent: -50, y: 0, scale: 1, opacity: 1, duration: 0.34, ease: 'back.out(1.25)', clearProps: 'opacity' }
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
