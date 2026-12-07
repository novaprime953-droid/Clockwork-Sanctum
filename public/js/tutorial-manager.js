/**
 * Clockwork Sanctum — Interactive First-3-Levels Tutorial Overlay Manager
 * Attaches onto: window.GAME.TutorialManager
 * Guides players on Levels 1, 2, and 3 on how to drag Prism Mirrors to direct
 * golden sunbeams and how to summon Mage's Astral Aid [F].
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var STORAGE_DISMISSED_KEY = 'cs_tutorial_dismissed_v1';

  var LEVEL_STEPS = {
    1: [
      {
        id: 'lv1_astral_aid',
        highlightKind: 'astralAid',
        badge: 'Step 1 · Freeze Threat',
        title: "Use Mage's Astral Aid [F]",
        body: 'Tap the glowing Astral Aid [F] card on the bottom-left (or press F) to time-freeze the pursuing Shadow Rogue for 2 safe steps.'
      },
      {
        id: 'lv1_drag_mirrors',
        highlightKind: 'mirror',
        badge: 'Step 2 · Bend Sunlight',
        title: 'Drag Mirrors to Direct Sunbeams',
        body: 'Drag or tap any Prism Mirror on the board to rotate it 90° and bounce the golden sunbeam into all 3 Stone Gargoyles.'
      },
      {
        id: 'lv1_exit',
        highlightKind: 'exit',
        badge: 'Step 3 · Escape Island',
        title: 'Step Onto the Golden Stair',
        body: 'Once all Gargoyles shatter, click the unlocked Golden Stair to purify the island and advance to Level 2.'
      }
    ],
    2: [
      {
        id: 'lv2_astral_aid',
        highlightKind: 'astralAid',
        badge: 'Level 2 · Timing',
        title: "Freeze Rogue with Mage's Astral Aid",
        body: "Cast Mage's Astral Aid [F] whenever the Shadow Rogue closes within 2 tiles so you have free turns to align the aqueduct."
      },
      {
        id: 'lv2_mirror_sluice',
        highlightKind: 'mirror',
        badge: 'Level 2 · Mirrors & Water',
        title: 'Drag Mirrors & Open the Sluice',
        body: 'Tap the Bronze Sluice Gate to flood two Gargoyles, then drag Prism Mirrors to redirect the golden sunbeam onto the final Stone Gargoyle.'
      }
    ],
    3: [
      {
        id: 'lv3_astral_aid',
        highlightKind: 'astralAid',
        badge: 'Level 3 · Boss Trial',
        title: "Master Mage's Astral Aid [F]",
        body: 'Hold the Shadow Rogue at bay with Astral Aid [F] before stepping near Ember hazards or rotating key Prism Mirrors.'
      },
      {
        id: 'lv3_mirrors_strike',
        highlightKind: 'mirror',
        badge: 'Level 3 · Sunbeam Relay',
        title: 'Drag Mirrors to Direct Sunbeams',
        body: 'Drag Prism Mirrors to route sunbeams across the courtyard, or use Strike [X] to knock enemies back in close combat!'
      }
    ]
  };

  var _initialized = false;
  var _permanentlySkipped = false;
  var _dismissedLevels = {};
  var _stepByLevel = { 1: 0, 2: 0, 3: 0 };
  var _lastSimState = null;
  var _lastMirrorSig = '';
  var _lastAstralCharges = null;
  var _overlayEl = null;
  var _els = {};

  function readPersistedDismissal() {
    try {
      if (typeof localStorage !== 'undefined') {
        return localStorage.getItem(STORAGE_DISMISSED_KEY) === '1';
      }
    } catch (e) {}
    return false;
  }

  function writePersistedDismissal(val) {
    _permanentlySkipped = !!val;
    try {
      if (typeof localStorage !== 'undefined') {
        if (_permanentlySkipped) {
          localStorage.setItem(STORAGE_DISMISSED_KEY, '1');
        } else {
          localStorage.removeItem(STORAGE_DISMISSED_KEY);
        }
      }
    } catch (e) {}
  }

  function getMirrorSignature(st) {
    if (!st || !Array.isArray(st.mirrors)) return '';
    var parts = [];
    for (var i = 0; i < st.mirrors.length; i++) {
      var m = st.mirrors[i];
      if (!m) continue;
      parts.push((m.id || i) + ':' + m.col + ',' + m.row + ',' + (m.rot | 0));
    }
    return parts.join('|');
  }

  function isHudHiddenByQuery() {
    try {
      if (typeof window === 'undefined' || !window.location) return false;
      var q = window.location.search || '';
      return q.indexOf('hud=0') !== -1 || q.indexOf('thumb=1') !== -1;
    } catch (e) {
      return false;
    }
  }

  function areBlockingOverlaysOpen() {
    var hud = root.GAME && root.GAME.HUD;
    if (hud && typeof hud.isWelcomeOpen === 'function' && hud.isWelcomeOpen()) return true;
    if (typeof document !== 'undefined') {
      if (document.querySelector('.cs-shop-backdrop, .cs-settings-backdrop, .cs-lvlcomp-backdrop, .cs-sanctum-hub.is-open')) {
        return true;
      }
    }
    return false;
  }

  function isActiveForLevel(levelId) {
    var id = Number(levelId) || 0;
    if (_permanentlySkipped) return false;
    if (id < 1 || id > 3) return false;
    if (_dismissedLevels[id]) return false;
    return !!LEVEL_STEPS[id];
  }

  function getCurrentHint(simState) {
    var st = simState || _lastSimState;
    if (!st) return null;
    var lvl = Number(st.levelId) || 0;
    if (!isActiveForLevel(lvl)) return null;
    if (st.victory || st.defeated) return null;

    var steps = LEVEL_STEPS[lvl];
    var idx = Math.max(0, Math.min(steps.length - 1, _stepByLevel[lvl] || 0));
    var cur = steps[idx];
    return {
      levelId: lvl,
      stepIndex: idx,
      totalSteps: steps.length,
      id: cur.id,
      highlightKind: cur.highlightKind,
      badge: cur.badge,
      title: cur.title,
      body: cur.body
    };
  }

  function syncAstralCardHighlight(shouldHighlight) {
    if (typeof document === 'undefined') return;
    var cards = document.querySelectorAll('.cs-collector-card.is-astral-aid');
    for (var i = 0; i < cards.length; i++) {
      cards[i].classList.toggle('is-tutorial-focus', !!shouldHighlight);
    }
  }

  function ensureDom() {
    if (_overlayEl || typeof document === 'undefined') return;
    var parent = document.getElementById('hud-root') || document.body;
    if (!parent) return;

    var el = document.createElement('aside');
    el.id = 'cs-tutorial-overlay';
    el.className = 'cs-tutorial-overlay hud-interactive';
    el.setAttribute('role', 'region');
    el.setAttribute('aria-label', 'Sanctuary Tutorial Hints');

    el.innerHTML =
      '<div class="cs-tut-head">' +
        '<span class="cs-tut-badge cs-outlined-text" id="cs-tut-badge">Tutorial · Step 1</span>' +
        '<span class="cs-tut-dots" id="cs-tut-dots" aria-hidden="true"></span>' +
      '</div>' +
      '<div class="cs-tut-title cs-outlined-text" id="cs-tut-title">Use Mage\'s Astral Aid [F]</div>' +
      '<p class="cs-tut-body" id="cs-tut-body"></p>' +
      '<div class="cs-tut-actions">' +
        '<button type="button" class="cs-tut-btn is-hint" id="cs-tut-hint-btn">Show Hint [H]</button>' +
        '<button type="button" class="cs-tut-btn is-next" id="cs-tut-next-btn">Next →</button>' +
        '<button type="button" class="cs-tut-btn is-skip" id="cs-tut-skip-btn">Skip</button>' +
      '</div>';

    var stopProp = function (ev) { ev.stopPropagation(); };
    el.addEventListener('pointerdown', stopProp);
    el.addEventListener('pointerup', stopProp);
    el.addEventListener('touchstart', stopProp, { passive: true });
    el.addEventListener('touchend', stopProp, { passive: true });

    parent.appendChild(el);
    _overlayEl = el;
    _els.badge = el.querySelector('#cs-tut-badge');
    _els.dots = el.querySelector('#cs-tut-dots');
    _els.title = el.querySelector('#cs-tut-title');
    _els.body = el.querySelector('#cs-tut-body');
    _els.hintBtn = el.querySelector('#cs-tut-hint-btn');
    _els.nextBtn = el.querySelector('#cs-tut-next-btn');
    _els.skipBtn = el.querySelector('#cs-tut-skip-btn');

    _els.hintBtn.addEventListener('click', function () {
      var sim = root.GAME && root.GAME.Simulation;
      if (sim && typeof sim.requestHint === 'function') {
        sim.requestHint();
      }
    });

    _els.nextBtn.addEventListener('click', function () {
      nextStep();
    });

    _els.skipBtn.addEventListener('click', function () {
      dismiss(true);
    });
  }

  function render() {
    if (typeof document === 'undefined') return;
    ensureDom();
    if (!_overlayEl) return;

    if (isHudHiddenByQuery() || areBlockingOverlaysOpen()) {
      _overlayEl.classList.remove('is-visible');
      syncAstralCardHighlight(false);
      return;
    }

    var hint = getCurrentHint(_lastSimState);
    if (!hint) {
      _overlayEl.classList.remove('is-visible');
      syncAstralCardHighlight(false);
      return;
    }

    _els.badge.textContent = hint.badge + ' · (' + (hint.stepIndex + 1) + '/' + hint.totalSteps + ')';
    _els.title.textContent = hint.title;
    _els.body.textContent = hint.body;

    var dotsHtml = '';
    for (var i = 0; i < hint.totalSteps; i++) {
      dotsHtml += '<span class="cs-tut-dot' + (i === hint.stepIndex ? ' is-active' : (i < hint.stepIndex ? ' is-done' : '')) + '"></span>';
    }
    _els.dots.innerHTML = dotsHtml;
    _els.nextBtn.textContent = (hint.stepIndex + 1 >= hint.totalSteps) ? 'Got It ✓' : 'Next →';

    _overlayEl.classList.add('is-visible');
    syncAstralCardHighlight(hint.highlightKind === 'astralAid');
  }

  function syncFromState(simState) {
    if (!simState) return;
    var lvl = Number(simState.levelId) || 1;
    var prevLvl = _lastSimState ? Number(_lastSimState.levelId) : null;
    _lastSimState = simState;

    var mirrorSig = getMirrorSignature(simState);
    var curCharges = (simState.astralAid && typeof simState.astralAid.charges === 'number')
      ? simState.astralAid.charges
      : null;

    if (prevLvl !== lvl) {
      _lastMirrorSig = mirrorSig;
      _lastAstralCharges = curCharges;
    } else if (isActiveForLevel(lvl) && !simState.victory && !simState.defeated) {
      var steps = LEVEL_STEPS[lvl];
      var curIdx = _stepByLevel[lvl] || 0;
      var curStep = steps[curIdx];

      if (curStep) {
        var rogueFrozen = !!(simState.rogue && simState.rogue.frozenSteps > 0);
        var astralUsed = (_lastAstralCharges !== null && curCharges !== null && curCharges < _lastAstralCharges) || rogueFrozen;
        var mirrorRotated = (_lastMirrorSig && mirrorSig && mirrorSig !== _lastMirrorSig);

        if (curStep.highlightKind === 'astralAid' && astralUsed && curIdx + 1 < steps.length) {
          _stepByLevel[lvl] = curIdx + 1;
        } else if (curStep.highlightKind === 'mirror' && (simState.exit && simState.exit.unlocked) && curIdx + 1 < steps.length) {
          _stepByLevel[lvl] = curIdx + 1;
        } else if (curStep.highlightKind === 'mirror' && mirrorRotated && lvl === 1 && curIdx + 1 < steps.length && simState.exit && simState.exit.unlocked) {
          _stepByLevel[lvl] = curIdx + 1;
        }
      }
      _lastMirrorSig = mirrorSig;
      _lastAstralCharges = curCharges;
    }

    render();
  }

  function nextStep() {
    var st = _lastSimState || (root.GAME && root.GAME.Simulation && root.GAME.Simulation.getState && root.GAME.Simulation.getState());
    if (!st) return false;
    var lvl = Number(st.levelId) || 1;
    var steps = LEVEL_STEPS[lvl];
    if (!steps) return false;

    var curIdx = _stepByLevel[lvl] || 0;
    if (curIdx + 1 < steps.length) {
      _stepByLevel[lvl] = curIdx + 1;
      render();
      return true;
    }
    _dismissedLevels[lvl] = true;
    render();
    return false;
  }

  function dismiss(persist) {
    if (persist) {
      writePersistedDismissal(true);
    } else if (_lastSimState) {
      _dismissedLevels[Number(_lastSimState.levelId) || 1] = true;
    }
    render();
  }

  function reset() {
    writePersistedDismissal(false);
    _dismissedLevels = {};
    _stepByLevel = { 1: 0, 2: 0, 3: 0 };
    if (root.GAME && root.GAME.Simulation && typeof root.GAME.Simulation.getState === 'function') {
      syncFromState(root.GAME.Simulation.getState());
    } else {
      render();
    }
  }

  function update() {
    if (!_initialized) return;
    render();
  }

  function init() {
    _permanentlySkipped = readPersistedDismissal();
    if (!_initialized) {
      _initialized = true;
      if (root.GAME && root.GAME.Simulation && typeof root.GAME.Simulation.onChange === 'function') {
        root.GAME.Simulation.onChange(syncFromState);
      }
      if (typeof window !== 'undefined' && typeof window.addEventListener === 'function') {
        window.addEventListener('game:sim-state', function (ev) {
          if (ev && ev.detail) syncFromState(ev.detail);
        });
      }
    }
    ensureDom();
    if (root.GAME && root.GAME.Simulation && typeof root.GAME.Simulation.getState === 'function') {
      syncFromState(root.GAME.Simulation.getState());
    }
  }

  root.GAME.TutorialManager = {
    init: init,
    update: update,
    syncFromState: syncFromState,
    isActiveForLevel: isActiveForLevel,
    getCurrentHint: getCurrentHint,
    nextStep: nextStep,
    dismiss: dismiss,
    reset: reset
  };
})();
