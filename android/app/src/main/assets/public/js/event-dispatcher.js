(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var EVENTS = {
    NEXT_LEVEL: 'game:next-level',
    REPLAY_LEVEL: 'game:replay-level',
    SELECT_LEVEL: 'game:select-level',
    OPEN_ARMORY: 'game:open-armory',
    OPEN_SHOP: 'game:open-shop',
    CLOSE_SHOP: 'game:close-shop',
    OPEN_SETTINGS: 'game:open-settings',
    CLOSE_SETTINGS: 'game:close-settings',
    CLAIM_DOUBLE_SHARDS: 'game:claim-double-shards',
    SIM_STATE: 'game:sim-state',
    PROGRESS_CHANGE: 'game:progress-change',
    LEVEL_TRANSITION: 'game:level-transition'
  };

  var _listeners = {};
  var _broadcastDepth = {};
  var _windowBound = false;
  var _coreBound = false;

  function on(eventName, handler) {
    if (!eventName || typeof handler !== 'function') {
      return function () {};
    }
    if (!_listeners[eventName]) {
      _listeners[eventName] = [];
    }
    if (_listeners[eventName].indexOf(handler) === -1) {
      _listeners[eventName].push(handler);
    }
    return function () {
      off(eventName, handler);
    };
  }

  function off(eventName, handler) {
    var list = _listeners[eventName];
    if (!list || !list.length) return;
    var idx = list.indexOf(handler);
    if (idx !== -1) {
      list.splice(idx, 1);
    }
  }

  function invokeLocalListeners(eventName, detail) {
    var list = _listeners[eventName];
    if (!list || !list.length) return false;
    var snapshot = list.slice();
    var handled = false;
    for (var i = 0; i < snapshot.length; i++) {
      try {
        snapshot[i](detail, eventName);
        handled = true;
      } catch (err) {
        if (typeof console !== 'undefined' && console.error) {
          console.error('[EventDispatcher handler error]', eventName, err);
        }
      }
    }
    return handled;
  }

  function dispatch(eventName, detail) {
    if (!eventName) {
      return { handled: false, eventName: '', state: null };
    }

    var payload = detail && typeof detail === 'object' ? detail : (detail !== undefined ? { value: detail } : {});
    var handled = invokeLocalListeners(eventName, payload);

    _broadcastDepth[eventName] = (_broadcastDepth[eventName] || 0) + 1;
    try {
      if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent(eventName, { detail: payload }));
      }
    } catch (e) {} finally {
      _broadcastDepth[eventName] = Math.max(0, (_broadcastDepth[eventName] || 1) - 1);
    }

    var sim = root.GAME && root.GAME.Simulation;
    var simState = (sim && typeof sim.getState === 'function') ? sim.getState() : null;
    return {
      handled: handled,
      eventName: eventName,
      state: simState
    };
  }

  function unlockAndPlaySelect(detail) {
    if (detail && detail.silent) return;
    try {
      var audio = root.GAME && root.GAME.Audio;
      if (audio) {
        if (typeof audio.unlock === 'function') audio.unlock();
        if (typeof audio.playSelect === 'function') audio.playSelect();
      }
    } catch (e) {}
  }

  function closeTransientHudOverlays() {
    try {
      var hud = root.GAME && root.GAME.HUD;
      if (!hud) return;
      if (typeof hud.isWelcomeOpen === 'function' && hud.isWelcomeOpen() && typeof hud.dismissWelcome === 'function') {
        hud.dismissWelcome(true);
      }
      if (typeof hud.closeWelcomeDrawer === 'function') {
        hud.closeWelcomeDrawer();
      }
      if (typeof hud.closeSanctumHub === 'function') {
        hud.closeSanctumHub();
      }
    } catch (e) {}
  }

  function handleNextLevel(detail) {
    var sim = root.GAME && root.GAME.Simulation;
    if (!sim || typeof sim.loadLevel !== 'function') return;

    unlockAndPlaySelect(detail);
    closeTransientHudOverlays();

    var curState = typeof sim.getState === 'function' ? sim.getState() : null;
    var curId = (curState && typeof curState.levelId === 'number') ? curState.levelId : 1;
    var targetId = (detail && typeof detail.levelId === 'number' && detail.levelId >= 1)
      ? Math.floor(detail.levelId)
      : (curId + 1);
    var silent = Boolean(detail && detail.silent);

    sim.loadLevel(targetId, silent);
  }

  function handleReplayLevel(detail) {
    var sim = root.GAME && root.GAME.Simulation;
    if (!sim) return;

    unlockAndPlaySelect(detail);
    closeTransientHudOverlays();

    var curState = typeof sim.getState === 'function' ? sim.getState() : null;
    var targetId = (detail && typeof detail.levelId === 'number' && detail.levelId >= 1)
      ? Math.floor(detail.levelId)
      : (curState && typeof curState.levelId === 'number' ? curState.levelId : 1);

    if (curState && curState.levelId === targetId && typeof sim.resetLevel === 'function' && !(detail && detail.silent)) {
      sim.resetLevel();
    } else if (typeof sim.loadLevel === 'function') {
      sim.loadLevel(targetId, Boolean(detail && detail.silent));
    }
  }

  function handleSelectLevel(detail) {
    var sim = root.GAME && root.GAME.Simulation;
    if (!sim || typeof sim.loadLevel !== 'function') return;

    unlockAndPlaySelect(detail);
    closeTransientHudOverlays();

    var rawId = detail && (detail.levelId !== undefined ? detail.levelId : detail.value);
    var targetId = Math.max(1, Math.floor(Number(rawId) || 1));
    sim.loadLevel(targetId, Boolean(detail && detail.silent));
  }

  function handleClaimDoubleShards(detail) {
    var sim = root.GAME && root.GAME.Simulation;
    if (!sim || typeof sim.claimVictoryDoubleShards !== 'function') return;
    unlockAndPlaySelect(detail);
    sim.claimVictoryDoubleShards();
  }

  function handleOpenArmory(detail) {
    unlockAndPlaySelect(detail);
    if (_broadcastDepth[EVENTS.OPEN_SHOP] > 0) return;
    _broadcastDepth[EVENTS.OPEN_SHOP] = (_broadcastDepth[EVENTS.OPEN_SHOP] || 0) + 1;
    try {
      if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent(EVENTS.OPEN_SHOP, { detail: detail || { source: 'armory' } }));
      }
    } catch (e) {} finally {
      _broadcastDepth[EVENTS.OPEN_SHOP] = Math.max(0, (_broadcastDepth[EVENTS.OPEN_SHOP] || 1) - 1);
    }
  }

  function bindCoreHandlers() {
    if (_coreBound) return;
    _coreBound = true;
    on(EVENTS.NEXT_LEVEL, handleNextLevel);
    on(EVENTS.REPLAY_LEVEL, handleReplayLevel);
    on(EVENTS.SELECT_LEVEL, handleSelectLevel);
    on(EVENTS.CLAIM_DOUBLE_SHARDS, handleClaimDoubleShards);
    on(EVENTS.OPEN_ARMORY, handleOpenArmory);
  }

  function bindWindowBridge() {
    if (_windowBound || typeof root.addEventListener !== 'function') return;
    _windowBound = true;

    var bridgedEvents = [
      EVENTS.NEXT_LEVEL,
      EVENTS.REPLAY_LEVEL,
      EVENTS.SELECT_LEVEL,
      EVENTS.CLAIM_DOUBLE_SHARDS,
      EVENTS.OPEN_ARMORY
    ];

    for (var i = 0; i < bridgedEvents.length; i++) {
      (function (evtName) {
        root.addEventListener(evtName, function (ev) {
          if (_broadcastDepth[evtName] > 0) return;
          var detail = (ev && ev.detail !== undefined) ? ev.detail : {};
          invokeLocalListeners(evtName, detail);
        });
      })(bridgedEvents[i]);
    }
  }

  function init() {
    bindCoreHandlers();
    bindWindowBridge();
    return root.GAME.EventDispatcher;
  }

  root.GAME.EventDispatcher = {
    EVENTS: EVENTS,
    init: init,
    on: on,
    off: off,
    dispatch: dispatch,
    emit: dispatch
  };

  init();
})();
