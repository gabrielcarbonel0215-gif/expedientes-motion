/* =========================================================
   CONTINUOUS MOTION GRAPHICS ENGINE — GSAP + SCROLLTRIGGER + LENIS + LUCIDE
   60FPS Adaptive Architecture · GPU-Only (transform, opacity) · Mobile & Low-End Safe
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

export function isTouchDevice() {
  if (typeof window === 'undefined' || !window.matchMedia) return false;
  return window.matchMedia('(pointer: coarse)').matches;
}

export function isLowEndDevice() {
  if (prefersReducedMotion()) return true;
  if (typeof navigator === 'undefined') return false;
  const cores = navigator.hardwareConcurrency;
  if (typeof cores === 'number' && cores > 0 && cores <= 4) return true;
  const mem = navigator.deviceMemory;
  if (typeof mem === 'number' && mem > 0 && mem <= 4) return true;
  if (navigator.connection?.saveData === true) return true;
  return false;
}

export function isPerfLiteMode() {
  return isMobileViewport() || isTouchDevice() || isLowEndDevice();
}

const hasGsap = () => typeof window !== 'undefined' && typeof window.gsap !== 'undefined';
const hasScrollTrigger = () => typeof window !== 'undefined' && typeof window.ScrollTrigger !== 'undefined';
const hasLenis = () => typeof window !== 'undefined' && typeof window.Lenis !== 'undefined';

let canvasState = null;
let lenisInstance = null;
let lenisTickerFn = null;
let progressTween = null;
let tableTween = null;
let welcomeMm = null;
let workspaceMm = null;
let welcomeViewportObserver = null;
let activeViewKind = 'welcome';
let morphInFlight = false;
const pendingIndicatorRafs = new WeakMap();

function scheduleAfterFirstPaint(fn) {
  if (typeof window === 'undefined') return;
  requestAnimationFrame(() => {
    if (typeof window.requestIdleCallback === 'function') {
      window.requestIdleCallback(() => fn(), { timeout: 180 });
    } else {
      setTimeout(fn, 40);
    }
  });
}

function syncPerfClass() {
  if (typeof document === 'undefined' || !document.body) return;
  document.body.classList.toggle('perf-lite', isPerfLiteMode());
}

/* ---------------- Lucide Icon Hydration (O(1) Skip When Clean) ---------------- */
export function refreshIcons(root = document) {
  if (typeof window === 'undefined' || !window.lucide?.createIcons) return;
  const scope = root && typeof root.querySelector === 'function' ? root : document;
  if (!scope.querySelector('[data-lucide]')) return;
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
    let resizeTimer = 0;
    window.addEventListener(
      'resize',
      () => {
        clearTimeout(resizeTimer);
        resizeTimer = setTimeout(() => {
          syncPerfClass();
          syncThemeColorMeta(activeViewKind);
          syncSmoothScrollRuntime();
          syncScrollProgressBar();
        }, 180);
      },
      { passive: true }
    );
  }
}

/* ---------------- Lenis Smooth Scroll (Desktop Only) & ScrollTrigger ---------------- */
function destroyLenis() {
  if (lenisTickerFn && hasGsap()) {
    window.gsap.ticker.remove(lenisTickerFn);
    lenisTickerFn = null;
  }
  if (lenisInstance) {
    if (hasScrollTrigger()) {
      lenisInstance.off('scroll', window.ScrollTrigger.update);
    }
    lenisInstance.destroy();
    lenisInstance = null;
  }
}

function syncSmoothScrollRuntime() {
  if (!hasGsap()) return;
  const gsap = window.gsap;

  if (isPerfLiteMode() || !hasLenis()) {
    destroyLenis();
    return;
  }

  if (!lenisInstance) {
    lenisInstance = new window.Lenis({
      autoRaf: false,
      duration: 0.95,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      smoothWheel: true,
      syncTouch: false,
      wheelMultiplier: 0.95
    });

    if (hasScrollTrigger()) {
      lenisInstance.on('scroll', window.ScrollTrigger.update);
    }

    lenisTickerFn = (time) => {
      lenisInstance?.raf(time * 1000);
    };
    gsap.ticker.add(lenisTickerFn);
    gsap.ticker.lagSmoothing(0);
  }
}

