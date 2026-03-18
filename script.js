/**
 * Portfolio Book — Realistic Single Cover → Two-Page Spread
 *
 * ──────────── State Machine ────────────
 *
 *  state 0  CLOSED
 *    → book-scene is single-page width (--pw)
 *    → leaf0 (cover) is full-width, unflipped
 *    → all other leaves are behind it at right:50%
 *    → left side NOT visible
 *
 *  state 1  OPENED — Inside Cover + TOC
 *    → book-scene expands to 2*--pw
 *    → leaf0 is flipped (back cover face now on left)
 *    → leaf1 (TOC) sits unflipped on right
 *
 *  state 2  → leaf1 flipped: About Me (left) | Skills (right)
 *  state 3  → leaf2 flipped: Projects (left) | Coding Practice (right)
 *  state 4  → leaf3 flipped: Leadership (left) | Strengths (right)
 *  state 5  → leaf4 flipped: Interests (left) | Future Goals (right)
 *  state 6  → leaf5 flipped: Contact (left) | [right static]
 *  state 7  BACK COVER CLOSED
 *    → leaf6 flipped: back cover face shows on right
 *    → book-scene shrinks back to single-page width
 *    → back cover (leaf6 back) takes full visible area
 *
 * ───────────────────────────────────────
 */

(function () {
  'use strict';

  // ── DOM refs ──────────────────────────────────────────────
  const bookScene = document.getElementById('bookScene');
  const book = document.getElementById('book');
  const controls = document.getElementById('controls');
  const prevBtn = document.getElementById('prevBtn');
  const nextBtn = document.getElementById('nextBtn');
  const pageInfo = document.getElementById('pageInfo');
  const hint = document.getElementById('hint');
  const flowersBg = document.getElementById('flowersBg');

  // Leaves 0–6
  const totalLeaves = 7;
  const leaves = [];
  for (let i = 0; i < totalLeaves; i++) {
    leaves[i] = document.getElementById('leaf' + i);
  }

  // Total navigable states: 0 (closed) … totalLeaves (back-cover closed)
  const TOTAL_STATES = totalLeaves + 1; // 8

  // ── State ─────────────────────────────────────────────────
  let state = 0;      // current state (0 = cover, 7 = back cover)
  let isAnimating = false;

  // ── Spread labels ─────────────────────────────────────────
  const stateLabels = [
    'Cover',
    'Inside Cover  ·  Table of Contents',
    'About Me  ·  Skills',
    'Projects  ·  Coding Practice',
    'Leadership  ·  Strengths',
    'Interests  ·  Future Goals',
    'Contact',
    'Back Cover',
  ];

  // ── Z-index: correct stacking order ───────────────────────
  function updateZ() {
    for (let i = 0; i < totalLeaves; i++) {
      if (i < state) {
        // Already flipped: Higher index should be on top of left stack
        leaves[i].style.zIndex = i + 1;
      } else {
        // Unflipped: Lower index should be on top of right stack
        leaves[i].style.zIndex = totalLeaves - i;
      }
    }
  }

  // ── Scene width: closed (state 0 or 7) vs open (1–6) ─────
  function updateSceneSize() {
    const isClosed = (state === 0 || state === TOTAL_STATES - 1);
    const isBackCov = (state === TOTAL_STATES - 1);
    bookScene.classList.toggle('open', !isClosed);
    bookScene.classList.toggle('back-cover-closed', isBackCov);
  }

  // ── UI update ─────────────────────────────────────────────
  function updateUI() {
    pageInfo.textContent = stateLabels[state] || '';
    prevBtn.disabled = (state <= 0);
    nextBtn.disabled = (state >= TOTAL_STATES - 1);
    controls.classList.add('visible');

    // Hint logic
    if (state === 0) {
      hint.textContent = 'Click the cover to open the book';
      hint.classList.remove('hidden');
    } else if (state === 1) {
      hint.textContent = 'Use arrows, scroll, or swipe to flip pages';
      hint.classList.remove('hidden');
      setTimeout(() => hint.classList.add('hidden'), 4500);
    } else {
      hint.classList.add('hidden');
    }
  }

  // ── Page-turn sound (Web Audio API) ───────────────────────
  let audioCtx = null;

  function playFlip() {
    try {
      if (!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
      const sr = audioCtx.sampleRate;
      const dur = 0.2;
      const buf = audioCtx.createBuffer(1, ~~(sr * dur), sr);
      const d = buf.getChannelData(0);
      for (let i = 0; i < d.length; i++) {
        const t = i / sr;
        const env = Math.exp(-t * 20) * (1 - Math.exp(-t * 280));
        d[i] = (Math.random() * 2 - 1) * env * 0.055;
      }
      const src = audioCtx.createBufferSource();
      src.buffer = buf;
      const lp = audioCtx.createBiquadFilter();
      lp.type = 'lowpass';
      lp.frequency.value = 1600;
      src.connect(lp).connect(audioCtx.destination);
      src.start();
    } catch (_) { /* audio unavailable — silent */ }
  }

  // ── Core: flip to a specific state ───────────────────────
  function flipToState(target, instant) {
    if (isAnimating && !instant) return;
    if (target === state) return;

    target = Math.max(0, Math.min(TOTAL_STATES - 1, target));
    isAnimating = true;

    const dir = target > state ? 1 : -1;
    const steps = Math.abs(target - state);
    let delay = 0;

    let flipDurMs = 800; // default 0.8s fallback
    try {
      const cssVal = getComputedStyle(document.documentElement).getPropertyValue('--flip-dur');
      if (cssVal) flipDurMs = parseFloat(cssVal) * 1000;
    } catch (e) {}
    const halfDur = flipDurMs / 2;

    for (let s = 0; s < steps; s++) {
      setTimeout(() => {
        if (dir > 0) {
          // Flipping forward: flip leaf[state]
          const leaf = leaves[state];
          leaf.classList.add('flipping');
          // Start: earlier pages track top on the right side
          leaf.style.zIndex = 2000 - s;
          leaf.classList.add('flipped');
          playFlip();
          
          // Switch z-index exactly halfway when edge-on so they stack properly on left
          setTimeout(() => {
            if (leaf.classList.contains('flipping')) leaf.style.zIndex = 2000 + s; 
          }, halfDur);
          
          state++;
        } else {
          // Flipping backward: un-flip leaf[state-1]
          state--;
          const leaf = leaves[state];
          leaf.classList.add('flipping');
          // Start: later pages track top on the left side
          leaf.style.zIndex = 2000 - s;
          leaf.classList.remove('flipped');
          playFlip();
          
          // Switch z-index exactly halfway when edge-on so they stack properly on right
          setTimeout(() => {
            if (leaf.classList.contains('flipping')) leaf.style.zIndex = 2000 + s;
          }, halfDur);
        }
        // Update scene width at the cover transitions
        updateSceneSize();
        updateUI();
      }, delay);
      // Clean, rapid cascade
      delay += (steps === 1 ? 0 : 120); 
    }

    // Clean up after all animations
    setTimeout(() => {
      leaves.forEach(l => l.classList.remove('flipping'));
      updateZ();
      isAnimating = false;
    }, delay + flipDurMs + 50);
  }

  function flipForward() { flipToState(state + 1); }
  function flipBackward() { flipToState(state - 1); }

  // ── Event listeners ───────────────────────────────────────

  // Click on the unflipped right-side page → flip forward
  document.addEventListener('click', (e) => {
    // Don't flip if clicking a link, button, or TOC item
    if (e.target.closest('a') || e.target.closest('button') || e.target.closest('.toc-item')) return;

    // Only flip if click was inside the book-scene
    if (!bookScene.contains(e.target)) return;

    // If the cover is closed, any click on it opens the book
    if (state === 0) { flipForward(); return; }

    // If showing back cover (last state), flip backward on any book click
    if (state === TOTAL_STATES - 1) { flipBackward(); return; }

    // Otherwise flip forward if clicking right half, backward if left half
    const rect = bookScene.getBoundingClientRect();
    const midX = rect.left + rect.width / 2;
    if (e.clientX >= midX) {
      flipForward();
    }
  });

  // TOC navigation
  document.querySelectorAll('.toc-item').forEach(item => {
    item.addEventListener('click', (e) => {
      e.stopPropagation();
      const t = parseInt(item.getAttribute('data-goto'));
      if (!isNaN(t)) flipToState(t);
    });
  });

  // Arrow buttons
  prevBtn.addEventListener('click', (e) => { e.stopPropagation(); flipBackward(); });
  nextBtn.addEventListener('click', (e) => { e.stopPropagation(); flipForward(); });

  // Keyboard
  document.addEventListener('keydown', (e) => {
    if (e.key === 'ArrowRight' || e.key === 'ArrowDown') { e.preventDefault(); flipForward(); }
    if (e.key === 'ArrowLeft' || e.key === 'ArrowUp') { e.preventDefault(); flipBackward(); }
  });

  // Scroll wheel
  let scrollLock = false;
  document.addEventListener('wheel', (e) => {
    e.preventDefault();
    if (scrollLock) return;
    if (Math.abs(e.deltaY) > 12) {
      scrollLock = true;
      if (e.deltaY > 0) flipForward(); else flipBackward();
      setTimeout(() => { scrollLock = false; }, 1000);
    }
  }, { passive: false });

  // Touch swipe
  let tx = 0, ty = 0, tt = 0;
  document.addEventListener('touchstart', (e) => {
    tx = e.touches[0].clientX;
    ty = e.touches[0].clientY;
    tt = Date.now();
  }, { passive: true });

  document.addEventListener('touchend', (e) => {
    const dx = e.changedTouches[0].clientX - tx;
    const dy = e.changedTouches[0].clientY - ty;
    const dt = Date.now() - tt;
    if (Math.abs(dx) > 50 && Math.abs(dx) > Math.abs(dy) && dt < 500) {
      if (dx < 0) flipForward(); else flipBackward();
    }
  }, { passive: true });

  // ── Falling spring petals ─────────────────────────────────
  function initPetals() {
    if (!flowersBg) return;
    
    const petalCount = 45; // Number of petals on screen
    const colors = ['var(--pink)', 'var(--lavender)', 'var(--blue)', 'var(--pink-lt)', 'var(--lavender-lt)']; 
    const shapes = ['✿', '❀', '✾', '🌸', '💮'];
    
    for (let i = 0; i < petalCount; i++) {
      createPetal(colors, shapes);
    }
  }

  function createPetal(colors, shapes) {
    const petal = document.createElement('div');
    petal.classList.add('petal');
    
    // Random properties
    const color = colors[Math.floor(Math.random() * colors.length)];
    const shape = shapes[Math.floor(Math.random() * shapes.length)];
    
    petal.textContent = shape;
    petal.style.color = color;
    
    // Random positioning, size, and animation
    const size = Math.random() * 1.6 + 0.6; // 0.6rem to 2.2rem
    petal.style.fontSize = `${size}rem`;
    petal.style.left = `${Math.random() * 100}vw`; // random horizontal start
    
    // Animation duration and delay
    const duration = Math.random() * 12 + 8; // 8s to 20s
    // negative delay starts them at different points in their animation
    const delay = Math.random() * -20; 
    petal.style.animationDuration = `${duration}s`;
    petal.style.animationDelay = `${delay}s`; 
    
    // Random drift and rotation
    const driftX = (Math.random() - 0.5) * 300; // -150px to 150px drift
    const rot = (Math.random() * 2 - 1) * 720; // -720deg to 720deg rotation
    petal.style.setProperty('--drift-x', `${driftX}px`);
    petal.style.setProperty('--rot', `${rot}deg`);
    
    flowersBg.appendChild(petal);
  }

  // ── Initialise ────────────────────────────────────────────
  updateZ();
  updateSceneSize();   // ensures scene is narrow (no .open) at start
  updateUI();
  initPetals();

})();
