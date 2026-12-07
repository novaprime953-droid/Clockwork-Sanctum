/**
 * Clockwork Sanctum: The Living Board
 * 4 Deterministic Sunlit Mechanical Puzzle Levels, Solutions & Deep-Clone Helper
 *
 * ALL 4 LEVELS strictly share Master Aesthetic 1 (Ankama / Krosmaster Sunlit Sky-Island Toy-Box):
 * beveled golden sandstone, chartreuse moss cushions, chiseled grey-slate cliffs, left bronze
 * cogwheels, right wooden paddle-waterwheels, 4 corner fire braziers, and cerulean cloud sky.
 */
(function () {
  'use strict';

  window.GAME = window.GAME || {};

  function getCornerBraziers(gridN) {
    var max = (gridN || 8) - 1;
    return [
      { id: 'brazier_nw', col: 0, row: 0 },
      { id: 'brazier_ne', col: max, row: 0 },
      { id: 'brazier_se', col: max, row: max },
      { id: 'brazier_sw', col: 0, row: max }
    ];
  }

  var CORNER_BRAZIERS = getCornerBraziers(8);

  function makeGrid(mossCoords, overrides, gridSize) {
    var n = Math.max(8, gridSize || 8);
    var max = n - 1;
    var mossSet = {};
    (mossCoords || []).forEach(function (pt) {
      mossSet[pt[0] + ',' + pt[1]] = true;
    });

    var grid = [];
    for (var r = 0; r < n; r++) {
      var rowArr = [];
      for (var c = 0; c < n; c++) {
        var isCorner = (c === 0 || c === max) && (r === 0 || r === max);
        var type = (!isCorner && mossSet[c + ',' + r]) ? 'moss' : 'sandstone';
        var cellObj = {
          col: c,
          row: r,
          type: type,
          blocksBeam: false,
          blocksWater: true,
          hasBrazier: isCorner
        };
        if (isCorner) {
          cellObj.walkable = false; // 4 corner fire braziers occupy the corner plinths
        }
        rowArr.push(cellObj);
      }
      grid.push(rowArr);
    }

    (overrides || []).forEach(function (ov) {
      if (!grid[ov.row] || !grid[ov.row][ov.col]) return;
      var cell = grid[ov.row][ov.col];
      Object.keys(ov).forEach(function (k) {
        cell[k] = ov[k];
      });
      if (cell.type === 'chasm') {
        delete cell.walkable;
        cell.blocksBeam = false;
        cell.blocksWater = false;
      } else if (cell.type === 'pillar') {
        cell.walkable = false;
        cell.blocksBeam = true;
        cell.blocksWater = true;
      } else if (cell.type === 'channel') {
        cell.blocksBeam = false;
        cell.blocksWater = false;
      } else if (cell.type === 'bridge') {
        cell.blocksBeam = false;
        cell.blocksWater = (ov.blocksWater !== undefined) ? ov.blocksWater : true;
      } else if (cell.type === 'roller') {
        cell.blocksBeam = false;
        cell.blocksWater = true;
        if (cell.dir === undefined && cell.rollerDir !== undefined) cell.dir = cell.rollerDir;
        if (cell.rollerDir === undefined && cell.dir !== undefined) cell.rollerDir = cell.dir;
      } else if (cell.type === 'spikes' || cell.type === 'heal') {
        cell.walkable = true;
        cell.blocksBeam = false;
        cell.blocksWater = true;
      }
    });

    return grid;
  }

  function makeHero(id, col, row, facing) {
    var specs = (window.GAME.CONFIG && window.GAME.CONFIG.HERO_SPECS) || {};
    var spec = specs[id] || {
      name: id.charAt(0).toUpperCase() + id.slice(1),
      hp: id === 'warrior' ? 24 : 18,
      maxHp: id === 'warrior' ? 24 : 18,
      ap: 99,
      maxAp: 99,
      move: 64,
      moveRange: 64,
      power: 3,
      armor: id === 'warrior' ? 2 : 1,
      mirrorRange: 16,
      abilityRange: 16
    };
    return {
      id: id,
      type: id,
      name: spec.name,
      col: col,
      row: row,
      facing: facing !== undefined ? facing : 1,
      hp: spec.hp,
      maxHp: spec.maxHp,
      ap: spec.ap,
      maxAp: spec.maxAp,
      move: spec.move,
      moveRange: spec.moveRange,
      power: spec.power,
      armor: spec.armor,
      mirrorRange: spec.mirrorRange,
      abilityKey: spec.abilityKey || id,
      abilityName: spec.abilityName || 'Ability',
      abilityRange: spec.abilityRange,
      desc: spec.description || '',
      description: spec.description || ''
    };
  }

  function getRogueSpeedConfig(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var isBoss = (id >= 9 && (id % 3 === 0 || id === 50 || id === 100));
    if (id <= 8) {
      return { speed: 1, surgeEvery: 0, label: '1 tile / step' };
    }
    if (isBoss) {
      if (id === 9) return { speed: 1, surgeEvery: 2, label: 'Boss · 1–2 / step' };
      if (id <= 18) return { speed: 2, surgeEvery: 0, label: 'Boss · 2 / step' };
      if (id <= 27) return { speed: 2, surgeEvery: 3, label: 'Boss · 2 (+1/3) / step' };
      if (id <= 42) return { speed: 2, surgeEvery: 2, label: 'Apex · 2–3 / step' };
      if (id <= 49) return { speed: 3, surgeEvery: 3, label: 'Apex · 3 (+1/3) / step' };
      if (id <= 64) return { speed: 3, surgeEvery: 2, label: 'Overlord · 3–4 / step' };
      if (id <= 84) return { speed: 4, surgeEvery: 3, label: 'Dread · 4 (+1/3) / step' };
      if (id < 100) return { speed: 4, surgeEvery: 2, label: 'Dread · 4–5 / step' };
      return { speed: 4, surgeEvery: 1, label: 'Eternity · 5 / step' };
    }
    if (id <= 13) {
      return { speed: 1, surgeEvery: 3, label: '1 (+1/3) / step' };
    }
    if (id <= 21) {
      return { speed: 1, surgeEvery: 2, label: '1–2 tiles / step' };
    }
    if (id <= 29) {
      return { speed: 2, surgeEvery: 0, label: '2 tiles / step' };
    }
    if (id <= 35) {
      return { speed: 2, surgeEvery: 3, label: '2 (+1/3) / step' };
    }
    if (id <= 44) {
      return { speed: 2, surgeEvery: 2, label: '2–3 tiles / step' };
    }
    if (id <= 50) {
      return { speed: 3, surgeEvery: 0, label: '3 tiles / step' };
    }
    if (id <= 64) {
      return { speed: 3, surgeEvery: 3, label: '3 (+1/3) / step' };
    }
    if (id <= 69) {
      return { speed: 3, surgeEvery: 2, label: '3–4 tiles / step' };
    }
    if (id <= 89) {
      return { speed: 4, surgeEvery: 0, label: '4 tiles / step' };
    }
    if (id <= 99) {
      return { speed: 4, surgeEvery: 3, label: '4 (+1/3) / step' };
    }
    return { speed: 4, surgeEvery: 2, label: 'Horizon · 4–5 / step' };
  }

  function makeRogueVillain(col, row, facing, opts) {
    var cfg = opts || {};
    var spd = typeof cfg.speed === 'number' ? Math.max(1, cfg.speed) : 1;
    var surgeEvery = typeof cfg.surgeEvery === 'number' ? Math.max(0, cfg.surgeEvery) : 0;
    return {
      id: cfg.id || 'rogue',
      type: 'rogue',
      name: cfg.name || 'Shadow Rogue',
      isVillain: true,
      col: col,
      row: row,
      hp: 18,
      maxHp: 18,
      facing: facing !== undefined ? facing : 3,
      speed: spd,
      surgeEvery: surgeEvery,
      stepCounter: 0,
      frozenSteps: 0,
      sunBlinded: false,
      banished: false,
      nextStep: null,
      distToWarrior: 0
    };
  }

  function getPlayerPerformanceProfile(perfOverride) {
    if (perfOverride && typeof perfOverride === 'object') {
      var ovOffset = typeof perfOverride.perfOffset === 'number'
        ? Math.max(-1, Math.min(1, Math.round(perfOverride.perfOffset)))
        : (typeof perfOverride.skillScore === 'number' ? (perfOverride.skillScore >= 0.9 ? 1 : (perfOverride.skillScore <= -0.6 ? -1 : 0)) : 0);
      return Object.assign({
        skillScore: ovOffset,
        perfOffset: ovOffset,
        tier: ovOffset >= 1 ? 'master' : (ovOffset <= -1 ? 'assisted' : 'balanced'),
        label: ovOffset >= 1 ? 'Ascendant' : (ovOffset <= -1 ? 'Merciful' : 'Balanced'),
        avgStars: ovOffset >= 1 ? 2.9 : (ovOffset <= -1 ? 1.3 : 2.0),
        winStreak: ovOffset >= 1 ? 4 : 0,
        failStreak: ovOffset <= -1 ? 2 : 0
      }, perfOverride, { perfOffset: ovOffset });
    }
    var prog = window.GAME && window.GAME.Progress;
    if (prog && typeof prog.getPerformanceProfile === 'function') {
      return prog.getPerformanceProfile();
    }
    return {
      skillScore: 0,
      perfOffset: 0,
      tier: 'balanced',
      label: 'Balanced',
      avgStars: 2.0,
      winStreak: 0,
      failStreak: 0
    };
  }

  function getDifficultyCurveConfig(levelId, perfOverride) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var perf = getPlayerPerformanceProfile(perfOverride);
    var perfOffset = perf.perfOffset || 0;
    var curated = CURATED_CHAPTER_SPECS[id] || null;
    var gridN = (curated && curated.gridSize) ? curated.gridSize : (id <= 30 ? 8 : (id <= 35 ? 10 : (id <= 79 ? 12 : 14)));
    var bossMgr = window.GAME && window.GAME.BossManager;
    var isGrandBoss = bossMgr && typeof bossMgr.isBossLevel === 'function'
      ? bossMgr.isBossLevel(id)
      : (id >= 10 && id % 10 === 0);
    var isBossTrial = curated ? curated.isBoss : (id >= 9 && (id % 3 === 0 || id === 50 || id === 100));

    // Smooth Gargoyle curve: scales smoothly across Lv 1..100+ and adapts (-1..+1) to player performance
    var maxGargCap = gridN >= 14 ? 11 : (gridN >= 10 ? 9 : 6);
    var tier = Math.floor((id - 9) / 3) + 1;
    var baseGargs = id <= 8
      ? (LEVELS[id] && LEVELS[id].gargoyles ? LEVELS[id].gargoyles.length : 3)
      : (curated ? curated.gargs : (isBossTrial ? Math.min(maxGargCap, 6 + (tier >= 6 ? 2 : 0) + (gridN >= 14 ? 2 : 0)) : Math.min(maxGargCap, 3 + Math.floor((id - 8) / 4))));
    var minGargFloor = id >= 80 ? 5 : (id >= 36 ? 4 : 3);
    var gargTarget = id <= 8
      ? baseGargs
      : Math.max(minGargFloor, Math.min(maxGargCap, baseGargs + perfOffset));

    // Smooth Shadow Rogue count curve (1 -> 2 -> 3 -> 4 across Lv 1..100 + performance offset)
    var baseRogues = 1;
    if (id >= 75) baseRogues = 4;
    else if (id >= 40) baseRogues = 3;
    else if (id >= 22 || id === 20 || id === 30) baseRogues = 2;

    var maxRogueCap = (gridN >= 14 || id >= 75) ? 4 : 3;
    var rogueCount = id <= 8
      ? 1
      : Math.max(1, Math.min(maxRogueCap, baseRogues + (perfOffset > 0 && id >= 12 ? 1 : (perfOffset < 0 && !isGrandBoss && id < 45 ? -1 : 0))));

    // On Grand Boss levels (every 10 levels), guarantee boss HP from BossManager
    var bossBp = (isGrandBoss && bossMgr && typeof bossMgr.getBossBlueprint === 'function')
      ? bossMgr.getBossBlueprint(id)
      : null;
    var baseBossHp = (curated && typeof curated.bossHp === 'number')
      ? curated.bossHp
      : (isBossTrial && id >= 31 ? (id >= 80 ? 5 : (id >= 60 ? 4 : (id >= 42 ? 3 : 2))) : 1);
    var bossHp = bossBp ? Math.max(baseBossHp, bossBp.maxHp) : baseBossHp;

    // Sunbeam bounce complexity curve (3 -> 8 bounces across Lv 1..100, dynamically tuned by perfOffset)
    var baseBounces = curated
      ? curated.bounces
      : Math.min(8, 3 + Math.floor(tier / 2) + (isBossTrial ? 1 : 0));
    var bounceTarget = id <= 8
      ? 3
      : Math.max(3, Math.min(8, baseBounces + (perfOffset > 0 && id >= 20 ? 1 : (perfOffset < 0 && baseBounces > 3 ? -1 : 0))));

    // Level-specific dynamic modifier scaling across 100 levels
    var rotatingCount = id >= 55 ? 2 : (id >= 12 ? 1 : 0);
    if (perfOffset > 0 && id >= 35 && rotatingCount < 2) rotatingCount += 1;
    var rotatingInterval = id >= 30 ? 2 : 3;

    var platformCount = id >= 70 ? 2 : (id >= 20 ? 1 : 0);
    var platformInterval = id >= 55 ? 1 : 2;

    var shiftingCount = id >= 70 ? 2 : (id >= 28 ? 1 : 0);
    var shiftingInterval = 2;

    return {
      levelId: id,
      gridSize: gridN,
      isBossTrial: isBossTrial,
      isGrandBoss: isGrandBoss,
      bossBlueprint: bossBp,
      bossHp: bossHp,
      bounceTarget: bounceTarget,
      gargoyleCount: gargTarget,
      rogueCount: rogueCount,
      perfOffset: perfOffset,
      perfTier: perf.tier,
      perfLabel: perf.label,
      modifierProfile: {
        rotatingCount: rotatingCount,
        rotatingInterval: rotatingInterval,
        platformCount: platformCount,
        platformInterval: platformInterval,
        shiftingCount: shiftingCount,
        shiftingInterval: shiftingInterval
      }
    };
  }

  function makeAstralAid(charges) {
    var count = charges !== undefined ? charges : 1;
    return {
      charges: count,
      maxCharges: count,
      freezeSteps: 2
    };
  }

  function makeGargoyle(id, col, row, facing, opts) {
    var cfg = opts || {};
    var isBoss = !!cfg.isBoss;
    var bossHp = typeof cfg.bossHp === 'number' ? Math.max(1, cfg.bossHp) : (isBoss ? 2 : 1);
    return {
      id: id,
      type: 'gargoyle',
      name: cfg.name || (isBoss ? 'Armored Boss Gargoyle' : 'Stone Gargoyle'),
      col: col,
      row: row,
      facing: facing !== undefined ? facing : 2,
      hp: 9,
      maxHp: 9,
      isBoss: isBoss,
      bossHp: bossHp,
      bossMaxHp: bossHp,
      armor: isBoss ? 6 : 3,
      power: isBoss ? 5 : 3,
      move: 2,
      moveRange: 2,
      state: isBoss && bossHp > 1 ? 'armored' : 'sleeping',
      sleeping: true,
      awakened: false,
      sunstruck: false,
      defeated: false,
      defeatMode: null
    };
  }

  function deepClone(obj) {
    return JSON.parse(JSON.stringify(obj));
  }

  // ============================================================================
  // LEVEL 1 — THE SUNDIAL COURTYARD
  // Closely echoes the Master Style Reference Image:
  // - 4 corner fire braziers at (0,0), (7,0), (7,7), (0,7)
  // - Lush perimeter chartreuse moss cushions + warm golden sandstone center courtyard
  // - 6 diamond brass prism mirrors bouncing an X-crossing golden sunbeam on Frame 1
  // - Warrior (1,3), Mage (2,6), Rogue (4,6) on cyan-outlined tiles
  // - 3 Sleeping Stone Gargoyles at (3,1), (6,4), (6,5) on magenta-outlined tiles
  // - Puzzle: Slide Row 3 East (+1) & Column 6 North (-1), then turn Mirrors m5 & m6
  //   so ONE continuous sunbeam chain pierces all 3 Gargoyles simultaneously!
  // ============================================================================
  var LEVEL_1 = {
    id: 1,
    name: 'The Sundial Courtyard',
    title: 'The Sundial Courtyard',
    goal: 'Shatter all 3 Gargoyles before Rogue strikes',
    subtitle: 'Shatter all 3 Gargoyles before the Shadow Rogue ambushes your Knight',
    objective: 'Click Brass Gear Cranks and Prism Mirrors to sweep the golden sunbeam across all 3 Gargoyles (each shatters permanently on contact!) before the Shadow Rogue catches your Warrior. Summon Mage: Astral Aid [F] to freeze the Rogue for 2 steps!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: false,
    requireWaterLock: false,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 2], [0, 3], [0, 4], [0, 6],
        [1, 1], [1, 2], [1, 6],
        [2, 0],
        [5, 6], [5, 7],
        [6, 2], [6, 6],
        [7, 2], [7, 3], [7, 6]
      ],
      [
        { col: 2, row: 6, isExit: true }
      ]
    ),
    heroes: [
      makeHero('warrior', 3, 6, 1)
    ],
    rogue: makeRogueVillain(5, 5, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 3, 1, 2),
      makeGargoyle('g2', 6, 4, 3),
      makeGargoyle('g3', 6, 5, 3)
    ],
    emitters: [
      { id: 'e1', col: 2, row: 7, dir: 0, active: true, blocksTile: true, label: 'Sundial South Emitter' }
    ],
    mirrors: [
      { id: 'm1', col: 2, row: 3, rot: 0, movable: true, rotatable: true },
      { id: 'm2', col: 4, row: 3, rot: 1, movable: true, rotatable: true },
      { id: 'm3', col: 4, row: 5, rot: 0, movable: true, rotatable: true },
      { id: 'm4', col: 1, row: 5, rot: 1, movable: true, rotatable: true },
      { id: 'm5', col: 2, row: 1, rot: 1, movable: true, rotatable: true },
      { id: 'm6', col: 6, row: 2, rot: 0, movable: true, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_row3',
        axis: 'row',
        index: 3,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'W',
        knobCol: 0,
        knobRow: 3,
        label: 'Courtyard Row 3 Gear'
      },
      {
        id: 'gear_col6',
        axis: 'col',
        index: 6,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: -1,
        knobSide: 'S',
        knobCol: 6,
        knobRow: 7,
        label: 'East Flank Col 6 Gear'
      }
    ],
    sluiceGates: [],
    waterLock: null,
    pendulum: null,
    ferry: null,
    exit: {
      col: 2,
      row: 6,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: false
    }
  };

  // ============================================================================
  // LEVEL 2 — THE WATERWHEEL AQUEDUCT
  // Top-right & right-flank wooden paddle-waterwheels feed live sparkling turquoise
  // sky-water into two upstream headwater intake channels right up to closed Bronze
  // Sluice Gates on Frame 1:
  // - North Headwater Intake: (5,0) -> (5,1) -> (4,1) held back by sg_north (3,1).
  //   Opening sg_north rushes water West across (3,1)->(0,1), washing g1 (1,1) off
  //   the West mossy cliff!
  // - East Headwater Intake:  (6,0) -> (6,1) -> (6,2) held back by sg_east (6,3).
  //   Opening sg_east + sliding Row 4 gear +1 East aligns channel (5,4)->(6,4),
  //   spinning the Sanctuary Waterwheel Lock at (6,5) (powering Prism Turret m1 at 3,3),
  //   and washing g2 (6,6) off the South cliff!
  // - Mage turns Mirror m2 (3,6) so the powered turret beam shatters g3 (1,6)!
  // ============================================================================
  var LEVEL_2_OVERRIDES = [
    // North Aqueduct: live headwater intake (5,0)->(5,1)->(4,1) + downstream (3,1)->(0,1) West (3)
    { col: 5, row: 0, type: 'channel', flowDir: 2, channelAxis: 'col', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_north' },
    { col: 5, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_north' },
    { col: 4, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_north' },
    { col: 3, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row' },
    { col: 2, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row' },
    { col: 1, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row' },
    { col: 0, row: 1, type: 'channel', flowDir: 3, channelAxis: 'row' },

    // East Aqueduct: live headwater intake (6,0)->(6,1)->(6,2) + downstream (6,3)->(6,7) South (2),
    // interrupted at Row 4 by slidable sandstone bridge until gear_row4 shifts +1 East
    { col: 6, row: 0, type: 'channel', flowDir: 2, channelAxis: 'col', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_east' },
    { col: 6, row: 1, type: 'channel', flowDir: 2, channelAxis: 'col', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_east' },
    { col: 6, row: 2, type: 'channel', flowDir: 2, channelAxis: 'col', headwater: true, intake: true, alwaysWet: true, upstream: true, sluiceId: 'sg_east' },
    { col: 6, row: 3, type: 'channel', flowDir: 2, channelAxis: 'col' },
    { col: 5, row: 4, type: 'channel', flowDir: 2, channelAxis: 'col' },
    { col: 6, row: 4, type: 'bridge', blocksWater: true },
    { col: 6, row: 5, type: 'channel', flowDir: 2, channelAxis: 'col', isWaterLock: true },
    { col: 6, row: 6, type: 'channel', flowDir: 2, channelAxis: 'col' },
    { col: 6, row: 7, type: 'channel', flowDir: 2, channelAxis: 'col' },

    // Sanctuary Exit
    { col: 2, row: 7, isExit: true }
  ];

  var LEVEL_2 = {
    id: 2,
    name: 'The Waterwheel Aqueduct',
    title: 'The Waterwheel Aqueduct',
    goal: 'Wash 2 Gargoyles & sun-shatter the 3rd',
    subtitle: 'Wash 2 Gargoyles off cliffs, spin the Waterwheel Lock & beam the 3rd',
    objective: 'Open both bronze sluice gates and slide Row 4 to sweep 2 Gargoyles off mossy cliffs and power the Prism Turret, then sun-shatter the 3rd Gargoyle before the Shadow Rogue reaches you!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: false,
    requireWaterLock: true,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 2], [0, 6],
        [1, 0], [2, 0], [3, 0], [4, 0],
        [4, 7], [5, 7],
        [7, 1], [7, 2], [7, 5], [7, 6]
      ],
      LEVEL_2_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 1, 4, 1)
    ],
    rogue: makeRogueVillain(4, 4, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 1, 1, 1),
      makeGargoyle('g2', 6, 6, 0),
      makeGargoyle('g3', 1, 6, 1)
    ],
    emitters: [
      { id: 'e1', col: 0, row: 5, dir: 0, active: true, blocksTile: true, label: 'West Sun-Crystal Emitter' }
    ],
    mirrors: [
      { id: 'm0', col: 0, row: 3, rot: 0, movable: false, rotatable: true },
      { id: 'm1', col: 3, row: 3, rot: 1, movable: false, rotatable: true, turretWaterPowered: true, powered: false },
      { id: 'm2', col: 3, row: 6, rot: 1, movable: false, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_row4',
        axis: 'row',
        index: 4,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: 1,
        slidesTiles: true,
        knobSide: 'W',
        knobCol: 0,
        knobRow: 4,
        label: 'Aqueduct Bridge Row 4 Gear'
      }
    ],
    headwaterCells: [
      { col: 5, row: 0, flowDir: 2, dir: 2, sluiceId: 'sg_north' },
      { col: 5, row: 1, flowDir: 3, dir: 3, sluiceId: 'sg_north' },
      { col: 4, row: 1, flowDir: 3, dir: 3, sluiceId: 'sg_north' },
      { col: 6, row: 0, flowDir: 2, dir: 2, sluiceId: 'sg_east' },
      { col: 6, row: 1, flowDir: 2, dir: 2, sluiceId: 'sg_east' },
      { col: 6, row: 2, flowDir: 2, dir: 2, sluiceId: 'sg_east' }
    ],
    intakeChannels: [
      { col: 5, row: 0, flowDir: 2, dir: 2, sluiceId: 'sg_north' },
      { col: 5, row: 1, flowDir: 3, dir: 3, sluiceId: 'sg_north' },
      { col: 4, row: 1, flowDir: 3, dir: 3, sluiceId: 'sg_north' },
      { col: 6, row: 0, flowDir: 2, dir: 2, sluiceId: 'sg_east' },
      { col: 6, row: 1, flowDir: 2, dir: 2, sluiceId: 'sg_east' },
      { col: 6, row: 2, flowDir: 2, dir: 2, sluiceId: 'sg_east' }
    ],
    sluiceGates: [
      {
        id: 'sg_north',
        col: 3,
        row: 1,
        open: false,
        flowDir: 3,
        intakeStart: { col: 5, row: 0, flowDir: 2 },
        intakeCells: [
          { col: 5, row: 0, flowDir: 2 },
          { col: 5, row: 1, flowDir: 3 },
          { col: 4, row: 1, flowDir: 3 }
        ],
        label: 'North Waterwheel Sluice'
      },
      {
        id: 'sg_east',
        col: 6,
        row: 3,
        open: false,
        flowDir: 2,
        intakeStart: { col: 6, row: 0, flowDir: 2 },
        intakeCells: [
          { col: 6, row: 0, flowDir: 2 },
          { col: 6, row: 1, flowDir: 2 },
          { col: 6, row: 2, flowDir: 2 }
        ],
        label: 'East Waterwheel Sluice'
      }
    ],
    waterLock: {
      id: 'lock_main',
      col: 6,
      row: 5,
      active: false,
      powersMirrorId: 'm1',
      label: 'Sanctuary Waterwheel Lock'
    },
    pendulum: null,
    ferry: null,
    exit: {
      col: 2,
      row: 7,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: true
    }
  };

  // ============================================================================
  // LEVEL 3 — THE CLOCKWORK BELL-HAMMER
  // Recessed bronze conveyor rollers + overhead Bronze Clockwork Pendulum sweeping
  // across rows 3..4 every 2 turns between carved sandstone arch pillars at (0,3.5)
  // and (7,3.5).
  // - Mage cranks Col 4 South (+1) to push g1 (4,2)->(4,3) into the Pendulum lane.
  // - Rogue cranks Row 6 East (+1) to clear Col 1 for the sunbeam & align g2 at (6,6).
  // - Warrior bashes g2 North onto the spinning Bronze Roller at (6,5), which feeds g2
  //   into (6,4) at End Turn 1!
  // - Mage turns Mirror m3 (1,1) to bounce sunbeam through m4 (5,1) into g3 (5,2),
  //   then End Turn 2's Pendulum sweep punts g1 & g2 off the island!
  // ============================================================================
  var LEVEL_3_OVERRIDES = [
    // South-East feeder roller (row 5 does NOT slide) carrying g2 North into (6,4)
    { col: 6, row: 5, type: 'roller', rollerDir: 0, dir: 0 },
    // Center bronze conveyor lanes in the Pendulum corridor (leaving (4,3) & (6,4) landing pads stationary)
    { col: 2, row: 3, type: 'roller', rollerDir: 1, dir: 1 },
    { col: 3, row: 3, type: 'roller', rollerDir: 1, dir: 1 },
    { col: 2, row: 4, type: 'roller', rollerDir: 3, dir: 3 },
    { col: 3, row: 4, type: 'roller', rollerDir: 3, dir: 3 },
    // Sanctuary Exit on dry South terrace
    { col: 2, row: 5, isExit: true }
  ];

  var LEVEL_3 = {
    id: 3,
    isBossTrial: true,
    bossTitle: 'Apex Boss Trial I · Bell-Hammer Gauntlet',
    name: 'The Clockwork Bell-Hammer',
    title: 'The Clockwork Bell-Hammer',
    goal: '🔥 BOSS TRIAL · Feed 2 Gargoyles to Pendulum & beam the 3rd',
    subtitle: 'Apex Boss Trial · Feed 2 Gargoyles into the Bell-Hammer & sun-shatter the 3rd',
    objective: 'Slide gear-rows and Shield-Bash onto bronze conveyor rollers to feed 2 Gargoyles into the swinging Bronze Bell-Hammer, then sun-shatter the 3rd Gargoyle while outmaneuvering the Shadow Rogue!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: false,
    requireWaterLock: false,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 1], [0, 2], [0, 5],
        [3, 7], [4, 7],
        [6, 0], [6, 1],
        [7, 1], [7, 2], [7, 5]
      ],
      LEVEL_3_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 5, 7, 3)
    ],
    rogue: makeRogueVillain(2, 7, 1),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 4, 2, 2),
      makeGargoyle('g2', 5, 6, 0),
      makeGargoyle('g3', 5, 2, 3)
    ],
    emitters: [
      { id: 'e1', col: 1, row: 7, dir: 0, active: true, blocksTile: true, label: 'Bell-Court South Emitter' }
    ],
    mirrors: [
      { id: 'm1', col: 1, row: 6, rot: 0, movable: true, rotatable: true },
      { id: 'm2', col: 3, row: 6, rot: 1, movable: true, rotatable: true },
      { id: 'm3', col: 1, row: 1, rot: 1, movable: true, rotatable: true },
      { id: 'm4', col: 5, row: 1, rot: 1, movable: true, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_col4',
        axis: 'col',
        index: 4,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'N',
        knobCol: 4,
        knobRow: 0,
        label: 'North Arch Col 4 Gear'
      },
      {
        id: 'gear_row6',
        axis: 'row',
        index: 6,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'W',
        knobCol: 0,
        knobRow: 6,
        label: 'South Terrace Row 6 Gear'
      }
    ],
    sluiceGates: [],
    waterLock: null,
    pendulum: {
      id: 'bell_pendulum',
      rows: [3, 4],
      sweepRows: [3, 4],
      minRow: 3,
      maxRow: 4,
      pillarWest: { col: 0, row: 3.5 },
      pillarEast: { col: 7, row: 3.5 },
      periodTurns: 2,
      direction: 1,
      heroPushDamage: 4,
      label: 'Bronze Clockwork Bell-Hammer'
    },
    ferry: null,
    exit: {
      col: 2,
      row: 5,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: false
    }
  };

  // ============================================================================
  // LEVEL 4 — THE TWIN-COG SKY SPLIT
  // North (rows 0..2) & South (rows 5..7) sunlit sandstone-and-moss halves split by
  // a 2-tile Sky Chasm (rows 3..4) over cumulus clouds, bridged by a movable 2x2
  // Bronze-Gear Ferry Platform (rows 3..4, slidable col 0..6).
  // - Crank South gear_row6 East (+1) & rotate Mirror m5 on the South Island.
  // - Board Warrior, Mage & Rogue onto the 2x2 Ferry and glide East across the clouds.
  // - Disembark onto the North Island and crank opposing gear_row2 West (-1) to complete
  //   a 5-mirror, 3-chasm-crossing golden sunbeam circuit shattering all 4 Gargoyles
  //   simultaneously, then gather all 3 Heroes at the North Sanctuary Exit!
  // ============================================================================
  var LEVEL_4_OVERRIDES = [];
  for (var chasmCol = 0; chasmCol < 8; chasmCol++) {
    LEVEL_4_OVERRIDES.push({ col: chasmCol, row: 3, type: 'chasm' });
    LEVEL_4_OVERRIDES.push({ col: chasmCol, row: 4, type: 'chasm' });
  }
  LEVEL_4_OVERRIDES.push({ col: 4, row: 0, isExit: true });

  var LEVEL_4 = {
    id: 4,
    name: 'The Twin-Cog Sky Split',
    title: 'The Twin-Cog Sky Split',
    goal: 'Shatter all 4 Gargoyles across the Sky Chasm',
    subtitle: 'Align the cross-chasm sunbeam to shatter all 4 Gargoyles',
    objective: 'Crank opposing gear-rows on the South and North sky-islands and turn Prism Mirror m5 to unleash a blazing cross-chasm sunbeam that shatters all 4 Gargoyles before the Shadow Rogue strikes!',
    parTurns: 3,
    maxParTurns: 3,
    parSteps: 3,
    simultaneousBeam: false,
    requireWaterLock: false,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        // North half perimeter moss
        [0, 1], [0, 2], [1, 0], [6, 0], [7, 1],
        // South half perimeter moss
        [0, 6], [1, 7], [2, 7], [6, 7], [7, 5], [7, 6]
      ],
      LEVEL_4_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 1, 6, 1)
    ],
    rogue: makeRogueVillain(4, 5, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 3, 2, 2),
      makeGargoyle('g2', 4, 2, 2),
      makeGargoyle('g3', 4, 6, 0),
      makeGargoyle('g4', 6, 1, 2)
    ],
    emitters: [
      { id: 'e1', col: 0, row: 5, dir: 1, active: true, blocksTile: true, label: 'South Sky-Bridge Emitter' }
    ],
    mirrors: [
      { id: 'm1', col: 1, row: 5, rot: 0, movable: false, rotatable: true },
      { id: 'm2', col: 2, row: 2, rot: 0, movable: true, rotatable: true },
      { id: 'm3', col: 5, row: 2, rot: 1, movable: true, rotatable: true },
      { id: 'm4', col: 3, row: 6, rot: 1, movable: true, rotatable: true },
      { id: 'm5', col: 5, row: 6, rot: 1, movable: true, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_row6',
        axis: 'row',
        index: 6,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'W',
        knobCol: 0,
        knobRow: 6,
        label: 'South Island Row 6 Gear'
      },
      {
        id: 'gear_row2',
        axis: 'row',
        index: 2,
        offset: 0,
        minOffset: -1,
        maxOffset: 1,
        stepDir: -1,
        knobSide: 'E',
        knobCol: 7,
        knobRow: 2,
        label: 'North Island Opposing Row 2 Gear'
      }
    ],
    sluiceGates: [],
    waterLock: null,
    pendulum: null,
    ferry: {
      id: 'sky_ferry',
      col: 2,
      row: 3,
      rows: [3, 4],
      width: 2,
      height: 2,
      minCol: 0,
      maxCol: 6,
      stepDir: 1,
      leverOffset: { dc: 0, dr: 0 },
      label: '2x2 Bronze-Gear Sky Ferry'
    },
    exit: {
      col: 4,
      row: 0,
      zone: [
        { col: 3, row: 0 },
        { col: 4, row: 0 },
        { col: 5, row: 0 }
      ],
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireAllHeroesNorth: false,
      requireWaterLock: false
    }
  };

  // ============================================================================
  // LEVEL 5 — THE OBSIDIAN PILLARS
  // Twin Sun-Crystal Emitters & 4 Carved Sun-Obelisk Pillars casting sharp shadows!
  // Simultaneous mode: both beam circuits must bathe all 4 Gargoyles together.
  // ============================================================================
  var LEVEL_5_OVERRIDES = [
    { col: 6, row: 1, type: 'pillar', blocksBeam: true, walkable: false },
    { col: 3, row: 2, type: 'pillar', blocksBeam: true, walkable: false },
    { col: 2, row: 5, type: 'pillar', blocksBeam: true, walkable: false },
    { col: 6, row: 5, type: 'pillar', blocksBeam: true, walkable: false }
  ];

  var LEVEL_5 = {
    id: 5,
    name: 'The Obsidian Pillars',
    title: 'The Obsidian Pillars',
    goal: 'Route twin sunbeams past Pillars to shatter all 4 simultaneously',
    subtitle: 'Twin emitters & light-blocking stone pillars demand simultaneous alignment',
    objective: 'Turn Prism Mirrors m1, m4, m5 and crank Row 4 Gear East so both golden sunbeams bypass the carved Obelisk Pillars and shatter all 4 Gargoyles in one blinding flash!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: true,
    requireWaterLock: false,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 2], [0, 3], [1, 0], [5, 0], [7, 1], [7, 3], [1, 7], [5, 7]
      ],
      LEVEL_5_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 1, 6, 1)
    ],
    rogue: makeRogueVillain(6, 6, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 2, 3, 0),
      makeGargoyle('g2', 6, 3, 2),
      makeGargoyle('g3', 3, 5, 1),
      makeGargoyle('g4', 3, 4, 3)
    ],
    emitters: [
      { id: 'e1', col: 0, row: 1, dir: 1, active: true, blocksTile: true, label: 'West Sun-Crystal' },
      { id: 'e2', col: 7, row: 2, dir: 3, active: true, blocksTile: true, label: 'East Sun-Crystal' }
    ],
    mirrors: [
      { id: 'm1', col: 2, row: 1, rot: 0, movable: true, rotatable: true },
      { id: 'm2', col: 1, row: 4, rot: 1, movable: true, rotatable: true },
      { id: 'm3', col: 6, row: 4, rot: 0, movable: false, rotatable: true },
      { id: 'm4', col: 5, row: 2, rot: 1, movable: true, rotatable: true },
      { id: 'm5', col: 5, row: 5, rot: 1, movable: true, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_row4',
        axis: 'row',
        index: 4,
        offset: 0,
        minOffset: 0,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'W',
        knobCol: 0,
        knobRow: 4,
        label: 'Row 4 Mirror-Track Gear'
      }
    ],
    sluiceGates: [],
    waterLock: null,
    pendulum: null,
    ferry: null,
    exit: {
      col: 4,
      row: 0,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: false
    }
  };

  // ============================================================================
  // LEVEL 6 — THE TWIN-SLUICE VORTEX
  // Dual North & East Aqueduct Floodgates, Waterwheel Lock & Water-Powered Turret!
  // Open both gates to wash g1 & g2 off the cliffs, power m1, then turn m1 & m3!
  // ============================================================================
  var LEVEL_6_OVERRIDES = [
    // North-South West Cliff Aqueduct (col 1)
    { col: 1, row: 0, type: 'channel', channelAxis: 'col', flowDir: 2, headwater: true },
    { col: 1, row: 1, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 2, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 3, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 4, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 5, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 6, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 1, row: 7, type: 'channel', channelAxis: 'col', flowDir: 2 },
    // East-to-North L-Bend Waterwheel Aqueduct
    { col: 7, row: 2, type: 'channel', channelAxis: 'row', flowDir: 3, headwater: true },
    { col: 6, row: 2, type: 'channel', channelAxis: 'row', flowDir: 3 },
    { col: 5, row: 2, type: 'channel', channelAxis: 'row', flowDir: 3 },
    { col: 4, row: 2, type: 'channel', channelAxis: 'row', flowDir: 3, isWaterLock: true },
    { col: 3, row: 2, type: 'channel', channelAxis: 'col', flowDir: 0 },
    { col: 3, row: 1, type: 'channel', channelAxis: 'col', flowDir: 0 },
    { col: 3, row: 0, type: 'channel', channelAxis: 'col', flowDir: 0 },
    // Tactical Bronze Rollers
    { col: 4, row: 4, type: 'roller', rollerDir: 0, dir: 0 }
  ];

  var LEVEL_6 = {
    id: 6,
    isBossTrial: true,
    bossTitle: 'Apex Boss Trial II · Floodgate Vortex',
    name: 'The Twin-Sluice Vortex',
    title: 'The Twin-Sluice Vortex',
    goal: '🔥 BOSS TRIAL · Freeze Rogue [F], unleash both Sluices & power Turret',
    subtitle: 'Apex Boss Trial · Summon Astral Aid, open twin floodgates & align the powered sunbeam',
    objective: 'Summon Mage Astral Aid [F], open both Sluice Gates to sweep g1 & g2 off the cliffs and spin the Waterwheel Lock, then rotate Prism Mirrors m1 & m3 to shatter g3 & g4!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: false,
    requireWaterLock: true,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 1], [0, 2], [2, 0], [5, 0], [6, 0], [6, 7], [5, 7], [7, 4]
      ],
      LEVEL_6_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 4, 6, 1)
    ],
    rogue: makeRogueVillain(7, 6, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 1, 4, 2),
      makeGargoyle('g2', 3, 1, 0),
      makeGargoyle('g3', 3, 3, 1),
      makeGargoyle('g4', 2, 6, 0)
    ],
    emitters: [
      { id: 'e1', col: 7, row: 5, dir: 3, active: true, blocksTile: true, label: 'East Bastion Emitter' }
    ],
    mirrors: [
      { id: 'm1', col: 5, row: 5, rot: 0, movable: false, rotatable: true, turretWaterPowered: true },
      { id: 'm2', col: 5, row: 3, rot: 1, movable: false, rotatable: true },
      { id: 'm3', col: 2, row: 3, rot: 1, movable: false, rotatable: true }
    ],
    gearRows: [],
    sluiceGates: [
      {
        id: 'sg_north',
        col: 1,
        row: 1,
        flowDir: 2,
        dir: 2,
        open: false,
        includeGateCell: false,
        upstreamCol: 1,
        upstreamRow: 0,
        upstreamDir: 2,
        label: 'West Aqueduct Sluice Gate'
      },
      {
        id: 'sg_east',
        col: 6,
        row: 2,
        flowDir: 3,
        dir: 3,
        open: false,
        includeGateCell: false,
        upstreamCol: 7,
        upstreamRow: 2,
        upstreamDir: 3,
        label: 'East Vortex Sluice Gate'
      }
    ],
    waterLock: { col: 4, row: 2, active: false },
    pendulum: null,
    ferry: null,
    exit: {
      col: 4,
      row: 0,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: true
    }
  };

  // ============================================================================
  // LEVEL 7 — THE PENDULUM SPLIT
  // Sky Chasm (rows 3..4, cols 1..7) + Mirror-Carrying 2x2 Ferry + Overhead
  // Bell-Hammer Pendulum (rows 1..2) + Bronze Conveyor Roller!
  // ============================================================================
  var LEVEL_7_OVERRIDES = [];
  for (var l7c = 1; l7c < 8; l7c++) {
    LEVEL_7_OVERRIDES.push({ col: l7c, row: 3, type: 'chasm' });
    LEVEL_7_OVERRIDES.push({ col: l7c, row: 4, type: 'chasm' });
  }
  LEVEL_7_OVERRIDES.push({ col: 2, row: 5, type: 'roller', rollerDir: 2, dir: 2 });

  var LEVEL_7 = {
    id: 7,
    name: 'The Pendulum Split',
    title: 'The Pendulum Split',
    goal: 'Glide Mirror m1 across the Chasm, trigger Pendulum & Bash Roller',
    subtitle: 'Carry a Prism Mirror aboard the 2x2 Sky Ferry above the clouds',
    objective: 'Freeze the close Rogue [F], crank Column 6 Gear into the North Pendulum, glide the Ferry East to bounce sunbeams across the clouds, Shield-Bash g4 onto the Roller & turn m4!',
    parTurns: 4,
    maxParTurns: 4,
    parSteps: 4,
    simultaneousBeam: false,
    requireWaterLock: false,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 1], [0, 2], [2, 1], [7, 1], [0, 6], [1, 7], [6, 7], [7, 5]
      ],
      LEVEL_7_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 4, 5, 3)
    ],
    rogue: makeRogueVillain(5, 6, 0),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 6, 0, 2),
      makeGargoyle('g2', 2, 0, 2),
      makeGargoyle('g3', 1, 5, 0),
      makeGargoyle('g4', 3, 5, 1)
    ],
    emitters: [
      { id: 'e1', col: 0, row: 3, dir: 1, active: true, blocksTile: true, label: 'West Chasm Pier Emitter' }
    ],
    mirrors: [
      { id: 'm_ferry', col: 3, row: 3, rot: 0, movable: true, rotatable: true },
      { id: 'm2', col: 4, row: 0, rot: 1, movable: false, rotatable: true },
      { id: 'm3', col: 1, row: 0, rot: 0, movable: false, rotatable: true },
      { id: 'm4', col: 1, row: 6, rot: 0, movable: false, rotatable: true }
    ],
    relays: [
      { col: 1, row: 3 },
      { col: 1, row: 4 },
      { col: 4, row: 3 }
    ],
    gearRows: [
      {
        id: 'gear_col6',
        axis: 'col',
        index: 6,
        offset: 0,
        minOffset: 0,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'N',
        knobCol: 6,
        knobRow: 0,
        label: 'North Column 6 Pendulum Gear'
      }
    ],
    sluiceGates: [],
    waterLock: null,
    pendulum: {
      id: 'bell_pendulum_north',
      rows: [1, 2],
      sweepRows: [1, 2],
      turnsUntilSweep: 1,
      period: 2,
      direction: 1,
      active: true
    },
    ferry: {
      id: 'sky_ferry_7',
      col: 2,
      row: 3,
      rows: [3, 4],
      width: 2,
      height: 2,
      minCol: 1,
      maxCol: 5,
      stepDir: 1,
      leverOffset: { dc: 0, dr: 0 },
      label: '2x2 Mirror Sky Ferry'
    },
    exit: {
      col: 4,
      row: 0,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: false
    }
  };

  // ============================================================================
  // LEVEL 8 — THE GRAND SUNDIAL FINALE
  // Dual Emitters + Aqueduct Sluice & Waterwheel Lock + Pillars + Gear Track +
  // Shield-Bash + Simultaneous Shatter of the remaining Obsidian Gargoyles!
  // ============================================================================
  var LEVEL_8_OVERRIDES = [
    // North-South Grand Aqueduct on col 2
    { col: 2, row: 0, type: 'channel', channelAxis: 'col', flowDir: 2, headwater: true },
    { col: 2, row: 1, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 2, row: 2, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 2, row: 3, type: 'channel', channelAxis: 'col', flowDir: 2, isWaterLock: true },
    { col: 2, row: 4, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 2, row: 5, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 2, row: 6, type: 'channel', channelAxis: 'col', flowDir: 2 },
    { col: 2, row: 7, type: 'channel', channelAxis: 'col', flowDir: 2 },
    // Carved Obsidian Obelisk Pillars
    { col: 4, row: 0, type: 'pillar', blocksBeam: true, walkable: false },
    { col: 4, row: 5, type: 'pillar', blocksBeam: true, walkable: false },
    { col: 5, row: 5, type: 'pillar', blocksBeam: true, walkable: false }
  ];

  var LEVEL_8 = {
    id: 8,
    name: 'The Grand Sundial Finale',
    title: 'The Grand Sundial Finale',
    goal: 'Unite Sluice, Waterwheel, Gear, Mirrors & Bash to purify the Sanctum',
    subtitle: 'Master every clockwork contraption in the ultimate Sanctum showdown',
    objective: 'Cast Astral Aid [F], open Sluice Gate sg_north to spin the Waterwheel & sweep g1, crank Row 1 East, align Mirrors m2 & m3, and Shield-Bash g4 into the simultaneous sunbeam!',
    parTurns: 5,
    maxParTurns: 5,
    parSteps: 5,
    simultaneousBeam: true,
    requireWaterLock: true,
    braziers: deepClone(CORNER_BRAZIERS),
    tiles: makeGrid(
      [
        [0, 2], [0, 5], [1, 0], [6, 0], [7, 2], [7, 4], [1, 7], [6, 7]
      ],
      LEVEL_8_OVERRIDES
    ),
    heroes: [
      makeHero('warrior', 1, 6, 0)
    ],
    rogue: makeRogueVillain(4, 6, 3),
    astralAid: makeAstralAid(1),
    gargoyles: [
      makeGargoyle('g1', 2, 5, 2),
      makeGargoyle('g2', 5, 2, 3),
      makeGargoyle('g3', 5, 4, 3),
      makeGargoyle('g4', 1, 5, 1)
    ],
    emitters: [
      { id: 'e1', col: 0, row: 1, dir: 1, active: true, blocksTile: true, label: 'Solar Dawn Crystal' },
      { id: 'e2', col: 7, row: 6, dir: 3, active: true, blocksTile: true, label: 'Solar Dusk Crystal' }
    ],
    mirrors: [
      { id: 'm1', col: 4, row: 1, rot: 1, movable: true, rotatable: true, turretWaterPowered: true },
      { id: 'm2', col: 3, row: 6, rot: 0, movable: false, rotatable: true },
      { id: 'm3', col: 3, row: 4, rot: 0, movable: false, rotatable: true }
    ],
    gearRows: [
      {
        id: 'gear_row1',
        axis: 'row',
        index: 1,
        offset: 0,
        minOffset: 0,
        maxOffset: 1,
        stepDir: 1,
        knobSide: 'E',
        knobCol: 7,
        knobRow: 1,
        label: 'Row 1 Solar Turret Gear'
      }
    ],
    sluiceGates: [
      {
        id: 'sg_north',
        col: 2,
        row: 1,
        flowDir: 2,
        dir: 2,
        open: false,
        includeGateCell: false,
        upstreamCol: 2,
        upstreamRow: 0,
        upstreamDir: 2,
        label: 'Grand Aqueduct Sluice Gate'
      }
    ],
    waterLock: { col: 2, row: 3, active: false },
    pendulum: null,
    ferry: null,
    exit: {
      col: 4,
      row: 0,
      unlocked: false,
      exitOnClear: true,
      requireAllHeroes: false,
      requireWaterLock: true
    }
  };

  var LEVELS = {
    1: LEVEL_1,
    2: LEVEL_2,
    3: LEVEL_3,
    4: LEVEL_4,
    5: LEVEL_5,
    6: LEVEL_6,
    7: LEVEL_7,
    8: LEVEL_8
  };

  // ============================================================================
  // DETERMINISTIC VERIFIED SOLUTIONS (Hunter-vs-Knight + Astral Aid Edition)
  // ============================================================================
  var LEVEL_SOLUTIONS = {
    1: [
      { type: 'astralAid', hint: 'Click Mage: Astral Aid [F] — summon the Mage in starlight to freeze the Shadow Rogue for 2 steps!' },
      { type: 'shiftGear', gearId: 'gear_row3', delta: 1, hint: 'Click the Row 3 Brass Gear Crank at (0, 3) — slide Row 3 East!' },
      { type: 'shiftGear', gearId: 'gear_col6', delta: -1, hint: 'Click the Column 6 Brass Gear Crank at (6, 7) — align Mirror m6 onto Row 1!' },
      { type: 'rotateMirror', mirrorId: 'm5', deltaRot: 1, hint: 'Click Prism Mirror m5 at (2, 1) — turn the sunbeam East to shatter Gargoyle g1!' },
      { type: 'rotateMirror', mirrorId: 'm6', deltaRot: 1, hint: 'Click Prism Mirror m6 at (6, 1) — aim South to shatter Gargoyles g2 & g3 and banish the Rogue!' }
    ],

    2: [
      { type: 'astralAid', hint: 'Click Mage: Astral Aid [F] — freeze the Shadow Rogue in starlight for 2 steps!' },
      { type: 'toggleSluice', sluiceId: 'sg_north', hint: 'Click the North Sluice Gate at (3, 1) — rush water West to wash Gargoyle g1 off the cliff!' },
      { type: 'toggleSluice', sluiceId: 'sg_east', hint: 'Click the East Sluice Gate at (6, 3) — open the East aqueduct headwater!' },
      { type: 'shiftGear', gearId: 'gear_row4', delta: 1, hint: 'Click the Row 4 Brass Gear Crank at (0, 4) — connect the aqueduct, power the Waterwheel Lock & wash g2 off!' },
      { type: 'rotateMirror', mirrorId: 'm2', deltaRot: 1, hint: 'Click Prism Mirror m2 at (3, 6) — aim the powered sunbeam West to shatter Gargoyle g3!' }
    ],

    3: [
      { type: 'shiftGear', gearId: 'gear_col4', delta: 1, hint: 'Click the Column 4 Brass Gear Crank at (4, 0) — slide Gargoyle g1 into the swinging Bell-Hammer!' },
      { type: 'shiftGear', gearId: 'gear_row6', delta: 1, hint: 'Click the Row 6 Brass Gear Crank at (0, 6) — clear Column 1 & slide Gargoyle g2 to (6, 6)!' },
      { type: 'bash', heroId: 'warrior', col: 6, row: 6, hint: 'Click Gargoyle g2 at (6, 6) — Warrior hops East (away from Rogue!) & Shield-Bashes g2 onto the Bronze Roller!' },
      { type: 'rotateMirror', mirrorId: 'm3', deltaRot: 1, hint: 'Click Prism Mirror m3 at (1, 1) — bounce the sunbeam into Gargoyle g3 to purify the Sanctuary!' }
    ],

    4: [
      { type: 'shiftGear', gearId: 'gear_row6', delta: 1, hint: 'Click the South Row 6 Brass Gear Crank at (0, 6) — align the South Island mirrors!' },
      { type: 'rotateMirror', mirrorId: 'm5', deltaRot: 1, hint: 'Click Prism Mirror m5 at (6, 6) — aim the South sunbeam North across the Sky Chasm!' },
      { type: 'shiftGear', gearId: 'gear_row2', delta: -1, hint: 'Click the North Row 2 Brass Gear Crank at (7, 2) — complete the 5-mirror chain & shatter all 4 Gargoyles!' }
    ],

    5: [
      { type: 'rotateMirror', mirrorId: 'm1', deltaRot: 1, hint: 'Click Prism Mirror m1 at (2, 1) — bend the West beam South through g1!' },
      { type: 'shiftGear', gearId: 'gear_row4', delta: 1, hint: 'Click the Row 4 Brass Gear Crank at (0, 4) — align m2 & slide g4 into the simultaneous sunbeam!' },
      { type: 'rotateMirror', mirrorId: 'm4', deltaRot: 1, hint: 'Click Prism Mirror m4 at (5, 2) — send the East beam South toward m5!' },
      { type: 'rotateMirror', mirrorId: 'm5', deltaRot: 1, hint: 'Click Prism Mirror m5 at (5, 5) — bend the beam West into g3 to shatter all 4 Gargoyles at once!' }
    ],

    6: [
      { type: 'astralAid', hint: 'Click Mage: Astral Aid [F] — freeze the close Shadow Rogue for 2 steps!' },
      { type: 'toggleSluice', sluiceId: 'sg_north', hint: 'Click West Sluice Gate at (1, 1) — flood the cliff channel and sweep g1 away!' },
      { type: 'toggleSluice', sluiceId: 'sg_east', hint: 'Click East Sluice Gate at (6, 2) — power Waterwheel Lock (4, 2) and sweep g2 North!' },
      { type: 'rotateMirror', mirrorId: 'm1', deltaRot: 1, hint: 'Click powered Mirror m1 at (5, 5) — turn the beam North into m2 to shatter g3!' },
      { type: 'rotateMirror', mirrorId: 'm3', deltaRot: 1, hint: 'Click Prism Mirror m3 at (2, 3) — aim South to shatter g4 and purify the Sanctuary!' }
    ],

    7: [
      { type: 'astralAid', hint: 'Click Mage: Astral Aid [F] — freeze the Shadow Rogue right behind you for 2 steps!' },
      { type: 'shiftGear', gearId: 'gear_col6', delta: 1, hint: 'Click Column 6 Gear Crank at (6, 0) — slide g1 into the swinging Bell-Hammer Pendulum!' },
      { type: 'moveFerry', targetCol: 3, hint: 'Click the Sky Ferry Lever — glide the 2x2 Ferry & Mirror m_ferry East to shatter g2 & g3!' },
      { type: 'bash', heroId: 'warrior', col: 3, row: 5, hint: 'Click Gargoyle g4 at (3, 5) — Warrior Shield-Bashes g4 onto Roller (2, 5) down to (2, 6)!' },
      { type: 'rotateMirror', mirrorId: 'm4', deltaRot: 1, hint: 'Click Prism Mirror m4 at (1, 6) — bounce the beam East into g4 to win!' }
    ],

    8: [
      { type: 'astralAid', hint: 'Click Mage: Astral Aid [F] — time-lock the Shadow Rogue before opening the floodgates!' },
      { type: 'toggleSluice', sluiceId: 'sg_north', hint: 'Click Grand Sluice Gate at (2, 1) — power Waterwheel Lock (2, 3) & wash g1 off the cliff!' },
      { type: 'shiftGear', gearId: 'gear_row1', delta: 1, hint: 'Click Row 1 Brass Gear Crank at (7, 1) — slide powered Mirror m1 East to light g2 & g3!' },
      { type: 'rotateMirror', mirrorId: 'm2', deltaRot: 1, hint: 'Click Mirror m2 at (3, 6) — bend the South sunbeam North toward m3!' },
      { type: 'rotateMirror', mirrorId: 'm3', deltaRot: 1, hint: 'Click Mirror m3 at (3, 4) — shoot West across the rushing aqueduct onto tile (1, 4)!' },
      { type: 'bash', heroId: 'warrior', col: 1, row: 5, hint: 'Click Gargoyle g4 at (1, 5) — Shield-Bash g4 North into the beam to shatter all remaining Gargoyles together!' }
    ]
  };

  // ============================================================================
  // UNLIMITED PROGRESSIVE PROCEDURAL SKY-ISLAND GENERATOR (LEVELS 9 .. ∞)
  // Generates deterministic, guaranteed-solvable clockwork puzzles with rising
  // difficulty: more mirrors, dual emitters, carved pillars, aqueduct locks,
  // sliding gear tracks, simultaneous shatters, and closer Shadow Rogue pressure!
  // ============================================================================
  var PROC_PREFIXES = [
    'Solaris', 'Astral', 'Chronos', 'Obsidian', 'Zenith',
    'Aether', 'Celestial', 'Pendulum', 'Sunken', 'radiant',
    'Vortex', 'Clockwork', 'Horizon', 'Sundial', 'Mirage', 'Apex'
  ];
  var PROC_NOUNS = [
    'Bastion', 'Citadel', 'Spire', 'Courtyard', 'Sanctuary',
    'Aqueduct', 'Observatory', 'Terrace', 'Reliquary', 'Vault',
    'Labyrinth', 'Gallery', 'Conduit', 'Beacon', 'Nexus', 'Atrium'
  ];

  function createRng(seed) {
    var s = (seed >>> 0) || 1;
    return function () {
      s = (s + 0x6D2B79F5) >>> 0;
      var t = Math.imul(s ^ (s >>> 15), 1 | s);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function procReflectDir(inDir, rot) {
    var d = ((inDir % 4) + 4) % 4;
    var r = ((rot % 4) + 4) % 4;
    return (r % 2 === 0) ? [1, 0, 3, 2][d] : [3, 2, 1, 0][d];
  }

  function isCornerBrazier(c, r, maxIdx) {
    var m = maxIdx !== undefined ? maxIdx : 7;
    return (c === 0 || c === m) && (r === 0 || r === m);
  }

  function keyOf(c, r) {
    return c + ',' + r;
  }

  var CURATED_CHAPTER_SPECS = {
    9:  { title: 'The Crimson Relay',        mode: 3, isBoss: true,  gridSize: 8,  bounces: 4, dual: true,  sluice: false, sim: true,  pillars: 2, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial III · Twin-beam Prism Gauntlet' },
    10: { title: 'The Terraced Conduit',     mode: 0, isBoss: false, gridSize: 8,  bounces: 4, dual: false, sluice: false, sim: false, pillars: 2, gargs: 4, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Carved pillars & multi-bounce terrace relays' },
    11: { title: 'The Monsoon Mill',         mode: 1, isBoss: false, gridSize: 8,  bounces: 4, dual: false, sluice: true,  sim: false, pillars: 2, gargs: 4, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Floodgate spillway & water-powered lens' },
    12: { title: 'The Obsidian Vault',       mode: 3, isBoss: true,  gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 3, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial IV · Aqueduct & Twin-Beam Citadel' },
    13: { title: 'The Gilded Atrium',        mode: 2, isBoss: false, gridSize: 8,  bounces: 4, dual: true,  sluice: false, sim: true,  pillars: 2, gargs: 4, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Dual crystal alignment through stone obelisks' },
    14: { title: 'The Brass Promenade',      mode: 0, isBoss: false, gridSize: 8,  bounces: 5, dual: false, sluice: false, sim: true,  pillars: 3, gargs: 4, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Gear tracks & simultaneous prism chain' },
    15: { title: 'The Zenith Crucible',      mode: 3, isBoss: true,  gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 3, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial V · Six-Gargoyle Grand Crucible' },
    16: { title: 'The Sunken Cloister',      mode: 1, isBoss: false, gridSize: 8,  bounces: 4, dual: true,  sluice: true,  sim: false, pillars: 2, gargs: 4, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Flooded aqueduct & twin solar relays' },
    17: { title: 'The Starlight Bastion',    mode: 2, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: false, sim: true,  pillars: 3, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Double emitters guarding the northern stair' },
    18: { title: 'The Solar Citadel',        mode: 3, isBoss: true,  gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial VI · Obsidian & Floodgate Siege' },
    19: { title: 'The Mirage Rotunda',       mode: 0, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: false, sim: true,  pillars: 3, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Sliding bronze tracks & 5-mirror refraction' },
    20: { title: 'The Tidal Observatory',    mode: 1, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 3, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Synchronized sluice current & simultaneous strike' },
    21: { title: 'The Chronos Nexus',        mode: 3, isBoss: true,  gridSize: 8,  bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial VII · Surging Rogue Nexus' },
    22: { title: 'The Astral Reliquary',     mode: 2, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: false, sim: true,  pillars: 4, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'High-speed Rogue pursuit across narrow aisles' },
    23: { title: 'The Tidewall Sanctum',     mode: 1, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 3, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Twin emitters over rushing canal locks' },
    24: { title: 'The Eclipse Spire',        mode: 3, isBoss: true,  gridSize: 8,  bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial VIII · Eclipse Twin-Sluice Spire' },
    25: { title: 'The Pendulum Gallery',     mode: 0, isBoss: false, gridSize: 8,  bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 4, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Precision 6-bounce solar labyrinth' },
    26: { title: 'The Monsoon Reliquary',    mode: 1, isBoss: false, gridSize: 8,  bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 5, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Swift Rogue ambush vs floodgate turret' },
    27: { title: 'The Imperial Labyrinth',   mode: 3, isBoss: true,  gridSize: 8,  bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial IX · Imperial Sanctum Breach' },
    28: { title: 'The Horizon Beacon',       mode: 2, isBoss: false, gridSize: 8,  bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Twin crystal refraction under relentless chase' },
    29: { title: 'The Grand Sanctuary',      mode: 1, isBoss: false, gridSize: 8,  bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Penultimate trial of water, stone & sunbeams' },
    30: { title: 'The Crown of Helios',      mode: 3, isBoss: true,  gridSize: 8,  bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 5, gargs: 6, spikes: 0, heals: 0, bossHp: 1, subtitle: 'Apex Boss Trial X · Crown of Helios' },
    31: { title: 'The Ember Causeway',       mode: 0, isBoss: false, gridSize: 10, bounces: 5, dual: true,  sluice: false, sim: true,  pillars: 4, gargs: 6, spikes: 3, heals: 1, bossHp: 1, subtitle: '10×10 Courtyard · Ember Spike Traps & Heal Springs' },
    32: { title: 'The Cinder Aqueduct',      mode: 1, isBoss: false, gridSize: 10, bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 4, gargs: 6, spikes: 3, heals: 1, bossHp: 1, subtitle: '10×10 Floodgate · Navigate spikes & power turret' },
    33: { title: 'The Ironclad Bastion',     mode: 3, isBoss: true,  gridSize: 10, bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 5, gargs: 6, spikes: 4, heals: 1, bossHp: 2, subtitle: 'Boss Trial XI · Strike Armored Boss [X] before beaming!' },
    34: { title: 'The Magma Terrace',        mode: 2, isBoss: false, gridSize: 10, bounces: 5, dual: true,  sluice: false, sim: true,  pillars: 5, gargs: 7, spikes: 4, heals: 1, bossHp: 1, subtitle: '10×10 Twin Emitters · Seven Gargoyles amid spike traps' },
    35: { title: 'The Forge Observatory',    mode: 1, isBoss: false, gridSize: 10, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 5, gargs: 7, spikes: 4, heals: 1, bossHp: 1, subtitle: '10×10 Sluice Vault · Outrun surging Rogue over traps' },
    36: { title: 'The Titan Colosseum',      mode: 3, isBoss: true,  gridSize: 12, bounces: 5, dual: true,  sluice: true,  sim: true,  pillars: 5, gargs: 7, spikes: 5, heals: 2, bossHp: 2, subtitle: 'Boss Trial XII · 12×12 Colosseum & Armored Boss' },
    37: { title: 'The Crimson Cloister',     mode: 0, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 6, gargs: 7, spikes: 5, heals: 1, bossHp: 1, subtitle: '12×12 Vast Sandstone Maze · 6-Bounce Chain' },
    38: { title: 'The Torrential Basin',     mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 6, gargs: 7, spikes: 5, heals: 2, bossHp: 1, subtitle: '12×12 Grand Aqueduct · Floodgate & Spike Gauntlet' },
    39: { title: 'The Obsidian Colonnade',   mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 6, gargs: 8, spikes: 6, heals: 2, bossHp: 2, subtitle: 'Boss Trial XIII · 8 Gargoyles & Armored Crown' },
    40: { title: 'The Phoenix Gallery',      mode: 2, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 6, gargs: 8, spikes: 6, heals: 2, bossHp: 1, subtitle: '12×12 Twin Refraction · Dodge spikes & blazing beams' },
    41: { title: 'The Abyssal Lock',         mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 6, gargs: 8, spikes: 6, heals: 2, bossHp: 1, subtitle: '12×12 Deep Channel · Precision Gear & Floodgate' },
    42: { title: 'The Chronos Fortress',     mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7, gargs: 8, spikes: 6, heals: 2, bossHp: 3, subtitle: 'Boss Trial XIV · 3-HP Armored Boss & Fast Rogue' },
    43: { title: 'The Tempest Courtyard',    mode: 0, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 7, gargs: 8, spikes: 6, heals: 2, bossHp: 1, subtitle: '12×12 High-Risk Arena · Seven Obelisks & Traps' },
    44: { title: 'The Deluge Atrium',        mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7, gargs: 8, spikes: 6, heals: 2, bossHp: 1, subtitle: '12×12 Deluge · Relentless Rogue & Sluice Maze' },
    45: { title: 'The Scarlet Citadel',      mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7, gargs: 9, spikes: 7, heals: 2, bossHp: 3, subtitle: 'Boss Trial XV · 3-HP Citadel Boss & 9 Gargoyles' },
    46: { title: 'The Solar Crucible',       mode: 2, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 7, gargs: 9, spikes: 7, heals: 2, bossHp: 1, subtitle: '12×12 Crucible · Nine Gargoyles & 3-Tile Rogue' },
    47: { title: 'The Sunken Basilica',      mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7, gargs: 9, spikes: 7, heals: 2, bossHp: 1, subtitle: '12×12 Sunken Basilica · Floodgate, Spikes & Twin Beams' },
    48: { title: 'The Apex Overvault',       mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7, gargs: 9, spikes: 7, heals: 2, bossHp: 3, subtitle: 'Boss Trial XVI · Apex Vault Before the Sovereign' },
    49: { title: 'The Vanguard Spire',       mode: 2, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7,  gargs: 9,  spikes: 7,  heals: 2, bossHp: 1, subtitle: '12×12 Vanguard Gate · Penultimate Citadel Test' },
    50: { title: 'The Sovereign Citadel',    mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7,  gargs: 9,  spikes: 7,  heals: 2, bossHp: 3, subtitle: 'GRAND BOSS V · 12×12 Sovereign Overlord Citadel' },
    51: { title: 'The Ember Bastion',        mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7,  gargs: 9,  spikes: 7,  heals: 2, bossHp: 3, subtitle: 'Boss Trial XVII · Scorched Ramparts & 3-HP Warden' },
    52: { title: 'The Pyre Causeway',        mode: 0, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: false, sim: true,  pillars: 7,  gargs: 9,  spikes: 7,  heals: 2, bossHp: 1, subtitle: '12×12 Ember Spikes & Triple Shadow Ambush' },
    53: { title: 'The Cataract Lock',        mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 7,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Floodgate Spire · Surging Channel Crossfire' },
    54: { title: 'The Runic Vault',          mode: 3, isBoss: true,  gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 3, subtitle: 'Boss Trial XVIII · Runic Obelisk Gauntlet' },
    55: { title: 'The Sunfire Sanctuary',    mode: 2, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Twin Refraction · 7-Bounce Labyrinth' },
    56: { title: 'The Monsoon Keep',         mode: 1, isBoss: false, gridSize: 12, bounces: 6, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Monsoon Stronghold · Flooded Trap Corridor' },
    57: { title: 'The Obsidian Reliquary',   mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 3, subtitle: 'Boss Trial XIX · Armored Sentinel & 8 Spikes' },
    58: { title: 'The Astral Conduit',       mode: 2, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Astral Relay · Tight Obsidian Corridors' },
    59: { title: 'The Gale Terrace',         mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Gale Rampart · Precursor to Aether Colossus' },
    60: { title: 'The Tempest Citadel',      mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 4, subtitle: 'GRAND BOSS VI · Aether Colossus (4-HP Crown Armor)' },
    61: { title: 'The Basalt Promenade',     mode: 0, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Basalt Causeway · Gear Alignment Under Chase' },
    62: { title: 'The Abyssal Aqueduct',     mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 8,  heals: 2, bossHp: 1, subtitle: '12×12 Sunken Canal · Twin Beams & Surge Rogues' },
    63: { title: 'The Chronos Keep',         mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 3, subtitle: 'Boss Trial XX · Clockwork Siege with 9 Spikes' },
    64: { title: 'The Cinder Spire',         mode: 2, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 8,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 1, subtitle: '12×12 Cinder Spire · Ember Minefield Maze' },
    65: { title: 'The Deluge Rotunda',       mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 8,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 1, subtitle: '12×12 Deluge Rotunda · 3–4 Tile Surging Rogues' },
    66: { title: 'The Ironbound Vault',      mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 4, subtitle: 'Boss Trial XXI · 4-HP Ironbound Warden Citadel' },
    67: { title: 'The Mirage Sanctum',       mode: 0, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 1, subtitle: '12×12 Mirage Sanctum · High-Speed Hunter Pack' },
    68: { title: 'The Tidewall Fortress',    mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 1, subtitle: '12×12 Tidewall Fortress · Floodgate Turret Defense' },
    69: { title: 'The Crimson Bastion',      mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 4, subtitle: 'Boss Trial XXII · Crimson Sentinel Before the Sphinx' },
    70: { title: 'The Inferno Sanctum',      mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 4, subtitle: 'GRAND BOSS VII · Inferno Sphinx (4-HP Molten Crown)' },
    71: { title: 'The Starlight Colonnade',  mode: 0, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 9,  gargs: 9,  spikes: 9,  heals: 2, bossHp: 1, subtitle: '12×12 Starlight Pillars · Razor-Thin Beam Routes' },
    72: { title: 'The Molten Observatory',   mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 4, subtitle: 'Boss Trial XXIII · 10 Spikes & 4-HP Pyre Guard' },
    73: { title: 'The Radiant Labyrinth',    mode: 2, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 1, subtitle: '12×12 Labyrinth · Twin Emitters Amid Dense Spikes' },
    74: { title: 'The Sunken Overvault',     mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 1, subtitle: '12×12 Overvault · Aqueduct Sluice & Spike Maze' },
    75: { title: 'The Quad-Shadow Keep',     mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 4, subtitle: 'Boss Trial XXIV · First 4-Rogue Pack Ambush!' },
    76: { title: 'The Phoenix Cloister',     mode: 0, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 1, subtitle: '12×12 Phoenix Cloister · 4 Rogues & 10 Spike Traps' },
    77: { title: 'The Floodgate Spire',      mode: 1, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 1, subtitle: '12×12 Floodgate Spire · Relentless Four-Side Hunt' },
    78: { title: 'The Zenith Monolith',      mode: 3, isBoss: true,  gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 4, subtitle: 'Boss Trial XXV · Monolith Guarding the 14×14 Rift' },
    79: { title: 'The Rift Approach',        mode: 2, isBoss: false, gridSize: 12, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 9,  spikes: 10, heals: 2, bossHp: 1, subtitle: '12×12 Rift Gate · Final Arena Before 14×14 Citadels' },
    80: { title: 'The Void Chronocitadel',   mode: 3, isBoss: true,  gridSize: 14, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 10, spikes: 10, heals: 3, bossHp: 5, subtitle: 'GRAND BOSS VIII · 14×14 Void Chronomancer (5 HP)' },
    81: { title: 'The Dread Colosseum',      mode: 3, isBoss: true,  gridSize: 14, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 10, spikes: 10, heals: 3, bossHp: 4, subtitle: 'Boss Trial XXVI · 14×14 Megaboard & 4-Tile Rogues' },
    82: { title: 'The Solar Expanse',        mode: 0, isBoss: false, gridSize: 14, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 9,  gargs: 10, spikes: 10, heals: 3, bossHp: 1, subtitle: '14×14 Expanse · Wide-Span 7-Mirror Optics' },
    83: { title: 'The Maelstrom Lock',       mode: 1, isBoss: false, gridSize: 14, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 9,  gargs: 10, spikes: 10, heals: 3, bossHp: 1, subtitle: '14×14 Maelstrom · Deep Aqueduct & 4 Shadow Rogues' },
    84: { title: 'The Eclipse Dreadnought',  mode: 3, isBoss: true,  gridSize: 14, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 10, spikes: 11, heals: 3, bossHp: 5, subtitle: 'Boss Trial XXVII · 5-HP Dreadnought & 11 Spikes' },
    85: { title: 'The Starforge Atrium',     mode: 2, isBoss: false, gridSize: 14, bounces: 7, dual: true,  sluice: false, sim: true,  pillars: 10, gargs: 10, spikes: 11, heals: 3, bossHp: 1, subtitle: '14×14 Starforge · Twin Sunbeams Through 10 Pillars' },
    86: { title: 'The Torrential Bastion',   mode: 1, isBoss: false, gridSize: 14, bounces: 7, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 10, spikes: 11, heals: 3, bossHp: 1, subtitle: '14×14 Bastion · Multi-Channel Sluice Trapway' },
    87: { title: 'The Astral Fortress',      mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 11, heals: 3, bossHp: 5, subtitle: 'Boss Trial XXVIII · 11 Gargoyles & 5-HP Boss' },
    88: { title: 'The Horizon Gauntlet',     mode: 2, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: false, sim: true,  pillars: 10, gargs: 11, spikes: 11, heals: 3, bossHp: 1, subtitle: '14×14 Gauntlet · 8-Bounce Refraction Marathon' },
    89: { title: 'The Skyfall Terrace',      mode: 1, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 11, heals: 3, bossHp: 1, subtitle: '14×14 Skyfall · Penultimate Behemoth Approach' },
    90: { title: 'The Celestial Crucible',   mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 11, heals: 3, bossHp: 5, subtitle: 'GRAND BOSS IX · Celestial Behemoth (5-HP Titan)' },
    91: { title: 'The Eternal Promenade',    mode: 0, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: false, sim: true,  pillars: 10, gargs: 11, spikes: 11, heals: 3, bossHp: 1, subtitle: '14×14 Eternal Tier · Gear Precision vs 4 Hunters' },
    92: { title: 'The Abyssal Basilica',     mode: 1, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 1, subtitle: '14×14 Basilica · 12 Ember Spikes & Floodgate Lock' },
    93: { title: 'The Imperium Citadel',     mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 5, subtitle: 'Boss Trial XXIX · Imperium Guard & 5-HP Armor' },
    94: { title: 'The Prism Cataclysm',      mode: 2, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: false, sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 1, subtitle: '14×14 Cataclysm · 11 Gargoyles & 4 Stalking Rogues' },
    95: { title: 'The Deluge Zenith',        mode: 1, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 1, subtitle: '14×14 Zenith · Sluice Turret & Twin Ray Matrix' },
    96: { title: 'The Solar Dreadvault',     mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 5, subtitle: 'Boss Trial XXX · Dreadvault Overlord (5 HP)' },
    97: { title: 'The Chronos Endgame',      mode: 2, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: false, sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 1, subtitle: '14×14 Endgame · Four 4-Tile/Step Shadow Hunters' },
    98: { title: 'The Eternity Causeway',    mode: 1, isBoss: false, gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 1, subtitle: '14×14 Causeway · Final Floodgate Before Eternity' },
    99: { title: 'The Apex Threshold',       mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 5, subtitle: 'Boss Trial XXXI · Penultimate Gate to Helios Eternity' },
    100:{ title: 'The Helios Eternity',      mode: 3, isBoss: true,  gridSize: 14, bounces: 8, dual: true,  sluice: true,  sim: true,  pillars: 10, gargs: 11, spikes: 12, heals: 3, bossHp: 6, subtitle: 'FINAL GRAND BOSS · 14×14 Helios Eternity (6-HP Emperor)' }
  };

  function buildProceduralFromSkeleton(levelId, seedAttempt, perfOverride) {
    var rng = createRng((levelId * 2654435761 + seedAttempt * 1013904223) >>> 0);
    var curated = CURATED_CHAPTER_SPECS[levelId] || null;
    var curveCfg = getDifficultyCurveConfig(levelId, perfOverride);
    var isBossTrial = curveCfg.isBossTrial;
    var isGrandBoss = curveCfg.isGrandBoss;
    var bossBp = curveCfg.bossBlueprint;
    var tier = Math.floor((levelId - 9) / 3) + 1;
    var mode = curated ? curated.mode : (isBossTrial || isGrandBoss ? 3 : ((levelId - 9) % 4));
    var gridN = curveCfg.gridSize;
    var maxIdx = gridN - 1;
    var innerMax = gridN - 2;

    var dirVecs = [
      { dc: 0, dr: -1 },
      { dc: 1, dr: 0 },
      { dc: 0, dr: 1 },
      { dc: -1, dr: 0 }
    ];

    var baseBounces = curveCfg.bounceTarget || (curated ? curated.bounces : Math.min(8, 3 + Math.floor(tier / 2) + (isBossTrial ? 1 : 0)));
    var numBounces = seedAttempt >= 24 ? Math.max(3, baseBounces - 1) : baseBounces;
    var useDualEmitter = curated ? curated.dual : (isBossTrial || isGrandBoss || mode === 2 || mode === 3 || (tier >= 3 && rng() < 0.65));
    var useSluice = curated ? curated.sluice : (mode === 1 || mode === 3);
    if (seedAttempt >= 48 && useSluice && isBossTrial) useSluice = (levelId >= 12);
    var useSimultaneous = curated ? curated.sim : (isBossTrial || isGrandBoss || mode === 2 || mode === 3 || levelId >= 15);
    var numPillars = curated ? curated.pillars : Math.min(10, 1 + Math.floor((levelId - 7) / 3) + (isBossTrial ? 1 : 0));
    if (seedAttempt >= 36) numPillars = Math.min(3, numPillars);
    var numSpikes = (curated && typeof curated.spikes === 'number') ? curated.spikes : (gridN >= 14 ? 10 : (gridN >= 12 ? 6 : (gridN >= 10 ? 3 : 0)));
    var numHeals = (curated && typeof curated.heals === 'number') ? curated.heals : (gridN >= 14 ? 3 : (gridN >= 12 ? 2 : (gridN >= 10 ? 1 : 0)));
    var bossHpTarget = curveCfg.bossHp;
    var rogueSpeedCfg = getRogueSpeedConfig(levelId);
    var modProf = curveCfg.modifierProfile || {};

    var occupied = {};
    var overrides = [];
    var emitters = [];
    var mirrors = [];
    var gargoyles = [];
    var gearRows = [];
    var sluiceGates = [];
    var rotatingObstacles = [];
    var movingPlatforms = [];
    var shiftingEmitters = [];
    var waterLock = null;
    var solution = [];

    occupied[keyOf(0, 0)] = 'brazier';
    occupied[keyOf(maxIdx, 0)] = 'brazier';
    occupied[keyOf(0, maxIdx)] = 'brazier';
    occupied[keyOf(maxIdx, maxIdx)] = 'brazier';

    var aqCol = -1;
    if (useSluice) {
      aqCol = (rng() < 0.5) ? 1 : innerMax;
      for (var ar = 0; ar < gridN; ar++) {
        overrides.push({
          col: aqCol,
          row: ar,
          type: 'channel',
          channelAxis: 'col',
          flowDir: 2,
          headwater: ar === 0,
          isWaterLock: ar === 3
        });
        occupied[keyOf(aqCol, ar)] = 'channel';
      }
      sluiceGates.push({
        id: 'sg_proc',
        col: aqCol,
        row: 1,
        flowDir: 2,
        dir: 2,
        open: false,
        includeGateCell: false,
        upstreamCol: aqCol,
        upstreamRow: 0,
        upstreamDir: 2,
        label: 'Aqueduct Floodgate'
      });
      waterLock = { col: aqCol, row: 3, active: false };
      var washRow = Math.min(innerMax, 4 + Math.floor(rng() * Math.max(2, gridN - 6)));
      gargoyles.push(makeGargoyle('g_wash', aqCol, washRow, 2));
      occupied[keyOf(aqCol, washRow)] = 'gargoyle';
      solution.push({
        type: 'toggleSluice',
        sluiceId: 'sg_proc',
        hint: 'Click the Sluice Gate at (' + aqCol + ', 1) to power the Waterwheel Lock and sweep a Gargoyle off the cliff!'
      });
    }

    var beamSet = {};

    function carveBeamChain(startCol, startRow, startDir, bounceTarget, emitterId, emitterLabel) {
      var curC = startCol;
      var curR = startRow;
      var curD = startDir;
      var localRayCells = {};
      var mirrorNodes = [];
      var pathSegs = [];
      var maxStepSpan = gridN >= 14 ? 10 : (gridN >= 12 ? 8 : (gridN >= 10 ? 7 : 5));

      for (var b = 0; b < bounceTarget; b++) {
        var candidates = [];
        for (var dist = 2; dist <= maxStepSpan; dist++) {
          var nc = curC + dirVecs[curD].dc * dist;
          var nr = curR + dirVecs[curD].dr * dist;
          if (nc < 1 || nc > innerMax || nr < 1 || nr > innerMax) continue;
          if (occupied[keyOf(nc, nr)] || localRayCells[keyOf(nc, nr)] || beamSet[keyOf(nc, nr)]) continue;

          var clear = true;
          for (var s = 1; s < dist; s++) {
            var mc = curC + dirVecs[curD].dc * s;
            var mr = curR + dirVecs[curD].dr * s;
            var occ = occupied[keyOf(mc, mr)];
            if (occ === 'emitter' || occ === 'mirror' || occ === 'pillar') {
              clear = false;
              break;
            }
          }
          if (clear) candidates.push({ col: nc, row: nr, dist: dist });
        }
        if (candidates.length === 0) break;
        var chosen = candidates[Math.floor(rng() * candidates.length)];

        var segCells = [];
        for (var k = 1; k < chosen.dist; k++) {
          var sc = curC + dirVecs[curD].dc * k;
          var sr = curR + dirVecs[curD].dr * k;
          localRayCells[keyOf(sc, sr)] = true;
          segCells.push({ col: sc, row: sr });
        }
        pathSegs.push({ fromDir: curD, cells: segCells });

        var tryRots = rng() < 0.5 ? [0, 1] : [1, 0];
        var nextD = procReflectDir(curD, tryRots[0]);
        var altD = procReflectDir(curD, tryRots[1]);
        var testNc = chosen.col + dirVecs[nextD].dc * 2;
        var testNr = chosen.row + dirVecs[nextD].dr * 2;
        var chosenRot = tryRots[0];
        if (testNc < 1 || testNc > innerMax || testNr < 1 || testNr > innerMax) {
          nextD = altD;
          chosenRot = tryRots[1];
        }

        var mId = emitterId + '_m' + (b + 1);
        occupied[keyOf(chosen.col, chosen.row)] = 'mirror';
        mirrorNodes.push({
          id: mId,
          col: chosen.col,
          row: chosen.row,
          solvedRot: chosenRot,
          inDir: curD,
          outDir: nextD,
          rot: (chosenRot + 1) % 4,
          movable: true,
          rotatable: true,
          waterPowered: false
        });

        curC = chosen.col;
        curR = chosen.row;
        curD = nextD;
      }

      if (mirrorNodes.length < 2) return null;

      var tailCells = [];
      var tc = curC + dirVecs[curD].dc;
      var tr = curR + dirVecs[curD].dr;
      while (tc >= 0 && tc <= maxIdx && tr >= 0 && tr <= maxIdx) {
        var tocc = occupied[keyOf(tc, tr)];
        if (tocc === 'mirror' || tocc === 'emitter' || tocc === 'pillar' || tocc === 'brazier') break;
        if (!isCornerBrazier(tc, tr, maxIdx)) {
          tailCells.push({ col: tc, row: tr });
          localRayCells[keyOf(tc, tr)] = true;
        }
        tc += dirVecs[curD].dc;
        tr += dirVecs[curD].dr;
      }
      if (tailCells.length === 0) return null;
      pathSegs.push({ fromDir: curD, cells: tailCells, isTail: true });

      return {
        emitter: { id: emitterId, col: startCol, row: startRow, dir: startDir, active: true, blocksTile: true, label: emitterLabel },
        mirrors: mirrorNodes,
        segs: pathSegs,
        rayCells: localRayCells
      };
    }

    var edgeSpan = Math.max(4, gridN - 3);
    var e1Candidates = [
      { col: 0, row: 1 + Math.floor(rng() * edgeSpan), dir: 1 },
      { col: 1 + Math.floor(rng() * edgeSpan), row: 0, dir: 2 },
      { col: maxIdx, row: 1 + Math.floor(rng() * edgeSpan), dir: 3 }
    ];
    var e1Pick = e1Candidates[Math.floor(rng() * e1Candidates.length)];
    while (occupied[keyOf(e1Pick.col, e1Pick.row)]) {
      e1Pick = { col: 0, row: 2 + Math.floor(rng() * Math.max(3, gridN - 4)), dir: 1 };
    }
    occupied[keyOf(e1Pick.col, e1Pick.row)] = 'emitter';

    var chain1 = carveBeamChain(e1Pick.col, e1Pick.row, e1Pick.dir, numBounces, 'e1', 'Primary Solar Crystal');
    if (!chain1) return null;

    emitters.push(chain1.emitter);
    Object.keys(chain1.rayCells).forEach(function (k) { beamSet[k] = true; });

    var chain2 = null;
    if (useDualEmitter) {
      var e2Row = (e1Pick.col === maxIdx) ? (1 + Math.floor(rng() * edgeSpan)) : (2 + Math.floor(rng() * Math.max(3, gridN - 4)));
      var e2Col = (e1Pick.col === maxIdx) ? 0 : maxIdx;
      var e2Dir = (e2Col === 0) ? 1 : 3;
      if (!occupied[keyOf(e2Col, e2Row)] && !beamSet[keyOf(e2Col, e2Row)]) {
        occupied[keyOf(e2Col, e2Row)] = 'emitter';
        chain2 = carveBeamChain(e2Col, e2Row, e2Dir, 2, 'e2', 'Secondary Dusk Crystal');
        if (chain2) {
          emitters.push(chain2.emitter);
          Object.keys(chain2.rayCells).forEach(function (k) { beamSet[k] = true; });
        } else {
          delete occupied[keyOf(e2Col, e2Row)];
        }
      }
    }

    var allChainMirrors = chain1.mirrors.concat(chain2 ? chain2.mirrors : []);
    if (useSluice && allChainMirrors.length > 0) {
      allChainMirrors[allChainMirrors.length - 1].turretWaterPowered = true;
    }

    var segBuckets = [];
    var rawSegList = chain1.segs.slice();
    if (chain2 && chain2.segs) rawSegList = rawSegList.concat(chain2.segs);
    for (var sbi = rawSegList.length - 1; sbi >= 0; sbi--) {
      var segObj = rawSegList[sbi];
      var validPts = [];
      for (var sci = 0; sci < segObj.cells.length; sci++) {
        var pt = segObj.cells[sci];
        if (!occupied[keyOf(pt.col, pt.row)] && pt.col >= 1 && pt.col <= innerMax && pt.row >= 1 && pt.row <= innerMax) {
          validPts.push({
            col: pt.col,
            row: pt.row,
            segIdx: sbi,
            priority: (segObj.isTail ? 6 : 2) + (sbi * 0.2) + (sci % 2 === 1 ? 0.5 : 0)
          });
        }
      }
      if (validPts.length > 0) {
        segBuckets.push(validPts);
      }
    }

    var candidateGargSpots = [];
    var seenG = {};
    var bucketRound = 0;
    while (candidateGargSpots.length < 12 && bucketRound < 10) {
      var addedThisRound = false;
      for (var bi = 0; bi < segBuckets.length; bi++) {
        var bucket = segBuckets[bi];
        if (bucketRound < bucket.length) {
          var pickPt = bucket[bucket.length - 1 - bucketRound] || bucket[bucketRound];
          var gk = keyOf(pickPt.col, pickPt.row);
          if (!seenG[gk]) {
            seenG[gk] = true;
            candidateGargSpots.push(pickPt);
            addedThisRound = true;
          }
        }
      }
      if (!addedThisRound) break;
      bucketRound++;
    }

    var maxGargCap = gridN >= 14 ? 11 : (gridN >= 10 ? 9 : 6);
    var baseBeamTarget = curveCfg.gargoyleCount;
    var targetBeamGargs = useSluice
      ? Math.min(maxGargCap - 1, Math.min(baseBeamTarget, candidateGargSpots.length))
      : Math.min(maxGargCap, Math.min(baseBeamTarget, candidateGargSpots.length));
    if (candidateGargSpots.length < 2) return null;

    var bossGarg = null;
    for (var gi = 0; gi < Math.min(targetBeamGargs, candidateGargSpots.length); gi++) {
      var gp = candidateGargSpots[gi];
      var makeAsBoss = (gi === 0 && (isBossTrial || isGrandBoss) && bossHpTarget > 1);
      var bossDefaultName = bossBp ? bossBp.name : (levelId === 100 ? 'Helios Eternity' : (levelId === 50 ? 'Sovereign Overlord' : 'Armored Boss Gargoyle'));
      var gargObj = makeGargoyle('g' + (gi + 1), gp.col, gp.row, Math.floor(rng() * 4), makeAsBoss ? {
        isBoss: true,
        isGrandBoss: isGrandBoss,
        bossHp: bossHpTarget,
        name: bossDefaultName
      } : null);
      if (makeAsBoss) bossGarg = gargObj;
      gargoyles.push(gargObj);
      occupied[keyOf(gp.col, gp.row)] = 'gargoyle';
    }

    // Optional Brass Gear Shift on 1 mirror
    if (allChainMirrors.length >= 2 && (mode === 0 || mode === 2 || mode === 3 || tier >= 2)) {
      for (var gmIdx = 0; gmIdx < allChainMirrors.length; gmIdx++) {
        var gm = allChainMirrors[gmIdx];
        var testRow = gm.row;
        var rowConflict = false;
        emitters.forEach(function (em) { if (em.row === testRow) rowConflict = true; });
        allChainMirrors.forEach(function (om) { if (om.id !== gm.id && om.row === testRow) rowConflict = true; });
        gargoyles.forEach(function (og) { if (og.row === testRow) rowConflict = true; });
        if (useSluice && aqCol >= 0) rowConflict = true;
        var preCol = gm.col - 1;
        if (!rowConflict && preCol >= 1 && !occupied[keyOf(preCol, testRow)] && !beamSet[keyOf(preCol, testRow)]) {
          delete occupied[keyOf(gm.col, testRow)];
          occupied[keyOf(preCol, testRow)] = 'mirror';
          gm.col = preCol;
          gm.rot = gm.solvedRot;
          gearRows.push({
            id: 'gear_proc_r' + testRow,
            axis: 'row',
            index: testRow,
            offset: 0,
            minOffset: 0,
            maxOffset: 1,
            stepDir: 1,
            knobSide: 'W',
            knobCol: 0,
            knobRow: testRow,
            label: 'Row ' + testRow + ' Brass Gear Track'
          });
          solution.push({
            type: 'shiftGear',
            gearId: 'gear_proc_r' + testRow,
            delta: 1,
            hint: 'Click the Row ' + testRow + ' Brass Gear Crank at (0, ' + testRow + ') to align Mirror ' + gm.id + '!'
          });
          gm._solvedByGear = true;
          break;
        }
      }
    }

    // If an Armored Multi-HP Boss Gargoyle exists, add (bossHpTarget - 1) Sword Strike steps BEFORE the final beam finishes it!
    var bossStrikeCount = (bossGarg && bossGarg.bossHp > 1) ? (bossGarg.bossHp - 1) : 0;
    for (var bsi = 0; bsi < bossStrikeCount; bsi++) {
      solution.push({
        type: 'attack',
        targetId: bossGarg.id,
        col: bossGarg.col,
        row: bossGarg.row,
        hint: 'Press Strike [X] & slash ' + bossGarg.name + ' at (' + bossGarg.col + ', ' + bossGarg.row + ') to crack its Crown Armor (' + (bossStrikeCount - bsi) + ' hit' + (bossStrikeCount - bsi > 1 ? 's' : '') + ' needed)!'
      });
    }

    allChainMirrors.forEach(function (m) {
      mirrors.push({
        id: m.id,
        col: m.col,
        row: m.row,
        rot: m.rot,
        movable: m.movable,
        rotatable: m.rotatable,
        turretWaterPowered: !!m.turretWaterPowered
      });
      if (!m._solvedByGear) {
        solution.push({
          type: 'rotateMirror',
          mirrorId: m.id,
          deltaRot: 1,
          hint: 'Click Prism Mirror ' + m.id + ' at (' + m.col + ', ' + m.row + ') to bounce the sunbeam!'
        });
      }
    });

    // Inject level-specific dynamic modifiers (Rotating Obstacles, Moving Platforms, Shifting Sunlight)
    // Calibrated against baseActionCount so astralAid casts (0-step free freezes) preserve 100% solvability.
    var baseActionCount = Math.max(1, solution.length);

    // A. Rotating Obsidian Baffles placed along unoccupied beam cells, calibrated to turn open by step baseActionCount
    var wantRotCount = modProf.rotatingCount || 0;
    if (wantRotCount > 0 && rawSegList.length > 0) {
      var roCandidates = [];
      for (var rsi = rawSegList.length - 1; rsi >= 0; rsi--) {
        var rSeg = rawSegList[rsi];
        for (var rci2 = 0; rci2 < rSeg.cells.length; rci2++) {
          var rcPt = rSeg.cells[rci2];
          if (rcPt.col < 1 || rcPt.col > innerMax || rcPt.row < 1 || rcPt.row > innerMax) continue;
          if (occupied[keyOf(rcPt.col, rcPt.row)]) continue;
          if (bossGarg && Math.abs(rcPt.col - bossGarg.col) + Math.abs(rcPt.row - bossGarg.row) <= 1) continue;
          roCandidates.push({ col: rcPt.col, row: rcPt.row, beamDir: rSeg.fromDir });
        }
      }
      for (var rAddIdx = 0; rAddIdx < wantRotCount && roCandidates.length > 0; rAddIdx++) {
        var roPick = roCandidates.splice(Math.floor(rng() * Math.min(roCandidates.length, 4)), 1)[0];
        var roInt = Math.min(baseActionCount, Math.max(1, (rAddIdx === 0 ? modProf.rotatingInterval : (modProf.rotatingInterval + 1)) || 2));
        var roTriggers = Math.floor(baseActionCount / roInt);
        if (roTriggers <= 0) {
          roInt = baseActionCount;
          roTriggers = 1;
        }
        var openParity = (roPick.beamDir + 1) % 2;
        var initialRot = (((openParity - (roTriggers % 2)) % 4) + 4) % 4;
        rotatingObstacles.push({
          id: 'rot_obs_' + (rAddIdx + 1),
          col: roPick.col,
          row: roPick.row,
          rot: initialRot,
          deltaRot: 1,
          interval: roInt,
          stepCounter: 0,
          blocksWalk: true,
          blockMode: 'axis',
          label: 'Rotating Obsidian Baffle'
        });
        occupied[keyOf(roPick.col, roPick.row)] = 'rot_obstacle';
      }
    }

    // B. Shifting Sunlight Sources (rotate turret sequence or slide along perimeter rail in higher levels)
    var wantShiftCount = modProf.shiftingCount || 0;
    if (wantShiftCount > 0 && emitters.length > 0) {
      var shiftTargets = [chain1];
      if (wantShiftCount > 1 && chain2) shiftTargets.push(chain2);
      for (var sti = 0; sti < shiftTargets.length; sti++) {
        var targetChain = shiftTargets[sti];
        if (!targetChain || !targetChain.emitter) continue;
        var emObj = targetChain.emitter;
        var solvedDir = emObj.dir;
        var seInt = baseActionCount >= 2 ? (modProf.shiftingInterval || 2) : 1;
        var seTriggers = Math.floor(baseActionCount / seInt);
        if (seTriggers <= 0) {
          seInt = baseActionCount;
          seTriggers = 1;
        }
        var alt1 = (solvedDir + 1) % 4;
        var alt2 = (solvedDir + 3) % 4;
        var alt3 = (solvedDir + 2) % 4;
        // Prefer aiming away from the board interior on border edges so altDir never accidentally clips mirrors
        if (emObj.col === 0 && alt1 === 1) alt1 = 2;
        if (emObj.col === maxIdx && alt1 === 3) alt1 = 0;

        // Try rail-slide mode on even higher levels when triggers === 1 and an adjacent border slot is free
        var slidApplied = false;
        if (levelId >= 38 && levelId % 2 === 0 && seTriggers === 1 && !useSluice) {
          var adjC = emObj.col + (emObj.col === 0 || emObj.col === maxIdx ? 0 : 1);
          var adjR = emObj.row + (emObj.col === 0 || emObj.col === maxIdx ? 1 : 0);
          if (adjC >= 0 && adjC <= maxIdx && adjR >= 0 && adjR <= maxIdx &&
              !isCornerBrazier(adjC, adjR, maxIdx) &&
              !occupied[keyOf(adjC, adjR)] && !beamSet[keyOf(adjC, adjR)] &&
              !(adjC === Math.floor(gridN / 2) && adjR === 0)) {
            var origC = emObj.col;
            var origR = emObj.row;
            occupied[keyOf(adjC, adjR)] = 'emitter_rail';
            emObj.col = adjC;
            emObj.row = adjR;
            emObj.dir = alt1;
            shiftingEmitters.push({
              id: 'shift_' + emObj.id,
              emitterId: emObj.id,
              mode: 'slide',
              interval: seInt,
              stepCounter: 0,
              track: [
                { col: adjC, row: adjR, dir: alt1 },
                { col: origC, row: origR, dir: solvedDir }
              ],
              trackIndex: 0,
              stepDir: 1,
              label: 'Sliding Solar Rail'
            });
            slidApplied = true;
          }
        }

        if (!slidApplied) {
          var seqLen = 2;
          var lenChoices = [2, 3, 4, 5];
          for (var lci = 0; lci < lenChoices.length; lci++) {
            if ((seTriggers % lenChoices[lci]) !== 0) {
              seqLen = lenChoices[lci];
              break;
            }
          }
          var targetSlot = seTriggers % seqLen;
          var altPool = [alt1, alt2, alt3, alt1];
          var dirSeq = [];
          for (var dsi = 0; dsi < seqLen; dsi++) {
            dirSeq.push(dsi === targetSlot ? solvedDir : altPool[dsi % altPool.length]);
          }
          emObj.dir = dirSeq[0];
          shiftingEmitters.push({
            id: 'shift_' + emObj.id,
            emitterId: emObj.id,
            mode: 'rotate',
            interval: seInt,
            stepCounter: 0,
            dirSequence: dirSeq,
            dirIndex: 0,
            label: 'Shifting Solar Turret'
          });
        }
      }
    }

    // C. Moving Clockwork Drift Platforms spanning dedicated 2..3 tile chasm pockets off solution paths
    var wantPlatCount = modProf.platformCount || 0;
    if (wantPlatCount > 0) {
      var spanLen = gridN >= 10 ? 3 : 2;
      var platInterval = modProf.platformInterval || 2;
      var platCandidates = [];
      for (var prRow = 1; prRow <= innerMax; prRow++) {
        for (var prCol = 1; prCol <= innerMax - spanLen + 1; prCol++) {
          var stripOk = true;
          for (var spC = 0; spC < spanLen; spC++) {
            var cCheck = prCol + spC;
            var kCheck = keyOf(cCheck, prRow);
            if (occupied[kCheck] || beamSet[kCheck]) {
              stripOk = false;
              break;
            }
            if (bossGarg && Math.abs(cCheck - bossGarg.col) + Math.abs(prRow - bossGarg.row) <= 1) {
              stripOk = false;
              break;
            }
            if (Math.abs(cCheck - Math.floor(gridN / 2)) <= 1 && prRow <= 1) {
              stripOk = false;
              break;
            }
          }
          if (stripOk) {
            platCandidates.push({ col: prCol, row: prRow });
          }
        }
      }
      for (var plIdx = 0; plIdx < wantPlatCount && platCandidates.length > 0; plIdx++) {
        var pickStrip = platCandidates.splice(Math.floor(rng() * platCandidates.length), 1)[0];
        var stillClear = true;
        for (var chk = 0; chk < spanLen; chk++) {
          if (occupied[keyOf(pickStrip.col + chk, pickStrip.row)]) {
            stillClear = false;
            break;
          }
        }
        if (!stillClear) continue;
        for (var ovC = 0; ovC < spanLen; ovC++) {
          var cc = pickStrip.col + ovC;
          overrides.push({ col: cc, row: pickStrip.row, type: 'chasm' });
          occupied[keyOf(cc, pickStrip.row)] = 'chasm';
        }
        movingPlatforms.push({
          id: 'mov_plat_' + (movingPlatforms.length + 1),
          col: pickStrip.col,
          row: pickStrip.row,
          width: 1,
          height: 1,
          axis: 'col',
          minPos: pickStrip.col,
          maxPos: pickStrip.col + spanLen - 1,
          stepDir: 1,
          interval: platInterval,
          stepCounter: 0,
          carriesEntities: true,
          label: 'Clockwork Drift Platform'
        });
      }
    }

    // Place Carved Obsidian Pillars on safe open tiles OFF the beamSet & occupied tiles
    var pSpots = [];
    for (var pr = 1; pr <= innerMax; pr++) {
      for (var pc = 1; pc <= innerMax; pc++) {
        var pk = keyOf(pc, pr);
        if (!occupied[pk] && !beamSet[pk]) {
          pSpots.push({ col: pc, row: pr });
        }
      }
    }
    for (var pAdded = 0; pAdded < numPillars && pSpots.length > 0; pAdded++) {
      var pi = Math.floor(rng() * pSpots.length);
      var pp = pSpots.splice(pi, 1)[0];
      overrides.push({ col: pp.col, row: pp.row, type: 'pillar', blocksBeam: true, walkable: false });
      occupied[keyOf(pp.col, pp.row)] = 'pillar';
    }

    var safeWalkable = [];
    for (var wr = 1; wr <= innerMax; wr++) {
      for (var wc = 1; wc <= innerMax; wc++) {
        var wk = keyOf(wc, wr);
        if (!occupied[wk] && !beamSet[wk]) {
          safeWalkable.push({ col: wc, row: wr });
        }
      }
    }
    if (safeWalkable.length < 2) return null;

    function estimateRogueTravel(activeSteps) {
      var total = 0;
      for (var stIdx = 1; stIdx <= activeSteps; stIdx++) {
        var mv = rogueSpeedCfg.speed;
        if (rogueSpeedCfg.surgeEvery > 0 && (stIdx % rogueSpeedCfg.surgeEvery === 0)) {
          mv += 1;
        }
        total += mv;
      }
      return total;
    }

    var warPos = safeWalkable[0];
    var bestRogue = safeWalkable[safeWalkable.length - 1];
    var maxSpanDist = -1;
    var targetTravelNoFreeze = estimateRogueTravel(solution.length);
    var desiredDist = Math.max(4, Math.min(gridN + 4, targetTravelNoFreeze + 1));

    var bestDelta = 999;
    for (var wa = 0; wa < safeWalkable.length; wa++) {
      var wCand = safeWalkable[wa];
      // When there is a multi-HP Boss Gargoyle, prefer Warrior starting within direct Strike reach (Manhattan <= 2) so Warrior doesn't trip over traps!
      if (bossStrikeCount > 0) {
        var bossD = Math.abs(wCand.col - bossGarg.col) + Math.abs(wCand.row - bossGarg.row);
        if (bossD > 2) continue;
      }
      for (var ra = 0; ra < safeWalkable.length; ra++) {
        if (wa === ra) continue;
        var rCand = safeWalkable[ra];
        var md = Math.abs(rCand.col - wCand.col) + Math.abs(rCand.row - wCand.row);
        var dScore = Math.abs(md - desiredDist);
        if (md > maxSpanDist || (md === maxSpanDist && dScore < bestDelta)) {
          maxSpanDist = md;
          bestDelta = dScore;
          warPos = wCand;
          bestRogue = rCand;
        }
      }
    }
    // Fallback if bossStrikeCount required close spawn and no tile had <=2 (rare)
    if (bossStrikeCount > 0 && maxSpanDist === -1) {
      for (var wa2 = 0; wa2 < safeWalkable.length; wa2++) {
        for (var ra2 = 0; ra2 < safeWalkable.length; ra2++) {
          if (wa2 === ra2) continue;
          var md2 = Math.abs(safeWalkable[ra2].col - safeWalkable[wa2].col) + Math.abs(safeWalkable[ra2].row - safeWalkable[wa2].row);
          if (md2 > maxSpanDist) {
            maxSpanDist = md2;
            warPos = safeWalkable[wa2];
            bestRogue = safeWalkable[ra2];
          }
        }
      }
    }

    occupied[keyOf(warPos.col, warPos.row)] = 'hero';

    // Spawn 1..3 Shadow Rogues smoothly scaled by level + player performance!
    var targetRogueCount = Math.min(curveCfg.rogueCount, Math.max(1, safeWalkable.length - 1));
    var rogueSpawns = [bestRogue];
    occupied[keyOf(bestRogue.col, bestRogue.row)] = 'rogue';

    for (var rAdd = 1; rAdd < targetRogueCount; rAdd++) {
      var bestExtra = null;
      var bestExtraScore = -999;
      for (var rci = 0; rci < safeWalkable.length; rci++) {
        var cand = safeWalkable[rci];
        if (occupied[keyOf(cand.col, cand.row)]) continue;
        var dw = Math.abs(cand.col - warPos.col) + Math.abs(cand.row - warPos.row);
        if (dw < 3) continue;
        var minOther = 99;
        for (var oi = 0; oi < rogueSpawns.length; oi++) {
          var dr = Math.abs(cand.col - rogueSpawns[oi].col) + Math.abs(cand.row - rogueSpawns[oi].row);
          if (dr < minOther) minOther = dr;
        }
        var sc = dw + minOther * 0.5 - Math.abs(dw - desiredDist) * 0.3;
        if (sc > bestExtraScore) {
          bestExtraScore = sc;
          bestExtra = cand;
        }
      }
      if (bestExtra) {
        rogueSpawns.push(bestExtra);
        occupied[keyOf(bestExtra.col, bestExtra.row)] = 'rogue';
      }
    }

    var roguesList = rogueSpawns.map(function (rp, rIdx) {
      var rNames = ['Shadow Rogue', 'Shadow Flanker', 'Shadow Stalker', 'Shadow Executioner'];
      return makeRogueVillain(rp.col, rp.row, 3, Object.assign({}, rogueSpeedCfg, {
        id: rIdx === 0 ? 'rogue' : ('rogue_' + (rIdx + 1)),
        name: rNames[rIdx] || ('Shadow Hunter ' + (rIdx + 1))
      }));
    });

    // Place high-risk Ember Spike Traps & Sanctum Heal Springs strictly off hero/rogue/beam/occupied spots
    var trapPool = [];
    for (var trR = 1; trR <= innerMax; trR++) {
      for (var trC = 1; trC <= innerMax; trC++) {
        var tk = keyOf(trC, trR);
        if (occupied[tk] || beamSet[tk]) continue;
        var dWar = Math.abs(trC - warPos.col) + Math.abs(trR - warPos.row);
        if (dWar <= 1) continue;
        trapPool.push({ col: trC, row: trR });
      }
    }
    for (var spAdded = 0; spAdded < numSpikes && trapPool.length > 0; spAdded++) {
      var sIdx = Math.floor(rng() * trapPool.length);
      var spCell = trapPool.splice(sIdx, 1)[0];
      overrides.push({ col: spCell.col, row: spCell.row, type: 'spikes' });
      occupied[keyOf(spCell.col, spCell.row)] = 'spikes';
    }
    for (var hlAdded = 0; hlAdded < numHeals && trapPool.length > 0; hlAdded++) {
      var hIdx = Math.floor(rng() * trapPool.length);
      var hlCell = trapPool.splice(hIdx, 1)[0];
      overrides.push({ col: hlCell.col, row: hlCell.row, type: 'heal' });
      occupied[keyOf(hlCell.col, hlCell.row)] = 'heal';
    }

    var minRogueDist = 999;
    for (var rdi = 0; rdi < rogueSpawns.length; rdi++) {
      var rd = Math.abs(rogueSpawns[rdi].col - warPos.col) + Math.abs(rogueSpawns[rdi].row - warPos.row);
      if (rd < minRogueDist) minRogueDist = rd;
    }
    var actualDist = Math.max(1, minRogueDist - (bossStrikeCount > 0 ? 1 : 0));
    var baseSteps = solution.length;
    var activeStepsRemaining = Math.max(0, baseSteps - 1);
    var astralAdded = 0;
    var maxAstralCap = gridN >= 14 ? 14 : (gridN >= 12 ? 12 : 8);
    var insertPos = 0;
    while (actualDist <= estimateRogueTravel(activeStepsRemaining) + 3 && astralAdded < maxAstralCap) {
      var spliceAt = Math.min(insertPos, Math.max(0, solution.length - 1));
      solution.splice(spliceAt, 0, {
        type: 'astralAid',
        hint: astralAdded === 0
          ? 'Click Mage: Astral Aid [F] first to freeze the faster Shadow Rogue for 2 steps!'
          : 'Summon Astral Aid [F] again to extend the Time-Crystal lock on Shadow Rogue!'
      });
      astralAdded++;
      insertPos = spliceAt + 3;
      activeStepsRemaining = Math.max(0, activeStepsRemaining - 2);
    }
    var astralCharges = Math.max(isBossTrial || isGrandBoss || levelId >= 15 ? 2 : 1, astralAdded);
    var parSteps = Math.max(1, solution.length - astralAdded);

    var mossList = [];
    var mossCandidates = [
      [0, 2], [0, maxIdx - 2], [2, 0], [maxIdx - 2, 0],
      [maxIdx, 2], [maxIdx, maxIdx - 2], [2, maxIdx], [maxIdx - 2, maxIdx]
    ];
    mossCandidates.forEach(function (mc) {
      if (!occupied[keyOf(mc[0], mc[1])] && rng() < 0.72) {
        mossList.push(mc);
      }
    });

    var pIdx = levelId % PROC_PREFIXES.length;
    var nIdx = Math.floor(levelId / 2 + tier) % PROC_NOUNS.length;
    var titlePrefix = PROC_PREFIXES[pIdx].charAt(0).toUpperCase() + PROC_PREFIXES[pIdx].slice(1);
    var title = curated ? curated.title : ('The ' + titlePrefix + ' ' + PROC_NOUNS[nIdx]);
    var tagParts = [];
    if (gridN > 8) tagParts.push(gridN + '×' + gridN);
    if (isGrandBoss && bossBp) tagParts.push(bossBp.icon + ' ' + bossBp.name);
    else if (bossGarg && bossGarg.bossHp > 1) tagParts.push(bossGarg.bossHp + '-HP Boss');
    if (roguesList.length > 1) tagParts.push(roguesList.length + ' Shadow Rogues');
    if (useDualEmitter && chain2) tagParts.push('Twin Emitters');
    if (useSluice) tagParts.push('Sluice Lock');
    if (numSpikes > 0) tagParts.push(numSpikes + ' Spikes');
    if (rotatingObstacles.length > 0) tagParts.push('Rotating Baffles');
    if (movingPlatforms.length > 0) tagParts.push('Drift Platforms');
    if (shiftingEmitters.length > 0) tagParts.push('Shifting Sun');
    if (useSimultaneous) tagParts.push('Simultaneous');

    var levelModifiers = [];
    if (rotatingObstacles.length > 0) {
      levelModifiers.push({ id: 'mod_rotating', kind: 'rotatingObstacle', icon: '⚙️', label: 'Rotating Baffles', count: rotatingObstacles.length, interval: rotatingObstacles[0].interval });
    }
    if (movingPlatforms.length > 0) {
      levelModifiers.push({ id: 'mod_platform', kind: 'movingPlatform', icon: '🛶', label: 'Drift Platforms', count: movingPlatforms.length, interval: movingPlatforms[0].interval });
    }
    if (shiftingEmitters.length > 0) {
      levelModifiers.push({ id: 'mod_sunshift', kind: 'shiftingSunlight', icon: '☀️', label: 'Shifting Sunlight', count: shiftingEmitters.length, interval: shiftingEmitters[0].interval });
    }

    var subtitleStr = curated
      ? (isGrandBoss && bossBp ? ('GRAND BOSS · ' + bossBp.name + ' (' + bossBp.maxHp + ' HP) · ' + curated.subtitle) : curated.subtitle)
      : ((isGrandBoss ? ('GRAND BOSS · ' + (bossBp ? bossBp.name : 'Citadel Lord') + ' · ') : (isBossTrial ? 'Apex Boss Trial · ' : 'Endless Sanctum Horizon Tier ' + tier + ' · ')) + gridN + '×' + gridN + (useSimultaneous ? ' · Simultaneous Beam Trial' : ''));

    return {
      level: {
        id: levelId,
        gridSize: gridN,
        procedural: levelId > 100,
        curatedChapter: levelId <= 100,
        isBossTrial: isBossTrial,
        isGrandBoss: isGrandBoss,
        bossBlueprintId: bossBp ? bossBp.bossId : null,
        bossTitle: isGrandBoss && bossBp ? (bossBp.icon + ' ' + bossBp.name + ' · ' + bossBp.title) : (isBossTrial ? ('Apex Boss Trial · ' + title) : null),
        difficultyTier: tier,
        perfOffset: curveCfg.perfOffset,
        performanceTier: curveCfg.perfTier,
        scaledGargoyles: gargoyles.length,
        scaledRogues: roguesList.length,
        bounceComplexity: allChainMirrors.length,
        modifiers: levelModifiers,
        name: title,
        title: title,
        goal: (isGrandBoss ? '👑 GRAND BOSS · ' : (isBossTrial ? '🔥 BOSS TRIAL · ' : (levelId > 100 ? 'Endless ' + levelId + ' · ' : 'Ch. ' + levelId + ' · '))) + (tagParts.join(' · ') || 'Align Sunbeams') + ' (' + gargoyles.length + ' Gargoyles · ' + roguesList.length + ' Rogue' + (roguesList.length > 1 ? 's' : '') + ')',
        subtitle: subtitleStr,
        objective: 'Outsmart ' + (roguesList.length > 1 ? (roguesList.length + ' ' + rogueSpeedCfg.label + ' Shadow Rogues') : ('the ' + rogueSpeedCfg.label + ' Shadow Rogue')) + ' across the ' + gridN + '×' + gridN + ' board and defeat all ' + gargoyles.length + ' Gargoyles using ' + (tagParts.join(', ') || 'Prism Mirrors') + '.',
        parTurns: parSteps,
        maxParTurns: parSteps,
        parSteps: parSteps,
        rogueSpeed: rogueSpeedCfg.speed,
        rogueSurgeEvery: rogueSpeedCfg.surgeEvery,
        simultaneousBeam: !!useSimultaneous,
        requireWaterLock: !!useSluice,
        braziers: getCornerBraziers(gridN),
        tiles: makeGrid(mossList, overrides, gridN),
        heroes: [makeHero('warrior', warPos.col, warPos.row, 1)],
        rogue: roguesList[0],
        rogues: roguesList,
        astralAid: makeAstralAid(astralCharges),
        gargoyles: gargoyles,
        emitters: emitters,
        mirrors: mirrors,
        gearRows: gearRows,
        sluiceGates: sluiceGates,
        rotatingObstacles: rotatingObstacles,
        movingPlatforms: movingPlatforms,
        shiftingEmitters: shiftingEmitters,
        waterLock: waterLock,
        pendulum: null,
        ferry: null,
        exit: {
          col: Math.floor(gridN / 2),
          row: 0,
          unlocked: false,
          exitOnClear: true,
          requireAllHeroes: false,
          requireWaterLock: !!useSluice
        }
      },
      solution: solution
    };
  }

  function buildTransformedFallbackLevel(levelId) {
    var curated = CURATED_CHAPTER_SPECS[levelId] || null;
    var isBossTrial = curated ? curated.isBoss : (levelId >= 9 && (levelId % 3 === 0 || levelId === 50 || levelId === 100));
    var baseIdx = isBossTrial ? (5 + ((levelId + 1) % 4)) : (5 + ((levelId - 9) % 4));
    var cloned = deepClone(LEVELS[baseIdx]);
    var rawSol = deepClone(LEVEL_SOLUTIONS[baseIdx]);
    var rSpeed = getRogueSpeedConfig(levelId);
    cloned.id = levelId;
    cloned.gridSize = 8;
    cloned.procedural = levelId > 100;
    cloned.curatedChapter = levelId <= 100;
    cloned.isBossTrial = isBossTrial;
    cloned.difficultyTier = Math.floor((levelId - 9) / 3) + 1;
    cloned.rogueSpeed = rSpeed.speed;
    cloned.rogueSurgeEvery = rSpeed.surgeEvery;
    if (cloned.rogue) {
      cloned.rogue.speed = rSpeed.speed;
      cloned.rogue.surgeEvery = rSpeed.surgeEvery;
      cloned.rogue.stepCounter = 0;
    }

    var sol = rawSol;
    var astralCount = 0;
    if (rSpeed.speed > 1 || rSpeed.surgeEvery > 0) {
      var rebuiltSol = [];
      var frozenLeft = 0;
      var nonAstralSteps = rawSol.filter(function (s) { return s.type !== 'astralAid'; });
      for (var si = 0; si < nonAstralSteps.length; si++) {
        var isFinalStep = (si === nonAstralSteps.length - 1);
        if (!isFinalStep && frozenLeft <= 0) {
          rebuiltSol.push({
            type: 'astralAid',
            hint: 'Cast Mage: Astral Aid [F] to freeze the accelerated Shadow Rogue for 2 steps!'
          });
          astralCount++;
          frozenLeft = 2;
        }
        rebuiltSol.push(nonAstralSteps[si]);
        if (frozenLeft > 0) frozenLeft -= 1;
      }
      sol = rebuiltSol;
      cloned.astralAid = makeAstralAid(Math.max(cloned.astralAid ? cloned.astralAid.charges : 1, astralCount));
    }

    var pIdx = levelId % PROC_PREFIXES.length;
    var nIdx = (levelId + 5) % PROC_NOUNS.length;
    var titlePrefix = PROC_PREFIXES[pIdx].charAt(0).toUpperCase() + PROC_PREFIXES[pIdx].slice(1);
    cloned.name = curated ? curated.title : ('The ' + titlePrefix + ' ' + PROC_NOUNS[nIdx]);
    cloned.title = cloned.name;
    cloned.bossTitle = isBossTrial ? ('Apex Boss Trial · ' + cloned.name) : null;
    cloned.subtitle = curated ? curated.subtitle : (isBossTrial ? 'Apex Boss Trial · Surging Shadow Rogue' : cloned.subtitle);
    cloned.goal = (isBossTrial ? '🔥 BOSS TRIAL · ' : ('Ch. ' + levelId + ' · ')) + cloned.goal;
    return { level: cloned, solution: sol };
  }

  function generateProceduralLevel(levelId, perfOverride) {
    var id = Math.max(9, Math.floor(Number(levelId) || 9));
    for (var attempt = 0; attempt < 96; attempt++) {
      var built = buildProceduralFromSkeleton(id, attempt, perfOverride);
      if (built && built.level && built.solution && built.solution.length > 0) {
        return built;
      }
    }
    return buildTransformedFallbackLevel(id);
  }

  // Materialize all 92 additional curated chapters (Levels 9..100, total 100 curated chapters) up front!
  for (var chapId = 9; chapId <= 100; chapId++) {
    var generatedChapter = generateProceduralLevel(chapId);
    LEVELS[chapId] = generatedChapter.level;
    LEVEL_SOLUTIONS[chapId] = generatedChapter.solution;
  }

  function getLevelDefinition(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    if (LEVELS[id]) {
      return LEVELS[id];
    }
    var generated = generateProceduralLevel(id);
    LEVELS[id] = generated.level;
    LEVEL_SOLUTIONS[id] = generated.solution;
    return LEVELS[id];
  }

  function buildLevelWithPerformance(levelId, perfOverride) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    if (id <= 8) return deepClone(LEVELS[id]);
    var generated = generateProceduralLevel(id, perfOverride);
    LEVELS[id] = generated.level;
    LEVEL_SOLUTIONS[id] = generated.solution;
    return LEVELS[id];
  }

  function syncLevelToPlayerPerformance(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    if (id <= 8) return LEVELS[id];
    var curPerf = getPlayerPerformanceProfile();
    var existing = LEVELS[id];
    if (!existing || existing.perfOffset !== curPerf.perfOffset) {
      return buildLevelWithPerformance(id, curPerf);
    }
    return existing;
  }

  function getSolution(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    if (!LEVEL_SOLUTIONS[id]) {
      getLevelDefinition(id);
    }
    return LEVEL_SOLUTIONS[id] || [];
  }

  function cloneLevel(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var src = getLevelDefinition(id);
    return deepClone(src);
  }

  window.GAME.LEVELS = LEVELS;
  window.GAME.LEVEL_COUNT = 100; // 100 Curated Chapters (every 3rd + Lv 50 + Lv 100 is a Boss Trial); 101+ endless!
  window.GAME.UNLIMITED_LEVELS = true;
  window.GAME.LEVEL_SOLUTIONS = LEVEL_SOLUTIONS;
  window.GAME.CURATED_CHAPTER_SPECS = CURATED_CHAPTER_SPECS;
  window.GAME.getRogueSpeedConfig = getRogueSpeedConfig;
  window.GAME.getPlayerPerformanceProfile = getPlayerPerformanceProfile;
  window.GAME.getDifficultyCurveConfig = getDifficultyCurveConfig;
  window.GAME.getLevelDefinition = getLevelDefinition;
  window.GAME.buildLevelWithPerformance = buildLevelWithPerformance;
  window.GAME.syncLevelToPlayerPerformance = syncLevelToPlayerPerformance;
  window.GAME.getSolution = getSolution;
  window.GAME.cloneLevel = cloneLevel;
  window.GAME.rerollProceduralLevel = function (levelId, verifyFn, perfOverride) {
    var id = Math.max(9, Math.floor(Number(levelId) || 9));
    for (var attempt = 1; attempt < 96; attempt++) {
      var built = buildProceduralFromSkeleton(id, attempt, perfOverride);
      if (built && built.level && built.solution && built.solution.length > 0) {
        LEVELS[id] = built.level;
        LEVEL_SOLUTIONS[id] = built.solution;
        if (typeof verifyFn !== 'function' || verifyFn(id)) {
          return built.level;
        }
      }
    }
    return null;
  };
  window.GAME.buildFallbackLevel = function (levelId) {
    var id = Math.max(9, Math.floor(Number(levelId) || 9));
    var fb = buildTransformedFallbackLevel(id);
    LEVELS[id] = fb.level;
    LEVEL_SOLUTIONS[id] = fb.solution;
    return deepClone(fb.level);
  };
})();
