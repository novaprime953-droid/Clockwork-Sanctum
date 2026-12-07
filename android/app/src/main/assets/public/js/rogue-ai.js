/**
 * Clockwork Sanctum — Shadow Rogue AI, Dynamic Speed Scaling & Collision Module
 * Attaches onto: window.GAME.RogueAI
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var DIRS = [
    { dc: 0, dr: -1, facing: 0 }, // North
    { dc: 1, dr: 0, facing: 1 },  // East
    { dc: 0, dr: 1, facing: 2 },  // South
    { dc: -1, dr: 0, facing: 3 }  // West
  ];

  function manhattanDist(c1, r1, c2, r2) {
    return Math.abs(c1 - c2) + Math.abs(r1 - r2);
  }

  function facingFromDelta(dc, dr, fallback) {
    if (Math.abs(dc) >= Math.abs(dr)) {
      if (dc > 0) return 1;
      if (dc < 0) return 3;
    }
    if (dr > 0) return 2;
    if (dr < 0) return 0;
    return fallback !== undefined ? fallback : 2;
  }

  function getSpeedProfileForLevel(levelId, rogueEnt) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var baseCfg = null;

    if (root.GAME && typeof root.GAME.getRogueSpeedConfig === 'function') {
      baseCfg = root.GAME.getRogueSpeedConfig(id);
    }

    if (!baseCfg) {
      var isBoss = (id >= 9 && (id % 3 === 0 || id === 50 || id === 100));
      if (id <= 8) {
        baseCfg = { speed: 1, surgeEvery: 0, label: '1 tile / step' };
      } else if (isBoss) {
        if (id === 9) baseCfg = { speed: 1, surgeEvery: 2, label: 'Boss · 1–2 / step' };
        else if (id <= 18) baseCfg = { speed: 2, surgeEvery: 0, label: 'Boss · 2 / step' };
        else if (id <= 27) baseCfg = { speed: 2, surgeEvery: 3, label: 'Boss · 2 (+1/3) / step' };
        else if (id <= 42) baseCfg = { speed: 2, surgeEvery: 2, label: 'Apex · 2–3 / step' };
        else if (id <= 49) baseCfg = { speed: 3, surgeEvery: 3, label: 'Apex · 3 (+1/3) / step' };
        else if (id <= 64) baseCfg = { speed: 3, surgeEvery: 2, label: 'Overlord · 3–4 / step' };
        else if (id <= 84) baseCfg = { speed: 4, surgeEvery: 3, label: 'Dread · 4 (+1/3) / step' };
        else if (id < 100) baseCfg = { speed: 4, surgeEvery: 2, label: 'Dread · 4–5 / step' };
        else baseCfg = { speed: 4, surgeEvery: 1, label: 'Eternity · 5 / step' };
      } else if (id <= 13) {
        baseCfg = { speed: 1, surgeEvery: 3, label: '1 (+1/3) / step' };
      } else if (id <= 21) {
        baseCfg = { speed: 1, surgeEvery: 2, label: '1–2 tiles / step' };
      } else if (id <= 29) {
        baseCfg = { speed: 2, surgeEvery: 0, label: '2 tiles / step' };
      } else if (id <= 35) {
        baseCfg = { speed: 2, surgeEvery: 3, label: '2 (+1/3) / step' };
      } else if (id <= 44) {
        baseCfg = { speed: 2, surgeEvery: 2, label: '2–3 tiles / step' };
      } else if (id <= 50) {
        baseCfg = { speed: 3, surgeEvery: 0, label: '3 tiles / step' };
      } else if (id <= 64) {
        baseCfg = { speed: 3, surgeEvery: 3, label: '3 (+1/3) / step' };
      } else if (id <= 69) {
        baseCfg = { speed: 3, surgeEvery: 2, label: '3–4 tiles / step' };
      } else if (id <= 89) {
        baseCfg = { speed: 4, surgeEvery: 0, label: '4 tiles / step' };
      } else {
        baseCfg = { speed: 4, surgeEvery: 3, label: '4 (+1/3) / step' };
      }
    }

    // Endless horizon progressive speed scaling above curated chapters
    var speed = Math.max(1, baseCfg.speed || 1);
    var surgeEvery = Math.max(0, baseCfg.surgeEvery || 0);
    var label = baseCfg.label || (speed + ' tiles / step');
    if (id > 100) {
      var extraTier = Math.min(2, Math.floor((id - 100) / 15));
      speed = Math.max(speed, 4 + extraTier);
      label = 'Horizon · ' + speed + (surgeEvery > 0 ? '–' + (speed + 1) : '') + ' / step';
    }

    if (rogueEnt && typeof rogueEnt.speed === 'number') {
      speed = Math.max(1, rogueEnt.speed);
    }
    if (rogueEnt && typeof rogueEnt.surgeEvery === 'number') {
      surgeEvery = Math.max(0, rogueEnt.surgeEvery);
    }

    return {
      levelId: id,
      speed: speed,
      surgeEvery: surgeEvery,
      label: label
    };
  }

  function computeMoveBudget(st, rogueEnt) {
    var profile = getSpeedProfileForLevel(st ? st.levelId : 1, rogueEnt);
    var counter = rogueEnt ? (rogueEnt.stepCounter || 0) : 0;
    var surgeBonus = (profile.surgeEvery > 0 && counter > 0 && (counter % profile.surgeEvery === 0)) ? 1 : 0;
    return Math.max(1, profile.speed + surgeBonus);
  }

  function resolvePlayerTarget(st) {
    if (!st || !Array.isArray(st.heroes)) return null;
    for (var i = 0; i < st.heroes.length; i++) {
      var h = st.heroes[i];
      if (h && (h.id === 'warrior' || h.type === 'warrior') && !h.defeated && h.alive !== false) {
        return h;
      }
    }
    for (var j = 0; j < st.heroes.length; j++) {
      var alt = st.heroes[j];
      if (alt && !alt.defeated && alt.alive !== false) {
        return alt;
      }
    }
    return null;
  }

  function defaultIsTileWalkable(st, col, row, allowWet) {
    if (!st) return false;
    var gridN = st.gridSize || (Array.isArray(st.tileGrid) ? st.tileGrid.length : 8);
    if (col < 0 || row < 0 || col >= gridN || row >= gridN) return false;

    var grid = st.tileGrid || st.tiles;
    var tile = grid && grid[row] ? grid[row][col] : null;
    if (!tile) return false;
    if (tile.hasBrazier) return false;
    if (tile.type === 'void' || tile.type === 'empty' || tile.type === 'missing' || tile.type === 'sky') {
      return false;
    }

    if (tile.type === 'chasm') {
      var f = st.ferry;
      var onFerry = !!(
        f &&
        col >= f.col &&
        col <= f.col + 1 &&
        Array.isArray(f.rows) &&
        f.rows.indexOf(row) !== -1
      );
      if (!onFerry) return false;
    }

    if (Array.isArray(st.pillars)) {
      for (var p = 0; p < st.pillars.length; p++) {
        if (st.pillars[p] && st.pillars[p].col === col && st.pillars[p].row === row) return false;
      }
    }
    if (Array.isArray(st.emitters)) {
      for (var e = 0; e < st.emitters.length; e++) {
        if (st.emitters[e] && st.emitters[e].col === col && st.emitters[e].row === row) return false;
      }
    }
    if (Array.isArray(st.mirrors)) {
      for (var m = 0; m < st.mirrors.length; m++) {
        if (st.mirrors[m] && st.mirrors[m].col === col && st.mirrors[m].row === row) return false;
      }
    }
    if (Array.isArray(st.gargoyles)) {
      for (var g = 0; g < st.gargoyles.length; g++) {
        var garg = st.gargoyles[g];
        if (garg && !garg.defeated && garg.col === col && garg.row === row) return false;
      }
    }

    if (!allowWet && tile.type === 'channel' && Array.isArray(st.waterCells)) {
      for (var w = 0; w < st.waterCells.length; w++) {
        var wc = st.waterCells[w];
        if (wc && wc.col === col && wc.row === row && !wc.headwater && !wc.blockedBySluice) {
          return false;
        }
      }
    }

    return tile.walkable !== false;
  }

  function computePath(st, rogueEnt, opts) {
    var rObj = rogueEnt || (st && st.rogue);
    if (!st || !rObj || rObj.banished || st.victory) {
      if (rObj) {
        rObj.nextStep = null;
        rObj.distToWarrior = 0;
        rObj.plannedPath = [];
      }
      return { path: [], distToWarrior: 0, mode: 'none' };
    }

    var target = (opts && opts.target) || resolvePlayerTarget(st);
    if (!target || target.defeated) {
      rObj.nextStep = null;
      rObj.distToWarrior = 0;
      rObj.plannedPath = [];
      return { path: [], distToWarrior: 0, mode: 'none' };
    }

    if (rObj.col === target.col && rObj.row === target.row) {
      rObj.nextStep = null;
      rObj.distToWarrior = 0;
      rObj.plannedPath = [];
      return { path: [], distToWarrior: 0, mode: 'at_target' };
    }

    var walkableFn = (opts && typeof opts.isTileWalkable === 'function')
      ? opts.isTileWalkable
      : defaultIsTileWalkable;

    function bfs(allowWet) {
      var startK = rObj.col + ',' + rObj.row;
      var q = [{ col: rObj.col, row: rObj.row, path: [] }];
      var vis = {};
      vis[startK] = true;

      while (q.length > 0) {
        var cur = q.shift();
        for (var d = 0; d < 4; d++) {
          var nc = cur.col + DIRS[d].dc;
          var nr = cur.row + DIRS[d].dr;
          var k = nc + ',' + nr;
          if (vis[k]) continue;
          var isTarget = (nc === target.col && nr === target.row);
          if (!isTarget && !walkableFn(st, nc, nr, allowWet)) continue;
          vis[k] = true;
          var nextPath = cur.path.concat([{ col: nc, row: nr }]);
          if (isTarget) return nextPath;
          q.push({ col: nc, row: nr, path: nextPath });
        }
      }
      return null;
    }

    var path = bfs(false) || bfs(true);
    if (path && path.length > 0) {
      rObj.nextStep = path[0];
      rObj.distToWarrior = path.length;
      rObj.plannedPath = path;
      rObj.facing = facingFromDelta(path[0].col - rObj.col, path[0].row - rObj.row, rObj.facing);
      return { path: path, distToWarrior: path.length, mode: 'bfs' };
    }

    var curMan = manhattanDist(rObj.col, rObj.row, target.col, target.row);
    var bestFallback = null;
    var bestMan = curMan;
    for (var fd = 0; fd < 4; fd++) {
      var fc = rObj.col + DIRS[fd].dc;
      var fr = rObj.row + DIRS[fd].dr;
      if (!walkableFn(st, fc, fr, false)) continue;
      var mDist = manhattanDist(fc, fr, target.col, target.row);
      if (mDist < bestMan) {
        bestMan = mDist;
        bestFallback = { col: fc, row: fr };
      }
    }

    rObj.nextStep = bestFallback;
    rObj.distToWarrior = curMan;
    rObj.plannedPath = bestFallback ? [bestFallback] : [];
    if (bestFallback) {
      rObj.facing = facingFromDelta(bestFallback.col - rObj.col, bestFallback.row - rObj.row, rObj.facing);
    }
    return {
      path: rObj.plannedPath,
      distToWarrior: curMan,
      mode: bestFallback ? 'greedy' : 'blocked'
    };
  }

  function computeNextStep(st, rogueEnt, opts) {
    var res = computePath(st, rogueEnt, opts);
    return res.path.length > 0 ? res.path[0] : null;
  }

  function getActiveRogues(st) {
    if (!st) return [];
    if (Array.isArray(st.rogues) && st.rogues.length > 0) {
      var list = [];
      for (var i = 0; i < st.rogues.length; i++) {
        if (st.rogues[i] && !st.rogues[i].banished) {
          list.push(st.rogues[i]);
        }
      }
      st.rogue = st.rogues[0] || st.rogue || null;
      return list;
    }
    if (st.rogue && !st.rogue.banished) return [st.rogue];
    return [];
  }

  function checkCollision(st, opts) {
    var empty = { collided: false, rogue: null, warrior: null, kind: null };
    if (!st || st.victory || st.defeated) return empty;

    var warrior = (opts && opts.target) || resolvePlayerTarget(st);
    if (!warrior || warrior.defeated) return empty;

    var activeRogues = getActiveRogues(st);
    if (activeRogues.length === 0) return empty;

    var checkWorld = !!(opts && opts.unitPositions && typeof opts.unitPositions === 'function');
    var worldThreshold = (opts && typeof opts.worldThreshold === 'number') ? opts.worldThreshold : 0.65;
    var warriorPos = checkWorld ? opts.unitPositions(warrior.id || 'warrior') : null;

    for (var i = 0; i < activeRogues.length; i++) {
      var rg = activeRogues[i];
      if (!rg || rg.banished) continue;
      if ((rg.frozenSteps || 0) > 0) continue;

      // Exact grid tile collision
      if (rg.col === warrior.col && rg.row === warrior.row) {
        return { collided: true, rogue: rg, warrior: warrior, kind: 'tile' };
      }

      // Continuous game-loop spatial proximity check (only for un-blinded Rogues at rest/converging)
      if (checkWorld && warriorPos && !rg.sunBlinded) {
        var rPos = opts.unitPositions(rg.id || (i === 0 ? 'rogue' : ('rogue_' + (i + 1))));
        if (rPos && typeof rPos.x === 'number' && typeof rPos.z === 'number') {
          if (!warriorPos.moving && !rPos.moving) {
            var dist = Math.hypot(rPos.x - warriorPos.x, rPos.z - warriorPos.z);
            if (dist <= worldThreshold) {
              return { collided: true, rogue: rg, warrior: warrior, kind: 'world', distance: dist };
            }
          }
        }
      }
    }

    return empty;
  }

  function advanceRogues(st, hooks, instant) {
    if (!st || st.victory || st.defeated) return { ambushed: false, moved: false };
    var warrior = resolvePlayerTarget(st);
    if (!warrior) return { ambushed: false, moved: false };
    var activeRogues = getActiveRogues(st);
    if (activeRogues.length === 0) return { ambushed: false, moved: false };

    var h = hooks || {};
    var toWorldFn = typeof h.gridToWorld === 'function'
      ? h.gridToWorld
      : function (c, r) {
          if (root.GAME && root.GAME.CONFIG && typeof root.GAME.CONFIG.gridToWorld === 'function') {
            return root.GAME.CONFIG.gridToWorld(c, r);
          }
          return { x: c * 2.0, z: r * 2.0 };
        };
    var isLitFn = typeof h.isCellLitBySunbeam === 'function' ? h.isCellLitBySunbeam : function () { return false; };
    var pathOpts = {
      target: warrior,
      isTileWalkable: typeof h.isTileWalkable === 'function' ? h.isTileWalkable : defaultIsTileWalkable
    };
    var anyMoved = false;

    for (var ri = 0; ri < activeRogues.length; ri++) {
      var rg = activeRogues[ri];
      if (!rg || rg.banished || st.defeated || st.victory) break;

      if (rg.col === warrior.col && rg.row === warrior.row && (rg.frozenSteps || 0) <= 0) {
        if (typeof h.onAmbush === 'function') h.onAmbush(st, warrior, instant, rg);
        return { ambushed: true, moved: anyMoved, rogue: rg };
      }

      rg.stepCounter = (rg.stepCounter || 0) + 1;

      if ((rg.frozenSteps || 0) > 0) {
        rg.frozenSteps -= 1;
        if (typeof h.onUpdateTelemetry === 'function') h.onUpdateTelemetry(st);
        if (!instant && rg.frozenSteps === 0 && ri === 0 && typeof h.onThaw === 'function') {
          h.onThaw(rg);
        }
        continue;
      }

      rg.sunBlinded = isLitFn(st, rg.col, rg.row);
      if (rg.sunBlinded) {
        if (typeof h.onUpdateTelemetry === 'function') h.onUpdateTelemetry(st);
        if (!instant && typeof h.onBlinded === 'function') {
          h.onBlinded(rg, false);
        }
        continue;
      }

      var movesThisTurn = computeMoveBudget(st, rg);
      var hopWaypoints = [];
      var ambushedDuringMove = false;
      var blindedMidMove = false;

      for (var mIdx = 0; mIdx < movesThisTurn; mIdx++) {
        var stepTarget = computeNextStep(st, rg, pathOpts);
        if (!stepTarget) break;

        var prevC = rg.col;
        var prevR = rg.row;
        rg.col = stepTarget.col;
        rg.row = stepTarget.row;
        rg.facing = facingFromDelta(stepTarget.col - prevC, stepTarget.row - prevR, rg.facing);
        anyMoved = true;

        var wpNode = toWorldFn(rg.col, rg.row);
        hopWaypoints.push({ x: wpNode.x, y: 0, z: wpNode.z });

        if (rg.col === warrior.col && rg.row === warrior.row) {
          ambushedDuringMove = true;
          break;
        }

        if (typeof h.onStep === 'function') h.onStep(st, instant, rg);
        if (typeof h.onUpdateTelemetry === 'function') h.onUpdateTelemetry(st);

        if (rg.sunBlinded || (rg.frozenSteps || 0) > 0 || rg.banished || st.victory) {
          blindedMidMove = !!rg.sunBlinded;
          break;
        }
      }

      if (ambushedDuringMove) {
        if (typeof h.onAmbush === 'function') h.onAmbush(st, warrior, instant, rg);
        return { ambushed: true, moved: anyMoved, rogue: rg };
      }

      if (hopWaypoints.length > 0 && !instant && typeof h.onMoveAnimated === 'function') {
        h.onMoveAnimated(rg, hopWaypoints, ri, blindedMidMove);
      }
    }

    return { ambushed: false, moved: anyMoved };
  }

  root.GAME.RogueAI = {
    getSpeedProfileForLevel: getSpeedProfileForLevel,
    computeMoveBudget: computeMoveBudget,
    computePath: computePath,
    computeNextStep: computeNextStep,
    checkCollision: checkCollision,
    advanceRogues: advanceRogues,
    resolvePlayerTarget: resolvePlayerTarget
  };
})();
