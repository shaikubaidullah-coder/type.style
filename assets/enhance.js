/**
 * type.style — 3D Botanical Typography Studio & Mobile Enhancements
 * Preserves the core Three.js r186 engine and DESIGN.md minimalist UI.
 */

(function initEnhancements() {
  const stage = window.stage;
  if (!stage || !stage.camera || !stage.renderer) {
    requestAnimationFrame(initEnhancements);
    return;
  }

  const canvas = document.getElementById('stage');
  const typeInput = document.getElementById('type-input');
  const hintEl = document.getElementById('hint');
  const toastEl = document.getElementById('toast');
  const dockEl = document.querySelector('.dock');
  const downloadBtn = document.getElementById('download-btn');
  const downloadMenu = document.getElementById('download-menu');
  const downloadWrap = document.querySelector('.download.popover');
  const fontBtn = document.getElementById('font-btn');
  const fontMenu = document.getElementById('font-menu');
  const sizeBtn = document.getElementById('size-btn');
  const sizeMenu = document.getElementById('size-menu');
  const presetsNav = document.getElementById('presets');

  if (!canvas || !typeInput || !dockEl) return;

  const isTouch = window.matchMedia('(pointer: coarse)').matches;
  if (hintEl && isTouch) {
    hintEl.textContent = 'Tap to type...';
  }

  let toastTimer = 0;
  function showToast(msg) {
    if (!toastEl) return;
    toastEl.textContent = msg;
    toastEl.setAttribute('data-show', '');
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => toastEl.removeAttribute('data-show'), 2200);
  }

  // ---------------------------------------------------------------------------
  // 1. Interactive 3D Camera Orbit, Pinch-to-Zoom, Scroll Zoom & Parallax
  // ---------------------------------------------------------------------------
  const TARGET_Y = -0.05;
  const DEFAULT_THETA = 0;
  const DEFAULT_PHI = 0.128;
  let targetTheta = DEFAULT_THETA;
  let targetPhi = DEFAULT_PHI;
  let currentTheta = DEFAULT_THETA;
  let currentPhi = DEFAULT_PHI;
  let targetZoom = 1;
  let currentZoom = 1;
  let parallaxX = 0;
  let parallaxY = 0;

  const activePointers = new Map();
  let isDragging = false;
  let didDrag = false;
  let dragStartX = 0;
  let dragStartY = 0;
  let startTheta = 0;
  let startPhi = 0;
  let pinchStartDist = 0;
  let pinchStartZoom = 1;

  function baseRadius() {
    return window.innerWidth < window.innerHeight ? 8.5 : 7;
  }

  function clamp(v, min, max) {
    return Math.min(max, Math.max(min, v));
  }

  function getPinchDistance() {
    const pts = [...activePointers.values()];
    if (pts.length < 2) return 0;
    return Math.hypot(pts[0].x - pts[1].x, pts[0].y - pts[1].y);
  }

  const hintBar = document.createElement('div');
  hintBar.className = 'canvas-hint';
  hintBar.textContent = isTouch
    ? 'Drag to orbit · Pinch to zoom · Double-tap to reset'
    : 'Drag to orbit · Scroll to zoom · Double-click to reset';
  document.body.appendChild(hintBar);

  function updateHintVisibility() {
    const hasText = typeInput.value.trim().length > 0;
    hintBar.setAttribute('data-visible', hasText ? 'true' : 'false');
  }
  typeInput.addEventListener('input', updateHintVisibility);
  document.getElementById('clear-btn')?.addEventListener('click', () => {
    rawText = '';
    setTimeout(updateHintVisibility, 0);
  });

  canvas.addEventListener('pointerdown', (e) => {
    if (e.pointerType === 'mouse' && e.button !== 0) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 1) {
      isDragging = true;
      didDrag = false;
      dragStartX = e.clientX;
      dragStartY = e.clientY;
      startTheta = targetTheta;
      startPhi = targetPhi;
    } else if (activePointers.size === 2) {
      isDragging = false;
      didDrag = true;
      pinchStartDist = getPinchDistance();
      pinchStartZoom = targetZoom;
    }
  });

  window.addEventListener('pointermove', (e) => {
    if (e.pointerType === 'mouse') {
      const nx = (e.clientX / Math.max(1, window.innerWidth)) * 2 - 1;
      const ny = (e.clientY / Math.max(1, window.innerHeight)) * 2 - 1;
      parallaxX = nx * 0.045;
      parallaxY = -ny * 0.03;
    }

    if (!activePointers.has(e.pointerId)) return;
    activePointers.set(e.pointerId, { x: e.clientX, y: e.clientY });

    if (activePointers.size === 2 && pinchStartDist > 0) {
      const dist = getPinchDistance();
      const ratio = pinchStartDist / Math.max(10, dist);
      targetZoom = clamp(pinchStartZoom * ratio, 0.65, 1.45);
      return;
    }

    if (!isDragging || activePointers.size !== 1) return;
    const dx = e.clientX - dragStartX;
    const dy = e.clientY - dragStartY;
    if (!didDrag && Math.hypot(dx, dy) > 4) {
      didDrag = true;
      canvas.style.cursor = 'grabbing';
    }
    if (didDrag) {
      targetTheta = clamp(startTheta - dx * 0.0055, -0.85, 0.85);
      targetPhi = clamp(startPhi + dy * 0.0045, -0.45, 0.65);
    }
  });

  function releasePointer(e) {
    activePointers.delete(e.pointerId);
    if (activePointers.size < 2) pinchStartDist = 0;
    if (activePointers.size === 0) {
      isDragging = false;
      canvas.style.cursor = '';
    }
  }
  window.addEventListener('pointerup', releasePointer);
  window.addEventListener('pointercancel', releasePointer);

  canvas.addEventListener('wheel', (e) => {
    e.preventDefault();
    targetZoom = clamp(targetZoom + e.deltaY * 0.0008, 0.65, 1.45);
  }, { passive: false });

  canvas.addEventListener('dblclick', () => {
    targetTheta = DEFAULT_THETA;
    targetPhi = DEFAULT_PHI;
    targetZoom = 1;
    showToast('Camera reset');
  });

  canvas.addEventListener('click', () => {
    if (didDrag) return;
    const petals = stage.kit?.petals;
    const activeGlyphs = stage.glyphs?.filter((g) => g.emitPoints) || [];
    if (!petals || !activeGlyphs.length || typeof stage.emitFrom !== 'function') return;

    const scale = stage.root.scale.x || 1;
    const size = petals.size * scale;
    const count = Math.min(10, activeGlyphs.length * 2);
    for (let i = 0; i < count; i++) {
      const g = activeGlyphs[Math.floor(Math.random() * activeGlyphs.length)];
      const vel = stage.uniforms.uPointer.value.clone().sub(g.group.position).normalize();
      vel.x = (Math.random() - 0.5) * 0.45 + vel.x * 0.1;
      vel.y = 0.18 + Math.random() * 0.22;
      vel.z = 0.25 + Math.random() * 0.2;
      vel.multiplyScalar(scale);
      stage.emitFrom(g, stage.time, size, petals.colors, vel);
    }
    stage.petals?.flush?.();
  });

  function animateCamera() {
    const k = 0.12;
    const desiredTheta = targetTheta + (isDragging ? 0 : parallaxX);
    const desiredPhi = targetPhi + (isDragging ? 0 : parallaxY);

    currentTheta += (desiredTheta - currentTheta) * k;
    currentPhi += (desiredPhi - currentPhi) * k;
    currentZoom += (targetZoom - currentZoom) * k;

    const r = baseRadius() * currentZoom;
    const cosPhi = Math.cos(currentPhi);
    stage.camera.position.set(
      r * Math.sin(currentTheta) * cosPhi,
      TARGET_Y + r * Math.sin(currentPhi),
      r * Math.cos(currentTheta) * cosPhi
    );
    stage.camera.lookAt(0, TARGET_Y, 0);
    requestAnimationFrame(animateCamera);
  }
  requestAnimationFrame(animateCamera);

  // ---------------------------------------------------------------------------
  // 2. Typography Formats: Case, Tracking, Alignment & Specimens
  // ---------------------------------------------------------------------------
  let rawText = typeInput.value || '';
  let caseMode = 'raw'; // 'raw' | 'upper' | 'lower' | 'title'
  let alignMode = 'center'; // 'left' | 'center' | 'right'
  let trackingPct = 0; // -10 to +40

  function formatString(str, mode) {
    switch (mode) {
      case 'upper':
        return str.toUpperCase();
      case 'lower':
        return str.toLowerCase();
      case 'title':
        return str.toLowerCase().replace(/(^|[\s\n])\S/g, (m) => m.toUpperCase());
      default:
        return str;
    }
  }

  let internalInputUpdate = false;
  typeInput.addEventListener('input', () => {
    if (internalInputUpdate) return;
    rawText = typeInput.value;
    if (caseMode !== 'raw') {
      const transformed = formatString(rawText, caseMode);
      if (transformed !== typeInput.value) {
        const pos = typeInput.selectionStart;
        internalInputUpdate = true;
        typeInput.value = transformed;
        typeInput.setSelectionRange(pos, pos);
        typeInput.dispatchEvent(new Event('input'));
        internalInputUpdate = false;
      }
    }
  });

  // Wrap stage.layout to apply Tracking & Alignment in 3D space
  const origLayout = stage.layout.bind(stage);
  stage.layout = function enhancedLayout(chars, added, snap) {
    origLayout(chars, added, snap);
    const glyphs = stage.glyphs;
    if (!glyphs || !glyphs.length) return;

    // Group glyphs by line (y coordinate)
    const lines = new Map();
    for (const g of glyphs) {
      const key = Math.round(g.target.y * 100);
      if (!lines.has(key)) lines.set(key, []);
      lines.get(key).push(g);
    }

    const trackScale = 1 + trackingPct / 100;
    let maxSpan = 0;
    const lineMetrics = [];

    for (const lineGlyphs of lines.values()) {
      if (trackingPct !== 0) {
        for (const g of lineGlyphs) {
          g.target.x *= trackScale;
        }
      }
      let minX = Infinity;
      let maxX = -Infinity;
      for (const g of lineGlyphs) {
        const adv = g.glyph?.advance ?? 0.5;
        minX = Math.min(minX, g.target.x);
        maxX = Math.max(maxX, g.target.x + adv);
      }
      const span = Math.max(0, maxX - minX);
      maxSpan = Math.max(maxSpan, span);
      lineMetrics.push({ lineGlyphs, minX, maxX, span });
    }

    if (alignMode !== 'center' && lineMetrics.length > 1) {
      for (const { lineGlyphs, span } of lineMetrics) {
        const shift = alignMode === 'left' ? -(maxSpan - span) / 2 : (maxSpan - span) / 2;
        for (const g of lineGlyphs) {
          g.target.x += shift;
        }
      }
    }

    if (added && added.length) {
      for (const g of added) {
        g.group.position.copy(g.target);
      }
    }
  };

  function relayoutCurrent() {
    if (!stage.glyphs || !stage.glyphs.length) return;
    stage.layout(stage.glyphs.map((g) => g.glyph.char), [], true);
  }

  if (sizeMenu) {
    // Case format section
    const caseSection = document.createElement('div');
    caseSection.className = 'format-section';
    caseSection.innerHTML = `<div class="size-head"><span>Case</span></div>`;
    const casePills = document.createElement('div');
    casePills.className = 'format-pills';
    const cases = [
      { id: 'raw', label: 'Raw' },
      { id: 'upper', label: 'AA' },
      { id: 'lower', label: 'aa' },
      { id: 'title', label: 'Aa' },
    ];
    const caseButtons = cases.map((c) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'format-pill';
      btn.textContent = c.label;
      btn.setAttribute('aria-pressed', String(c.id === caseMode));
      btn.addEventListener('click', () => {
        caseMode = c.id;
        caseButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(cases[i].id === caseMode)));
        const nextVal = formatString(rawText, caseMode);
        internalInputUpdate = true;
        typeInput.value = nextVal;
        typeInput.dispatchEvent(new Event('input'));
        internalInputUpdate = false;
      });
      casePills.appendChild(btn);
      return btn;
    });
    caseSection.appendChild(casePills);

    // Alignment section
    const alignSection = document.createElement('div');
    alignSection.className = 'format-section';
    alignSection.innerHTML = `<div class="size-head"><span>Align</span></div>`;
    const alignPills = document.createElement('div');
    alignPills.className = 'format-pills cols-3';
    const aligns = [
      { id: 'left', label: 'Left' },
      { id: 'center', label: 'Center' },
      { id: 'right', label: 'Right' },
    ];
    const alignButtons = aligns.map((a) => {
      const btn = document.createElement('button');
      btn.type = 'button';
      btn.className = 'format-pill';
      btn.textContent = a.label;
      btn.setAttribute('aria-pressed', String(a.id === alignMode));
      btn.addEventListener('click', () => {
        alignMode = a.id;
        alignButtons.forEach((b, i) => b.setAttribute('aria-pressed', String(aligns[i].id === alignMode)));
        relayoutCurrent();
      });
      alignPills.appendChild(btn);
      return btn;
    });
    alignSection.appendChild(alignPills);

    // Tracking slider section
    const trackSection = document.createElement('div');
    trackSection.className = 'format-section';
    const trackHead = document.createElement('div');
    trackHead.className = 'size-head';
    trackHead.innerHTML = `<span>Tracking</span><output id="track-val">0%</output>`;
    const trackRow = document.createElement('div');
    trackRow.className = 'size-row';
    const trackRange = document.createElement('input');
    trackRange.type = 'range';
    trackRange.min = '-10';
    trackRange.max = '40';
    trackRange.step = '5';
    trackRange.value = '0';
    trackRange.setAttribute('aria-label', 'Letter tracking');
    const trackOut = trackHead.querySelector('output');
    trackRange.addEventListener('input', () => {
      trackingPct = Number(trackRange.value);
      trackOut.textContent = `${trackingPct > 0 ? '+' : ''}${trackingPct}%`;
      relayoutCurrent();
    });
    trackRow.appendChild(trackRange);
    trackSection.append(trackHead, trackRow);

    // Quick specimens section
    const specSection = document.createElement('div');
    specSection.className = 'format-section';
    specSection.innerHTML = `<div class="size-head"><span>Specimens</span></div>`;
    const specRow = document.createElement('div');
    specRow.className = 'specimen-row';
    for (const sample of ['type.style', 'bloom', 'wild\nflora', 'botanica']) {
      const chip = document.createElement('button');
      chip.type = 'button';
      chip.className = 'specimen-chip';
      chip.textContent = sample.replace('\n', ' / ');
      chip.addEventListener('click', () => {
        rawText = sample;
        const formatted = formatString(rawText, caseMode);
        internalInputUpdate = true;
        typeInput.value = formatted;
        typeInput.dispatchEvent(new Event('input'));
        internalInputUpdate = false;
        updateHintVisibility();
      });
      specRow.appendChild(chip);
    }
    specSection.appendChild(specRow);

    sizeMenu.append(caseSection, alignSection, trackSection, specSection);
  }

  // ---------------------------------------------------------------------------
  // 3. Dark Canvas Mode Toggle
  // ---------------------------------------------------------------------------
  const DARK_KEY = 'type-style:dark';
  const DARK_BG = '#111311';
  const LIGHT_BG = '#ffffff';
  let isDark = false;
  try {
    isDark = localStorage.getItem(DARK_KEY) === '1';
  } catch {}

  const themeBtn = document.createElement('button');
  themeBtn.id = 'theme-btn';
  themeBtn.className = 'round';
  themeBtn.type = 'button';
  themeBtn.setAttribute('aria-label', 'Toggle dark canvas');
  themeBtn.setAttribute('title', 'Dark canvas');
  themeBtn.setAttribute('aria-pressed', String(isDark));
  themeBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="M12 3a6 6 0 0 0 9 9 9 9 0 1 1-9-9Z"/></svg>`;

  function applyTheme(dark, immediate = false) {
    isDark = dark;
    const bgHex = dark ? DARK_BG : LIGHT_BG;
    document.body.style.setProperty('--bg', bgHex);
    document.body.toggleAttribute('data-dark', dark);
    themeBtn.setAttribute('aria-pressed', String(dark));
    if (stage.palette) stage.palette.bg = bgHex;
    if (stage.preset) stage.preset.bg = bgHex;
    if (immediate && stage.bg) stage.bg.set(bgHex);
    try {
      localStorage.setItem(DARK_KEY, dark ? '1' : '0');
    } catch {}
  }

  themeBtn.addEventListener('click', () => {
    applyTheme(!isDark);
    typeInput.focus({ preventScroll: true });
  });

  presetsNav?.addEventListener('click', () => {
    setTimeout(() => {
      applyTheme(isDark);
      syncTuneToPreset();
    }, 0);
  });

  // ---------------------------------------------------------------------------
  // 4. Botanical Studio Tune Popover
  // ---------------------------------------------------------------------------
  const tunePopover = document.createElement('div');
  tunePopover.className = 'popover';

  const tuneBtn = document.createElement('button');
  tuneBtn.id = 'tune-btn';
  tuneBtn.className = 'round';
  tuneBtn.type = 'button';
  tuneBtn.setAttribute('aria-haspopup', 'dialog');
  tuneBtn.setAttribute('aria-expanded', 'false');
  tuneBtn.setAttribute('aria-controls', 'tune-menu');
  tuneBtn.setAttribute('aria-label', 'Botanical studio controls');
  tuneBtn.setAttribute('title', 'Studio controls');
  tuneBtn.innerHTML = `<svg width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.75" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><line x1="4" y1="21" x2="4" y2="14"/><line x1="4" y1="10" x2="4" y2="3"/><line x1="12" y1="21" x2="12" y2="12"/><line x1="12" y1="8" x2="12" y2="3"/><line x1="20" y1="21" x2="20" y2="16"/><line x1="20" y1="12" x2="20" y2="3"/><line x1="1" y1="14" x2="7" y2="14"/><line x1="9" y1="8" x2="15" y2="8"/><line x1="17" y1="16" x2="23" y2="16"/></svg>`;

  const tuneMenu = document.createElement('div');
  tuneMenu.id = 'tune-menu';
  tuneMenu.className = 'menu tune-menu';
  tuneMenu.setAttribute('role', 'dialog');
  tuneMenu.setAttribute('aria-label', 'Botanical studio controls');
  tuneMenu.hidden = true;

  const sliders = [
    { key: 'wind', label: 'Wind', min: 0, max: 200, step: 5, val: 100 },
    { key: 'particles', label: 'Petals & Spores', min: 0, max: 200, step: 5, val: 100 },
    { key: 'blur', label: 'Tilt Blur', min: 0, max: 200, step: 5, val: 100 },
    { key: 'grow', label: 'Grow Speed', min: 50, max: 200, step: 5, val: 100 },
  ];

  const basePresetSettings = {
    wind: stage.preset?.wind ?? 1,
    spores: stage.preset?.spores ?? 0.35,
    petals: stage.preset?.petals ?? 1,
    blur: stage.preset?.blur ?? 2.5,
    growSpeed: stage.preset?.growSpeed ?? 1,
  };

  function syncTuneToPreset() {
    if (!stage.preset) return;
    basePresetSettings.wind = stage.preset.wind ?? 1;
    basePresetSettings.spores = stage.preset.spores ?? 0.35;
    basePresetSettings.petals = stage.preset.petals ?? 1;
    basePresetSettings.blur = stage.preset.blur ?? 2.5;
    basePresetSettings.growSpeed = stage.preset.growSpeed ?? 1;
    applyTuneMultipliers();
  }

  const tuneState = { wind: 1, particles: 1, blur: 1, grow: 1 };

  function applyTuneMultipliers() {
    if (!stage.settings) return;
    stage.settings.wind = basePresetSettings.wind * tuneState.wind;
    stage.settings.spores = basePresetSettings.spores * tuneState.particles;
    stage.settings.petals = basePresetSettings.petals * tuneState.particles;
    stage.settings.blur = basePresetSettings.blur * tuneState.blur;
    stage.settings.growSpeed = basePresetSettings.growSpeed * tuneState.grow;
  }

  const sliderInputs = {};
  for (const s of sliders) {
    const group = document.createElement('div');
    group.className = 'tune-group';
    const head = document.createElement('div');
    head.className = 'size-head';
    head.innerHTML = `<span>${s.label}</span><output id="tune-${s.key}-val">${s.val}%</output>`;
    const row = document.createElement('div');
    row.className = 'size-row';
    const input = document.createElement('input');
    input.type = 'range';
    input.min = String(s.min);
    input.max = String(s.max);
    input.step = String(s.step);
    input.value = String(s.val);
    input.setAttribute('aria-label', s.label);
    const out = head.querySelector('output');

    input.addEventListener('input', () => {
      const pct = Number(input.value);
      out.textContent = `${pct}%`;
      tuneState[s.key] = pct / 100;
      applyTuneMultipliers();
    });

    row.appendChild(input);
    group.append(head, row);
    tuneMenu.appendChild(group);
    sliderInputs[s.key] = { input, out, def: s.val };
  }

  const tuneActions = document.createElement('div');
  tuneActions.className = 'tune-actions';

  const regrowBtn = document.createElement('button');
  regrowBtn.type = 'button';
  regrowBtn.textContent = 'Regrow';
  regrowBtn.addEventListener('click', () => {
    const text = typeInput.value;
    if (!text.trim()) {
      showToast('Type something first');
      return;
    }
    setTuneOpen(false);
    stage.clear();
    setTimeout(() => {
      typeInput.value = text;
      typeInput.dispatchEvent(new Event('input'));
    }, 280);
  });

  const resetTuneBtn = document.createElement('button');
  resetTuneBtn.type = 'button';
  resetTuneBtn.textContent = 'Reset';
  resetTuneBtn.addEventListener('click', () => {
    for (const s of sliders) {
      sliderInputs[s.key].input.value = String(s.def);
      sliderInputs[s.key].out.textContent = `${s.def}%`;
      tuneState[s.key] = 1;
    }
    applyTuneMultipliers();
    showToast('Studio controls reset');
  });

  tuneActions.append(regrowBtn, resetTuneBtn);
  tuneMenu.appendChild(tuneActions);
  tunePopover.append(tuneBtn, tuneMenu);

  function closeOtherMenus() {
    if (fontMenu && !fontMenu.hidden) {
      fontMenu.hidden = true;
      fontBtn?.setAttribute('aria-expanded', 'false');
    }
    if (sizeMenu && !sizeMenu.hidden) {
      sizeMenu.hidden = true;
      sizeBtn?.setAttribute('aria-expanded', 'false');
    }
    if (downloadMenu && !downloadMenu.hidden) {
      downloadMenu.hidden = true;
      downloadBtn?.setAttribute('aria-expanded', 'false');
    }
  }

  function setTuneOpen(open) {
    if (open === !tuneMenu.hidden) return;
    if (open) closeOtherMenus();
    tuneMenu.hidden = !open;
    tuneBtn.setAttribute('aria-expanded', String(open));
    if (!open) typeInput.focus({ preventScroll: true });
  }

  tuneBtn.addEventListener('click', (e) => {
    e.stopPropagation();
    setTuneOpen(Boolean(tuneMenu.hidden));
  });
  tuneMenu.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') setTuneOpen(false);
  });
  window.addEventListener('pointerdown', (e) => {
    if (!tuneMenu.hidden && !tuneMenu.contains(e.target) && !tuneBtn.contains(e.target)) {
      setTuneOpen(false);
    }
  });
  [fontBtn, sizeBtn, downloadBtn].forEach((btn) => {
    btn?.addEventListener('click', () => setTuneOpen(false));
  });

  if (downloadWrap) {
    dockEl.insertBefore(tunePopover, downloadWrap);
    dockEl.insertBefore(themeBtn, downloadWrap);
  } else {
    dockEl.append(tunePopover, themeBtn);
  }

  // ---------------------------------------------------------------------------
  // 5. Transparent PNG & Copy to Clipboard in Download Menu
  // ---------------------------------------------------------------------------
  if (downloadMenu) {
    const recordBtn = downloadMenu.querySelector('[data-action="record"]');
    const alpha2Btn = document.createElement('button');
    alpha2Btn.setAttribute('role', 'menuitem');
    alpha2Btn.dataset.action = 'png2-alpha';
    alpha2Btn.textContent = 'PNG 2X (Alpha)';

    const alpha4Btn = document.createElement('button');
    alpha4Btn.setAttribute('role', 'menuitem');
    alpha4Btn.dataset.action = 'png4-alpha';
    alpha4Btn.textContent = 'PNG 4X (Alpha)';

    const copyBtn = document.createElement('button');
    copyBtn.setAttribute('role', 'menuitem');
    copyBtn.dataset.action = 'copy-png';
    copyBtn.textContent = 'Copy PNG';

    const hr = downloadMenu.querySelector('hr');
    if (hr) {
      downloadMenu.insertBefore(alpha2Btn, hr);
      downloadMenu.insertBefore(alpha4Btn, hr);
      downloadMenu.insertBefore(copyBtn, hr);
    } else if (recordBtn) {
      downloadMenu.insertBefore(alpha2Btn, recordBtn);
      downloadMenu.insertBefore(alpha4Btn, recordBtn);
      downloadMenu.insertBefore(copyBtn, recordBtn);
    }

    function slug(text) {
      return `type-style-${text.trim().toLowerCase().replace(/[^a-z0-9]+/g, '-').replace(/^-|-$/g, '').slice(0, 32) || 'render'}`;
    }

    function triggerDownload(blob, filename) {
      const url = URL.createObjectURL(blob);
      const a = Object.assign(document.createElement('a'), { href: url, download: filename });
      document.body.append(a);
      a.click();
      a.remove();
      setTimeout(() => URL.revokeObjectURL(url), 2000);
    }

    downloadMenu.addEventListener('click', async (e) => {
      const action = e.target.closest('button')?.dataset.action;
      if (!action || !['png2-alpha', 'png4-alpha', 'copy-png'].includes(action)) return;

      downloadMenu.hidden = true;
      downloadBtn?.setAttribute('aria-expanded', 'false');

      if (!typeInput.value.trim()) {
        showToast('Type something first');
        return;
      }

      try {
        if (action === 'png2-alpha' || action === 'png4-alpha') {
          const scale = action === 'png4-alpha' ? 4 : 2;
          const blob = await stage.snapshot(scale, true);
          triggerDownload(blob, `${slug(typeInput.value)}-alpha@${scale}x.png`);
          showToast('Transparent PNG saved');
        } else if (action === 'copy-png') {
          const blob = await stage.snapshot(2, false);
          if (navigator.clipboard && window.ClipboardItem) {
            await navigator.clipboard.write([new ClipboardItem({ 'image/png': blob })]);
            showToast('PNG copied to clipboard');
          } else {
            triggerDownload(blob, `${slug(typeInput.value)}@2x.png`);
            showToast('Clipboard unavailable — PNG saved');
          }
        }
      } catch (err) {
        console.error(err);
        showToast('Export failed');
      }
    });
  }

  // ---------------------------------------------------------------------------
  // 6. URL State Restore
  // ---------------------------------------------------------------------------
  const params = new URLSearchParams(window.location.search);
  if (params.has('d')) {
    applyTheme(params.get('d') === '1', true);
  } else {
    applyTheme(isDark, true);
  }

  if (params.has('p')) {
    const pIdx = Number(params.get('p'));
    const presetButtons = presetsNav?.querySelectorAll('button.preset');
    if (presetButtons && Number.isInteger(pIdx) && presetButtons[pIdx]) {
      presetButtons[pIdx].click();
      applyTheme(isDark, true);
      syncTuneToPreset();
    }
  }

  if (params.has('t')) {
    const initialText = params.get('t').slice(0, 96);
    if (initialText) {
      rawText = initialText;
      typeInput.value = formatString(rawText, caseMode);
      typeInput.dispatchEvent(new Event('input'));
      updateHintVisibility();
    }
  }
})();
