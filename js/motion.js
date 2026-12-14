/* =========================================================
   MOTION ENGINE — GSAP 3.12 + AMBIENT CANVAS + MAGNETIC 3D
   ========================================================= */

const THEME_STORAGE_KEY = 'expedientes_motion_theme_v1';

const prefersReducedMotion = () =>
  typeof window !== 'undefined' &&
  window.matchMedia &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const hasGsap = () => typeof window !== 'undefined' && typeof window.gsap !== 'undefined';

let canvasState = null;

/* ---------------- Theme (Dark Default + Light Studio) ---------------- */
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

  document.querySelectorAll('[data-theme-toggle-icon]').forEach((icon) => {
    icon.textContent = mode === 'dark' ? 'light_mode' : 'dark_mode';
  });
  document.querySelectorAll('[data-theme-toggle-label]').forEach((lbl) => {
    lbl.textContent = mode === 'dark' ? 'Modo Claro' : 'Motion Dark';
  });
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

/* ---------------- Welcome Ambient Canvas ---------------- */
export function initWelcomeCanvas() {
  const canvas = document.getElementById('welcomeMotionCanvas');
  if (!canvas || prefersReducedMotion()) return;
  if (canvasState?.running) return;

  const ctx = canvas.getContext('2d');
  if (!ctx) return;

  const nodes = Array.from({ length: 28 }, (_, i) => ({
    x: Math.random(),
    y: Math.random(),
    vx: (Math.random() - 0.5) * 0.00045,
    vy: (Math.random() - 0.5) * 0.00045,
    r: 1.5 + (i % 3) * 0.8
  }));

  let width = 0;
  let height = 0;
  let pointerX = 0.5;
  let pointerY = 0.5;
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

    ctx.clearRect(0, 0, width, height);
    const isLight = document.documentElement.getAttribute('data-theme') === 'light';
    const pxOffset = (pointerX - 0.5) * 18;
    const pyOffset = (pointerY - 0.5) * 18;

    nodes.forEach((n) => {
      n.x += n.vx;
      n.y += n.vy;
      if (n.x < 0 || n.x > 1) n.vx *= -1;
      if (n.y < 0 || n.y > 1) n.vy *= -1;
    });

    for (let i = 0; i < nodes.length; i++) {
      const a = nodes[i];
      const ax = a.x * width + pxOffset;
      const ay = a.y * height + pyOffset;

      for (let j = i + 1; j < nodes.length; j++) {
        const b = nodes[j];
        const bx = b.x * width + pxOffset;
        const by = b.y * height + pyOffset;
        const dist = Math.hypot(ax - bx, ay - by);
        if (dist < 175) {
          const alpha = (1 - dist / 175) * (isLight ? 0.16 : 0.24);
          ctx.strokeStyle = isLight
            ? `rgba(37, 99, 235, ${alpha})`
            : `rgba(56, 189, 248, ${alpha})`;
          ctx.lineWidth = 1;
          ctx.beginPath();
          ctx.moveTo(ax, ay);
          ctx.lineTo(bx, by);
          ctx.stroke();
        }
      }

      ctx.fillStyle = isLight ? 'rgba(37, 99, 235, 0.45)' : 'rgba(34, 211, 238, 0.55)';
      ctx.beginPath();
      ctx.arc(ax, ay, a.r, 0, Math.PI * 2);
      ctx.fill();
    }

    rafId = requestAnimationFrame(draw);
  };

  rafId = requestAnimationFrame(draw);
  canvasState = { running: true, stop: () => cancelAnimationFrame(rafId) };
}

/* ---------------- Welcome Entrance Stagger ---------------- */
export function playWelcomeEntrance() {
  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const cards = document.querySelectorAll('#personasGrid .persona-card');
  const title = document.querySelector('.welcome-title');
  const logo = document.querySelector('.welcome-brand-logo-wrap');

  if (logo) {
    gsap.fromTo(logo, { opacity: 0, scale: 0.92 }, { opacity: 1, scale: 1, duration: 0.7, ease: 'power3.out' });
  }
  if (title) {
    gsap.fromTo(title, { opacity: 0, y: 18 }, { opacity: 1, y: 0, duration: 0.6, ease: 'power3.out' });
  }
  if (cards.length) {
    gsap.fromTo(
      cards,
      { opacity: 0, y: 20, scale: 0.95 },
      { opacity: 1, y: 0, scale: 1, duration: 0.52, stagger: 0.055, ease: 'back.out(1.25)', clearProps: 'transform' }
    );
  }
}