function syncScrollProgressBar() {
  if (!hasGsap() || !hasScrollTrigger() || prefersReducedMotion() || isPerfLiteMode()) {
    progressTween?.scrollTrigger?.kill();
    progressTween?.kill();
    progressTween = null;
    return;
  }

  const progressBar = document.getElementById('scrollProgressBar');
  if (!progressBar || progressTween) return;

  progressTween = window.gsap.to(progressBar, {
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

export function initSmoothScroll() {
  if (!hasGsap()) return;
  const gsap = window.gsap;

  if (hasScrollTrigger()) {
    gsap.registerPlugin(window.ScrollTrigger);
    window.ScrollTrigger.config({
      ignoreMobileResize: true,
      limitCallbacks: true
    });
  }

  syncSmoothScrollRuntime();
  syncScrollProgressBar();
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

/* ---------------- Viewport Lifecycle for Welcome Animations & Canvas ---------------- */
function initWelcomeViewportObserver() {
  const welcome = document.getElementById('welcomeScreen');
  if (!welcome) return;

  if (welcomeViewportObserver) {
    welcomeViewportObserver.disconnect();
    welcomeViewportObserver = null;
  }

  if (typeof IntersectionObserver === 'undefined') {
    welcome.classList.toggle('is-in-view', !welcome.classList.contains('hidden'));
    return;
  }

  welcomeViewportObserver = new IntersectionObserver(
    (entries) => {
      const entry = entries[0];
      const inView = Boolean(entry?.isIntersecting) && !welcome.classList.contains('hidden') && !document.hidden;
      welcome.classList.toggle('is-in-view', inView);
      canvasState?.setVisible?.(inView);
    },
    { threshold: 0.01 }
  );
  welcomeViewportObserver.observe(welcome);
}

export function pauseWelcomeEffects() {
  const welcome = document.getElementById('welcomeScreen');
  if (welcome) welcome.classList.remove('is-in-view');
  canvasState?.setVisible?.(false);
}

export function resumeWelcomeEffects() {
  const welcome = document.getElementById('welcomeScreen');
  if (!welcome || welcome.classList.contains('hidden')) return;
  welcome.classList.add('is-in-view');
  initWelcomeViewportObserver();
  if (!isPerfLiteMode()) {
    initWelcomeCanvas();
    canvasState?.setVisible?.(!document.hidden);
  }
}

/* ---------------- Desktop High-Perf Ambient Silk Canvas (~30fps, Viewport-Gated) ---------------- */
export function initWelcomeCanvas() {
  if (isPerfLiteMode()) {
    canvasState?.stop?.();
    canvasState = null;
    return;
  }

  const canvas = document.getElementById('welcomeMotionCanvas');
  const welcome = document.getElementById('welcomeScreen');
  if (!canvas || !welcome) return;
  if (canvasState?.running) {
    canvasState.setVisible(!welcome.classList.contains('hidden') && !document.hidden);
    return;
  }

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
  let lastFrameTime = 0;
  let resizeTimer = 0;
  let stopped = false;
  let visible = !welcome.classList.contains('hidden') && !document.hidden;

  const resize = () => {
    const dpr = Math.min(window.devicePixelRatio || 1, 1.5);
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };

  const onResize = () => {
    clearTimeout(resizeTimer);
    resizeTimer = setTimeout(resize, 150);
  };

  const onPointerMove = (e) => {
    if (!visible) return;
    pointerX = e.clientX / Math.max(1, width);
    pointerY = e.clientY / Math.max(1, height);
  };

  const scheduleDraw = () => {
    if (stopped || !visible || rafId) return;
    rafId = requestAnimationFrame(draw);
  };

  const setVisible = (nextVisible) => {
    const canRun = Boolean(nextVisible) && !isPerfLiteMode() && !document.hidden && !welcome.classList.contains('hidden');
    if (visible === canRun) return;
    visible = canRun;
    if (!visible) {
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      return;
    }
    lastFrameTime = 0;
    scheduleDraw();
  };

  const onVisibilityChange = () => {
    setVisible(!document.hidden && !welcome.classList.contains('hidden'));
  };

  const draw = (now) => {
    rafId = 0;
    if (stopped || !visible || isPerfLiteMode() || document.hidden || welcome.classList.contains('hidden')) {
      return;
    }

    if (now - lastFrameTime < 32) {
      rafId = requestAnimationFrame(draw);
      return;
    }
    lastFrameTime = now;

    t += 0.008;
    smoothX += (pointerX - smoothX) * 0.07;
    smoothY += (pointerY - smoothY) * 0.07;

    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';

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

    const stageLeft = width > 1020 ? width * 0.39 : 0;
    const step = 110;
    const driftX = (smoothX - 0.5) * -10;
    const driftY = (smoothY - 0.5) * -10;
    ctx.strokeStyle = isLight ? 'rgba(11, 23, 42, 0.035)' : 'rgba(255, 255, 255, 0.032)';
    ctx.lineWidth = 1;

    ctx.beginPath();
    for (let x = stageLeft + (driftX % step); x < width; x += step) {
      if (x < stageLeft) continue;
      ctx.moveTo(x, 0);
      ctx.lineTo(x, height);
    }
    for (let y = (driftY % step); y < height; y += step) {
      ctx.moveTo(stageLeft, y);
      ctx.lineTo(width, y);
    }
    ctx.stroke();

    rafId = requestAnimationFrame(draw);
  };

  resize();
  window.addEventListener('resize', onResize, { passive: true });
  welcome.addEventListener('pointermove', onPointerMove, { passive: true });
  document.addEventListener('visibilitychange', onVisibilityChange);

  scheduleDraw();
  canvasState = {
    running: true,
    setVisible,
    stop: () => {
      stopped = true;
      visible = false;
      clearTimeout(resizeTimer);
      if (rafId) {
        cancelAnimationFrame(rafId);
        rafId = 0;
      }
      window.removeEventListener('resize', onResize);
      welcome.removeEventListener('pointermove', onPointerMove);
      document.removeEventListener('visibilitychange', onVisibilityChange);
    }
  };
}

/* ---------------- Masked Kinetic Typography ---------------- */
export function animateKineticText(el) {
  if (!el) return;
  const raw = String(el.dataset.rawTitle || el.textContent || '').trim();
  if (!raw) return;

  if (prefersReducedMotion() || !hasGsap()) return;

  if (isPerfLiteMode()) {
    window.gsap.fromTo(
      el,
      { opacity: 0.4, y: 8 },
      { opacity: 1, y: 0, duration: 0.28, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
    return;
  }

  const words = raw.split(/\s+/).filter(Boolean);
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
    { yPercent: 105, opacity: 0 },
    {
      yPercent: 0,
      opacity: 1,
      duration: 0.62,
      stagger: 0.045,
      ease: 'power4.out',
      clearProps: 'transform,opacity'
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

  welcomeMm.add(
    {
      isDesktop: '(min-width: 861px) and (hover: hover) and (pointer: fine)',
      isCompact: '(max-width: 860px), (hover: none), (pointer: coarse)',
      reduce: '(prefers-reduced-motion: reduce)'
    },
    (context) => {
      const { isDesktop, reduce } = context.conditions;
      if (reduce) return;

      const logoWrap = document.querySelector('.welcome-brand-logo-wrap');
      const thread = document.getElementById('welcomeNarrativeThread');
      const pulseCards = document.querySelectorAll('#welcomePulseAct .pulse-card');
      const specFills = document.querySelectorAll('#welcomePulseAct .pulse-spec-fill');

      const useRichDesktop = Boolean(isDesktop && !isLowEndDevice());

      if (useRichDesktop) {
        initWelcomeCanvas();

        if (logoWrap) {
          gsap.to(logoWrap, {
            scale: 0.94,
            y: -12,
            ease: 'none',
            scrollTrigger: {
              trigger: '#welcomeScreen',
              start: 'top top',
              end: 'bottom bottom',
              scrub: 0.5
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
                start: 'bottom 88%',
                end: 'bottom 45%',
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
              stagger: 0.08,
              ease: 'power3.out',
              clearProps: 'transform,opacity',
              scrollTrigger: {
                trigger: '#welcomePulseAct',
                start: 'top 86%',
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
              duration: 0.6,
              stagger: 0.07,
              ease: 'expo.out',
              scrollTrigger: {
                trigger: '#welcomePulseAct',
                start: 'top 82%',
                once: true
              }
            }
          );
        }
        return;
      }

      // Mobile / Touch / Low-End: Zero continuous scrub, crisp one-shot reveals
      canvasState?.stop?.();
      canvasState = null;

      if (thread) {
        gsap.fromTo(
          thread,
          { scaleY: 0 },
          {
            scaleY: 1,
            duration: 0.45,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: '#welcomeHeroAct',
              start: 'bottom 92%',
              once: true
            }
          }
        );
      }

      if (pulseCards.length) {
        gsap.fromTo(
          pulseCards,
          { opacity: 0, y: 14 },
          {
            opacity: 1,
            y: 0,
            duration: 0.36,
            stagger: 0.05,
            ease: 'power2.out',
            clearProps: 'transform,opacity',
            scrollTrigger: {
              trigger: '#welcomePulseAct',
              start: 'top 90%',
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
            duration: 0.42,
            stagger: 0.05,
            ease: 'power2.out',
            scrollTrigger: {
              trigger: '#welcomePulseAct',
              start: 'top 88%',
              once: true
            }
          }
        );
      }
    }
  );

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

  workspaceMm.add(
    {
      isDesktop: '(min-width: 861px)',
      isCompact: '(max-width: 860px)',
      reduce: '(prefers-reduced-motion: reduce)'
    },
    (context) => {
      const { isDesktop, reduce } = context.conditions;
      if (reduce) return;

      const compactTitle = document.getElementById('topbarCompactTitle');
      const headerEl = document.querySelector('.workspace-header');

      if (headerEl && compactTitle) {
        gsap.set(compactTitle, { opacity: 0, y: 8 });
        ScrollTrigger.create({
          trigger: headerEl,
          start: 'bottom 64px',
          onEnter: () => {
            gsap.to(compactTitle, { opacity: 1, y: 0, duration: 0.22, ease: 'power2.out', overwrite: 'auto' });
          },
          onLeaveBack: () => {
            gsap.to(compactTitle, { opacity: 0, y: 8, duration: 0.18, ease: 'power2.in', overwrite: 'auto' });
          }
        });
      }

      if (isDesktop) {
        const toolbar = document.querySelector('.toolbar');
        if (toolbar) {
          ScrollTrigger.create({
            trigger: toolbar,
            start: 'top 70px',
            onEnter: () => toolbar.classList.add('is-stuck'),
            onLeaveBack: () => toolbar.classList.remove('is-stuck')
          });
        }
      }
    }
  );

  ScrollTrigger.refresh();
}

/* ---------------- Welcome Entrance Choreography ---------------- */
export function playWelcomeEntrance() {
  syncPerfClass();
  syncThemeColorMeta('welcome');
  refreshIcons();
  resumeWelcomeEffects();
  attachMagneticButtons();
  attachMagneticCards();

  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const lite = isPerfLiteMode();

  const cards = document.querySelectorAll('#personasGrid .persona-card');
  const title = document.querySelector('.welcome-title');
  const logo = document.querySelector('.welcome-brand-logo-wrap');
  const ringSvg = document.querySelector('.brand-crest-ring-svg');
  const waveSvg = document.querySelector('.brand-wave-svg');

  if (ringSvg && !lite) {
    gsap.fromTo(
      ringSvg,
      { opacity: 0, scale: 0.92, rotation: -120 },
      { opacity: 0.72, scale: 1, rotation: -90, duration: 0.7, ease: 'power3.out', clearProps: 'transform' }
    );
  }

  if (waveSvg && !lite) {
    gsap.fromTo(
      waveSvg,
      { opacity: 0, x: -10 },
      { opacity: 1, x: 0, duration: 0.55, ease: 'power3.out', clearProps: 'transform,opacity' }
    );
  }

  if (logo) {
    gsap.killTweensOf(logo);
    gsap.fromTo(
      logo,
      { opacity: 0, scale: 0.93, y: 10 },
      {
        opacity: 1,
        scale: 1,
        y: 0,
        duration: lite ? 0.36 : 0.58,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  }

  if (title) {
    animateKineticText(title);
  }

  if (cards.length) {
    gsap.fromTo(
      cards,
      { opacity: 0, y: lite ? 12 : 20, scale: lite ? 0.98 : 0.95 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: lite ? 0.32 : 0.48,
        stagger: lite ? 0.03 : 0.045,
        ease: 'power3.out',
        clearProps: 'opacity,transform'
      }
    );
  }

  scheduleAfterFirstPaint(() => {
    setupWelcomeScrollytelling();
  });
}

/* ---------------- Desktop High-Perf Spring Magnetic Physics (Zero Layout Thrashing) ---------------- */
export function attachMagneticButtons(root = document) {
  if (isPerfLiteMode() || !hasGsap()) return;
  const gsap = window.gsap;
  const buttons = root.querySelectorAll('[data-magnetic="button"]');

  buttons.forEach((btn) => {
    if (btn.dataset.magneticBtnBound === '1') return;
    btn.dataset.magneticBtnBound = '1';

    const xTo = gsap.quickTo(btn, 'x', { duration: 0.45, ease: 'power3.out' });
    const yTo = gsap.quickTo(btn, 'y', { duration: 0.45, ease: 'power3.out' });

    let rect = null;
    let rafId = 0;
    let pendingX = 0;
    let pendingY = 0;

    btn.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType === 'touch' || isPerfLiteMode()) return;
        rect = btn.getBoundingClientRect();
      },
      { passive: true }
    );

    btn.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch' || isPerfLiteMode()) return;
        if (!rect) rect = btn.getBoundingClientRect();
        pendingX = e.clientX;
        pendingY = e.clientY;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!rect) return;
          const relX = (pendingX - (rect.left + rect.width / 2)) / Math.max(1, rect.width / 2);
          const relY = (pendingY - (rect.top + rect.height / 2)) / Math.max(1, rect.height / 2);
          xTo(relX * 5);
          yTo(relY * 4);
        });
      },
      { passive: true }
    );

    btn.addEventListener(
      'pointerleave',
      () => {
        rect = null;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        xTo(0);
        yTo(0);
      },
      { passive: true }
    );
  });
}

export function attachMagneticCards(root = document) {
  if (!root || isPerfLiteMode() || !hasGsap()) return;
  const gsap = window.gsap;
  const cards = root.querySelectorAll('[data-magnetic="card"], [data-magnetic="kpi"]');

  cards.forEach((card) => {
    if (card.dataset.magneticBound === '1') return;
    card.dataset.magneticBound = '1';

    const spotlight = card.querySelector('.card-spotlight');
    const rXTo = gsap.quickTo(card, 'rotationX', { duration: 0.36, ease: 'power3.out' });
    const rYTo = gsap.quickTo(card, 'rotationY', { duration: 0.36, ease: 'power3.out' });
    const yTo = gsap.quickTo(card, 'y', { duration: 0.36, ease: 'power3.out' });

    gsap.set(card, { transformPerspective: 900 });

    let rect = null;
    let rafId = 0;
    let pendingX = 0;
    let pendingY = 0;

    card.addEventListener(
      'pointerenter',
      (e) => {
        if (e.pointerType === 'touch' || isPerfLiteMode()) return;
        rect = card.getBoundingClientRect();
      },
      { passive: true }
    );

    card.addEventListener(
      'pointermove',
      (e) => {
        if (e.pointerType === 'touch' || isPerfLiteMode()) return;
        if (!rect) rect = card.getBoundingClientRect();
        pendingX = e.clientX;
        pendingY = e.clientY;
        if (rafId) return;
        rafId = requestAnimationFrame(() => {
          rafId = 0;
          if (!rect) return;
          const x = pendingX - rect.left;
          const y = pendingY - rect.top;
          if (spotlight) {
            spotlight.style.transform = `translate3d(${x}px, ${y}px, 0)`;
          }
          const tiltX = (y / Math.max(1, rect.height) - 0.5) * -3.8;
          const tiltY = (x / Math.max(1, rect.width) - 0.5) * 4.2;
          rXTo(tiltX);
          rYTo(tiltY);
          yTo(-2);
        });
      },
      { passive: true }
    );

    card.addEventListener(
      'pointerleave',
      () => {
        rect = null;
        if (rafId) {
          cancelAnimationFrame(rafId);
          rafId = 0;
        }
        rXTo(0);
        rYTo(0);
        yTo(0);
      },
      { passive: true }
    );
  });
}

/* ---------------- Shared-Element FLIP Morph Transition (GPU opacity + transform Only) ---------------- */
export function runSharedElementTransition(
  swapFn,
  { sourceEl = null, targetSelector = '', direction = 'forward' } = {}
) {
  if (direction === 'forward') {
    pauseWelcomeEffects();
  }

  const morphLayer = document.getElementById('sharedMorphLayer');

  if (prefersReducedMotion() || !hasGsap() || !morphLayer || morphInFlight) {
    scrollToTopInstant();
    if (typeof swapFn === 'function') swapFn();
    refreshIcons();
    return;
  }

  morphInFlight = true;
  const gsap = window.gsap;

  // Read source layout geometry BEFORE mutating morphLayer
  let sourceRect = null;
  if (!isLowEndDevice() && sourceEl && typeof sourceEl.getBoundingClientRect === 'function') {
    const r = sourceEl.getBoundingClientRect();
    if (r.width > 0 && r.height > 0) {
      sourceRect = r;
    }
  }

  morphLayer.innerHTML = '';

  if (isLowEndDevice()) {
    try {
      scrollToTopInstant();
      if (typeof swapFn === 'function') swapFn();
      refreshIcons();
      requestAnimationFrame(() => {
        const activeStage = document.querySelector('#appShell:not(.hidden), #welcomeScreen:not(.hidden)');
        if (activeStage) {
          gsap.fromTo(
            activeStage,
            { opacity: 0, y: direction === 'forward' ? 10 : -10 },
            {
              opacity: 1,
              y: 0,
              duration: 0.22,
              ease: 'power2.out',
              clearProps: 'transform,opacity',
              onComplete: () => {
                morphInFlight = false;
              }
            }
          );
        } else {
          morphInFlight = false;
        }
      });
    } catch {
      morphInFlight = false;
    }
    return;
  }

  let ghostAvatar = null;

  try {
    if (sourceRect && sourceEl) {
      const clone = sourceEl.cloneNode(true);
      clone.className = 'shared-morph-avatar';
      clone.style.cssText = '';
      if (sourceEl.style.background) clone.style.background = sourceEl.style.background;
      if (sourceEl.style.color) clone.style.color = sourceEl.style.color;
      clone.style.left = `${sourceRect.left}px`;
      clone.style.top = `${sourceRect.top}px`;
      clone.style.width = `${sourceRect.width}px`;
      clone.style.height = `${sourceRect.height}px`;
      ghostAvatar = clone;
    }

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
      { opacity: 0 },
      {
        opacity: 0.92,
        duration: 0.16,
        ease: 'power2.out'
      },
      0
    );

    tl.add(() => {
      scrollToTopInstant();
      if (typeof swapFn === 'function') swapFn();
      refreshIcons();

      // Defer target geometry read to next frame to prevent forced reflow after DOM swap
      requestAnimationFrame(() => {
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
            duration: 0.34,
            ease: 'expo.out',
            onComplete: () => {
              if (targetEl) gsap.set(targetEl, { opacity: 1, clearProps: 'opacity' });
              gsap.to(ghostAvatar, { opacity: 0, duration: 0.12 });
            }
          });
        } else if (ghostAvatar) {
          gsap.to(ghostAvatar, {
            y: direction === 'forward' ? -18 : 18,
            scale: 0.85,
            opacity: 0,
            duration: 0.22,
            ease: 'power2.out'
          });
        }

        if (activeStage) {
          gsap.fromTo(
            activeStage,
            { opacity: 0.45, y: direction === 'forward' ? 12 : -12 },
            { opacity: 1, y: 0, duration: 0.34, ease: 'expo.out', clearProps: 'transform,opacity' }
          );
        }
      });
    });

    tl.to(veil, { opacity: 0, duration: 0.2, ease: 'power2.out' }, '+=0.06');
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
  syncPerfClass();
  pauseWelcomeEffects();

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
  const lite = isPerfLiteMode();

  const kpis = document.querySelectorAll('.kpi-card');
  if (kpis.length) {
    gsap.fromTo(
      kpis,
      { opacity: 0, y: lite ? 10 : 16, scale: lite ? 0.98 : 0.95 },
      {
        opacity: 1,
        y: 0,
        scale: 1,
        duration: lite ? 0.28 : 0.44,
        stagger: lite ? 0.03 : 0.045,
        ease: 'power3.out',
        clearProps: 'transform,opacity'
      }
    );
  }
  setupWorkspaceScrollytelling();
}