/* ---------------- Magnetic 3D Tilt & Cursor Spotlight ---------------- */
export function attachMagneticCards(root = document) {
  const cards = root.querySelectorAll('[data-magnetic]');
  const reduce = prefersReducedMotion();

  cards.forEach((card) => {
    if (card.dataset.magneticBound === '1') return;
    card.dataset.magneticBound = '1';

    card.addEventListener('pointermove', (e) => {
      const rect = card.getBoundingClientRect();
      const x = e.clientX - rect.left;
      const y = e.clientY - rect.top;
      card.style.setProperty('--mouse-x', `${x}px`);
      card.style.setProperty('--mouse-y', `${y}px`);

      if (reduce) return;
      const tiltX = ((y / rect.height) - 0.5) * -5;
      const tiltY = ((x / rect.width) - 0.5) * 6;
      card.style.transform = `perspective(800px) rotateX(${tiltX.toFixed(2)}deg) rotateY(${tiltY.toFixed(2)}deg) translateY(-2px)`;
    });

    card.addEventListener('pointerleave', () => {
      card.style.transform = '';
    });
  });
}

/* ---------------- Diagonal Kinetic Curtain Transition ---------------- */
export function runViewTransition(swapFn, label = 'Cargando panel') {
  const curtain = document.getElementById('kineticCurtain');
  const labelEl = document.getElementById('kineticCurtainLabel');
  if (labelEl && label) labelEl.textContent = label;

  if (!curtain || prefersReducedMotion() || !hasGsap()) {
    if (typeof swapFn === 'function') swapFn();
    return;
  }

  const gsap = window.gsap;
  const tl = gsap.timeline();
  tl.set(curtain, { opacity: 1, x: '-108%' })
    .to(curtain, { x: '0%', duration: 0.24, ease: 'power3.inOut' })
    .add(() => {
      if (typeof swapFn === 'function') swapFn();
    })
    .to(curtain, { x: '108%', duration: 0.3, ease: 'power3.inOut' })
    .set(curtain, { opacity: 0, x: '-115%' });
}

export function playWorkspaceEntrance() {
  if (prefersReducedMotion() || !hasGsap()) return;
  const gsap = window.gsap;
  const kpis = document.querySelectorAll('.kpi-card');
  if (kpis.length) {
    gsap.fromTo(
      kpis,
      { opacity: 0, y: 14 },
      { opacity: 1, y: 0, duration: 0.44, stagger: 0.05, ease: 'power3.out', clearProps: 'transform' }
    );
  }
}

/* ---------------- Staggered Table & Mobile Cascade ---------------- */
export function animateTableCascade() {
  if (prefersReducedMotion() || !hasGsap()) return;
  const rows = document.querySelectorAll('[data-stagger-row]');
  if (!rows.length) return;
  const subset = Array.from(rows).slice(0, 22);
  window.gsap.fromTo(
    subset,
    { opacity: 0, y: 10 },
    { opacity: 1, y: 0, duration: 0.34, stagger: 0.022, ease: 'power2.out', clearProps: 'transform' }
  );
}

/* ---------------- Odometer KPI Counter Tween ---------------- */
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
    duration: 0.45,
    ease: 'power2.out',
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

  const active = container.querySelector('.is-active');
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
  if (!modalEl || prefersReducedMotion() || !hasGsap()) return;
  window.gsap.fromTo(
    modalEl,
    { opacity: 0, scale: 0.94 },
    { opacity: 1, scale: 1, duration: 0.28, ease: 'back.out(1.25)', clearProps: 'opacity' }
  );
}

/* ---------------- Electric Cyan Copy Particle Burst ---------------- */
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

export function initMotionEngine() {
  initThemeToggle();
  initWelcomeCanvas();
  attachMagneticCards(document);
}