/* ---------------- Lightweight Table & Card Entrance (Zero ScrollTrigger.batch Churn) ---------------- */
export function animateTableCascade() {
  tableTween?.kill?.();
  tableTween = null;

  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const isCompact = isMobileViewport();

  if (isPerfLiteMode()) {
    const container = document.getElementById(isCompact ? 'mobileCards' : 'tableBody');
    if (!container || !container.children.length) return;
    tableTween = gsap.fromTo(
      container,
      { opacity: 0.55, y: 6 },
      { opacity: 1, y: 0, duration: 0.2, ease: 'power2.out', clearProps: 'transform,opacity' }
    );
    return;
  }

  const selector = isCompact ? '#mobileCards .mobile-card' : '#tableBody tr[data-stagger-row]';
  const rows = document.querySelectorAll(selector);
  if (!rows.length) return;

  const subset = Array.from(rows).slice(0, 12);
  tableTween = gsap.fromTo(
    subset,
    { opacity: 0.35, y: 10 },
    {
      opacity: 1,
      y: 0,
      duration: 0.3,
      stagger: 0.018,
      ease: 'power3.out',
      clearProps: 'transform,opacity'
    }
  );
}

/* ---------------- Tabular KPI Counter Tween ---------------- */
export function animateKpiValue(el, target) {
  if (!el) return;
  const num = Number(target) || 0;
  el._kpiTween?.kill?.();
  el._kpiTween = null;

  if (prefersReducedMotion() || !hasGsap() || isPerfLiteMode()) {
    el.textContent = String(num);
    return;
  }

  const current = Number(String(el.textContent || '').replace(/\D+/g, '')) || 0;
  if (current === num) {
    el.textContent = String(num);
    return;
  }

  const counter = { val: current };
  el._kpiTween = window.gsap.to(counter, {
    val: num,
    duration: 0.42,
    ease: 'power3.out',
    onUpdate: () => {
      el.textContent = String(Math.round(counter.val));
    },
    onComplete: () => {
      el.textContent = String(num);
      el._kpiTween = null;
    }
  });
}

/* ---------------- Sliding Indicator (GPU translate3d + scaleX Only, Batched rAF) ---------------- */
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

  const prevRaf = pendingIndicatorRafs.get(container);
  if (prevRaf) cancelAnimationFrame(prevRaf);

  const rafId = requestAnimationFrame(() => {
    pendingIndicatorRafs.delete(container);
    const active = container.querySelector('.active, .is-active');
    const containerWidth = container.clientWidth;
    const activeWidth = active ? active.offsetWidth : 0;
    const activeLeft = active ? active.offsetLeft : 0;

    if (!active || activeWidth === 0 || containerWidth === 0) {
      indicator.style.opacity = '0';
      return;
    }

    const scaleX = Math.max(0.02, Math.min(1, activeWidth / containerWidth));
    indicator.style.opacity = '1';
    indicator.style.transform = `translate3d(${activeLeft}px, 0, 0) scaleX(${scaleX})`;
  });

  pendingIndicatorRafs.set(container, rafId);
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
      {
        xPercent: 0,
        yPercent: 0,
        y: 0,
        scale: 1,
        opacity: 1,
        duration: isLowEndDevice() ? 0.26 : 0.34,
        ease: 'expo.out',
        clearProps: 'transform,opacity'
      }
    );
    return;
  }

  gsap.fromTo(
    modalEl,
    { xPercent: -50, yPercent: -50, y: 12, scale: 0.96, opacity: 0 },
    {
      xPercent: -50,
      yPercent: -50,
      y: 0,
      scale: 1,
      opacity: 1,
      duration: 0.28,
      ease: 'power3.out',
      clearProps: 'opacity'
    }
  );
}

/* ---------------- Electric Ice-Sky Copy Spring Burst ---------------- */
export function spawnCopyBurst(anchorEl, label = 'Copiado') {
  if (!anchorEl || prefersReducedMotion()) return;
  const rect = anchorEl.getBoundingClientRect();
  const pill = document.createElement('div');
  pill.className = 'copy-burst-pill';
  pill.textContent = `${label} ✓`;
  pill.style.left = `${rect.left + rect.width / 2}px`;
  pill.style.top = `${rect.top}px`;
  document.body.appendChild(pill);
  setTimeout(() => pill.remove(), 680);
}

/* ---------------- Master Motion Init (Critical First, Non-Critical Post-Paint) ---------------- */
export function initMotionEngine() {
  syncPerfClass();
  initThemeToggle();
  refreshIcons();

  scheduleAfterFirstPaint(() => {
    initSmoothScroll();
    initWelcomeViewportObserver();
    initWelcomeCanvas();
    attachMagneticButtons(document);
    attachMagneticCards(document);
  });
}
