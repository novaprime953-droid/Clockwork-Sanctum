/**
 * Clockwork Sanctum: Boss Battle Manager (js/boss-manager.js)
 * Triggers full Boss Encounters every 10 levels (Lv 10, 20, 30, 40, 50, 60...),
 * managing boss-specific attack patterns, telegraphed hazards, phase transitions,
 * interruptible abilities, and HUD Boss Health Bar telemetry.
 * Exposes: window.GAME.BossManager
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var BOSS_BLUEPRINTS = [
    {
      milestone: 10,
      bossId: 'boss_ignis_sentinel',
      name: 'Ignis Sentinel',
      title: 'Solar Forge Colossus',
      archetype: 'sun_ward',
      icon: '🔥',
      accentHex: '#FF7A38',
      baseHp: 2,
      damage: 4,
      cycleInterval: 2,
      mechanicsDesc: 'Telegraphs Ember Nova cross-blasts & raises molten armor every 2 steps.',
      patterns: [
        { id: 'ember_telegraph', label: 'Charging Ember Nova', kind: 'telegraph_cross', radius: 1 },
        { id: 'ember_nova', label: 'Ember Nova Blast!', kind: 'damage_cross', damage: 4 },
        { id: 'shield_pulse', label: 'Solar Armor Pulse', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 20,
      bossId: 'boss_tidal_leviathan',
      name: 'Tidal Leviathan',
      title: 'Aqueduct Maelstrom Warden',
      archetype: 'tidal_surge',
      icon: '🌊',
      accentHex: '#38C8FF',
      baseHp: 3,
      damage: 4,
      cycleInterval: 2,
      mechanicsDesc: 'Launches Tidal Cross-Waves & rallies Shadow Rogues across flooded stone.',
      patterns: [
        { id: 'wave_telegraph', label: 'Gathering Maelstrom', kind: 'telegraph_cross', radius: 1 },
        { id: 'tidal_slam', label: 'Tidal Maelstrom Slam!', kind: 'damage_cross', damage: 4 },
        { id: 'rogue_rally', label: 'Shadow Tide Rally', kind: 'rally_rogues', heal: 3 }
      ]
    },
    {
      milestone: 30,
      bossId: 'boss_chronos_archon',
      name: 'Chronos Archon',
      title: 'Crown of Helios Sovereign',
      archetype: 'time_fracture',
      icon: '⏳',
      accentHex: '#C77DFF',
      baseHp: 3,
      damage: 4,
      cycleInterval: 2,
      mechanicsDesc: 'Warps Time-Rift Novas around the Knight & fortifies Crown Armor.',
      patterns: [
        { id: 'rift_telegraph', label: 'Charging Chronos Rift', kind: 'telegraph_ring', radius: 1 },
        { id: 'chronos_lash', label: 'Chronos Rift Burst!', kind: 'damage_cross', damage: 4 },
        { id: 'prism_ward', label: 'Astral Aegis Pulse', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 40,
      bossId: 'boss_obsidian_warden',
      name: 'Obsidian Warden',
      title: 'Phoenix Citadel Dreadnought',
      archetype: 'obsidian_bastion',
      icon: '🛡️',
      accentHex: '#FF4B6E',
      baseHp: 3,
      damage: 5,
      cycleInterval: 2,
      mechanicsDesc: 'Slams Obsidian Quakes around heroes & rallies Shadow Assassins.',
      patterns: [
        { id: 'quake_telegraph', label: 'Charging Spikequake', kind: 'telegraph_ring', radius: 1 },
        { id: 'warden_cleave', label: 'Obsidian Spikequake!', kind: 'damage_cross', damage: 5 },
        { id: 'rogue_rally', label: 'Citadel War Horn', kind: 'rally_rogues', heal: 4 }
      ]
    },
    {
      milestone: 50,
      bossId: 'boss_sovereign_overlord',
      name: 'Sovereign Overlord',
      title: 'Apex Lord of the Living Board',
      archetype: 'sovereign_eclipse',
      icon: '👑',
      accentHex: '#FFD23F',
      baseHp: 4,
      damage: 5,
      cycleInterval: 2,
      mechanicsDesc: 'Unleashes Eclipse Novas, Citadel Quakes & Shadow Escort Rallies!',
      patterns: [
        { id: 'eclipse_telegraph', label: 'Charging Eclipse Nova', kind: 'telegraph_ring', radius: 1 },
        { id: 'eclipse_nova', label: 'Eclipse Nova Cataclysm!', kind: 'damage_cross', damage: 5 },
        { id: 'rogue_rally', label: 'Sovereign Shadow Command', kind: 'rally_rogues', heal: 4 },
        { id: 'solar_siphon', label: 'Crown Aegis Recharge', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 60,
      bossId: 'boss_aether_colossus',
      name: 'Aether Colossus',
      title: 'Tempest Spire Automaton',
      archetype: 'aether_storm',
      icon: '⚡',
      accentHex: '#5CE1E6',
      baseHp: 4,
      damage: 5,
      cycleInterval: 2,
      mechanicsDesc: 'Fires Voltaic Cross-Surges & recharges Aether Armor every 2 steps.',
      patterns: [
        { id: 'voltaic_telegraph', label: 'Charging Voltaic Surge', kind: 'telegraph_cross', radius: 1 },
        { id: 'voltaic_discharge', label: 'Aether Lightning Surge!', kind: 'damage_cross', damage: 5 },
        { id: 'aether_plate', label: 'Stormglass Aegis Pulse', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 70,
      bossId: 'boss_inferno_sphinx',
      name: 'Inferno Sphinx',
      title: 'Molten Riddle Guardian',
      archetype: 'inferno_curse',
      icon: '🦁',
      accentHex: '#FF5E36',
      baseHp: 4,
      damage: 5,
      cycleInterval: 2,
      mechanicsDesc: 'Breathes Scorching Solar Cross-Rings & rallies Shadow Stalkers.',
      patterns: [
        { id: 'sphinx_telegraph', label: 'Charging Solar Roar', kind: 'telegraph_ring', radius: 1 },
        { id: 'sphinx_blaze', label: 'Inferno Riddle Blaze!', kind: 'damage_cross', damage: 5 },
        { id: 'rogue_rally', label: 'Pyre Hound Call', kind: 'rally_rogues', heal: 4 }
      ]
    },
    {
      milestone: 80,
      bossId: 'boss_void_chronomancer',
      name: 'Void Chronomancer',
      title: '14×14 Rift-Clockwork Regent',
      archetype: 'void_hourglass',
      icon: '🌀',
      accentHex: '#A66CFF',
      baseHp: 5,
      damage: 6,
      cycleInterval: 2,
      mechanicsDesc: 'Tears Void Cross-Rifts around Heroes & heals Shadow Squadrons.',
      patterns: [
        { id: 'void_telegraph', label: 'Opening Chrono-Singularity', kind: 'telegraph_ring', radius: 1 },
        { id: 'void_rupture', label: 'Void Singularity Rupture!', kind: 'damage_cross', damage: 6 },
        { id: 'rogue_rally', label: 'Void Veil Command', kind: 'rally_rogues', heal: 5 },
        { id: 'time_armor', label: 'Temporal Armor Fold', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 90,
      bossId: 'boss_celestial_behemoth',
      name: 'Celestial Behemoth',
      title: 'Starforge Titan of the Sanctum',
      archetype: 'astral_juggernaut',
      icon: '☄️',
      accentHex: '#FF8A5B',
      baseHp: 5,
      damage: 6,
      cycleInterval: 2,
      mechanicsDesc: 'Drops Meteor Cross-Impacts & reinforces impenetrable Crown Plating.',
      patterns: [
        { id: 'meteor_telegraph', label: 'Locking Starfall Cross', kind: 'telegraph_ring', radius: 1 },
        { id: 'meteor_slam', label: 'Celestial Starfall Slam!', kind: 'damage_cross', damage: 6 },
        { id: 'rogue_rally', label: 'Eclipse Phalanx Rally', kind: 'rally_rogues', heal: 5 },
        { id: 'star_carapace', label: 'Starforge Plating', kind: 'shield_pulse' }
      ]
    },
    {
      milestone: 100,
      bossId: 'boss_helios_eternity',
      name: 'Helios Eternity',
      title: 'Grand Emperor of the 100th Citadel',
      archetype: 'eternal_crown',
      icon: '🌞',
      accentHex: '#FFE14D',
      baseHp: 6,
      damage: 6,
      cycleInterval: 2,
      mechanicsDesc: 'Unleashes 6-HP Eternal Novas, Shadow Overlord Rallies & Solar Siphons!',
      patterns: [
        { id: 'eternal_telegraph', label: 'Charging Eternal Solar Nova', kind: 'telegraph_ring', radius: 1 },
        { id: 'eternal_cataclysm', label: 'Helios Eternity Cataclysm!', kind: 'damage_cross', damage: 6 },
        { id: 'rogue_rally', label: 'Legion of Shadows Rally', kind: 'rally_rogues', heal: 6 },
        { id: 'eternal_aegis', label: 'Immortal Crown Aegis', kind: 'shield_pulse' }
      ]
    }
  ];

  function isBossLevel(levelId) {
    var id = Math.floor(Number(levelId) || 0);
    return id >= 10 && (id % 10 === 0);
  }

  function getBossBlueprint(levelId) {
    var id = Math.max(10, Math.floor(Number(levelId) || 10));
    var idx = Math.floor((id - 10) / 10);
    var base = BOSS_BLUEPRINTS[Math.min(BOSS_BLUEPRINTS.length - 1, idx % BOSS_BLUEPRINTS.length)];
    var endlessLoop = Math.floor(idx / BOSS_BLUEPRINTS.length);
    var scaledHp = Math.min(6, base.baseHp + endlessLoop);
    var scaledDmg = Math.min(7, base.damage + endlessLoop);
    return Object.assign({}, base, {
      levelId: id,
      tier: idx + 1,
      maxHp: scaledHp,
      damage: scaledDmg,
      patterns: base.patterns.map(function (p) { return Object.assign({}, p); })
    });
  }

  function findPrimaryBossGargoyle(simState) {
    if (!simState || !Array.isArray(simState.gargoyles) || simState.gargoyles.length === 0) {
      return null;
    }
    for (var i = 0; i < simState.gargoyles.length; i++) {
      if (simState.gargoyles[i] && simState.gargoyles[i].isBoss) {
        return simState.gargoyles[i];
      }
    }
    return simState.gargoyles[0];
  }

  function findWarrior(simState) {
    if (!simState || !Array.isArray(simState.heroes)) return null;
    for (var i = 0; i < simState.heroes.length; i++) {
      var h = simState.heroes[i];
      if (h && (h.id === 'warrior' || h.type === 'warrior')) return h;
    }
    return simState.heroes[0] || null;
  }

  function computeTelegraphCells(simState, bossEntity, kind, radius) {
    var gridN = (simState && simState.gridSize) || 8;
    var cells = [];
    var seen = {};
    var warrior = findWarrior(simState);
    var anchors = [];
    if (warrior && !warrior.defeated) anchors.push({ col: warrior.col, row: warrior.row });
    if (bossEntity && !bossEntity.defeated) anchors.push({ col: bossEntity.col, row: bossEntity.row });

    var r = Math.max(1, radius || 1);
    var offsets = kind === 'telegraph_ring'
      ? [{ dc: 0, dr: 0 }, { dc: 1, dr: 0 }, { dc: -1, dr: 0 }, { dc: 0, dr: 1 }, { dc: 0, dr: -1 }]
      : [{ dc: 1, dr: 0 }, { dc: -1, dr: 0 }, { dc: 0, dr: 1 }, { dc: 0, dr: -1 }];

    for (var ai = 0; ai < anchors.length; ai++) {
      var anc = anchors[ai];
      for (var oi = 0; oi < offsets.length; oi++) {
        var c = anc.col + offsets[oi].dc * r;
        var row = anc.row + offsets[oi].dr * r;
        if (c < 0 || c >= gridN || row < 0 || row >= gridN) continue;
        var k = c + ',' + row;
        if (!seen[k]) {
          seen[k] = true;
          cells.push({ col: c, row: row });
        }
      }
    }
    return cells;
  }

  function createBattleState(levelId, simState) {
    if (!isBossLevel(levelId)) return null;
    var bp = getBossBlueprint(levelId);
    var targetGarg = findPrimaryBossGargoyle(simState);
    var targetHp = bp.maxHp;

    if (targetGarg) {
      targetGarg.isBoss = true;
      targetGarg.isGrandBoss = true;
      targetGarg.bossMaxHp = Math.max(bp.maxHp, Number(targetGarg.bossMaxHp) || bp.maxHp);
      targetGarg.bossHp = Math.max(bp.maxHp, Number(targetGarg.bossHp) || bp.maxHp);
      targetGarg.name = bp.name;
      targetHp = targetGarg.bossHp;
    }

    var maxHp = targetGarg ? targetGarg.bossMaxHp : bp.maxHp;
    var firstPattern = bp.patterns[0];

    return {
      active: true,
      levelId: bp.levelId,
      bossId: bp.bossId,
      entityId: targetGarg ? targetGarg.id : 'g1',
      name: bp.name,
      title: bp.title,
      archetype: bp.archetype,
      icon: bp.icon,
      accentHex: bp.accentHex,
      mechanicsDesc: bp.mechanicsDesc,
      hp: targetHp,
      maxHp: maxHp,
      damage: bp.damage,
      phase: 1,
      shieldActive: targetHp > 1,
      turnCounter: 0,
      cycleIndex: 0,
      patterns: bp.patterns,
      currentPattern: firstPattern,
      nextPattern: bp.patterns[1] || firstPattern,
      telegraphedCells: [],
      staggeredTurns: 0,
      frozenTurns: 0,
      interruptCount: 0,
      lastAttackName: null,
      lastAttackMessage: bp.name + ' commands the sanctum! Strike [X] to crack its ' + maxHp + '-HP Crown Armor!',
      defeated: false
    };
  }

  function syncBossHealth(simState) {
    if (!simState || !simState.bossBattle || !simState.bossBattle.active) return null;
    var bb = simState.bossBattle;
    var bossEnt = null;
    if (Array.isArray(simState.gargoyles)) {
      for (var i = 0; i < simState.gargoyles.length; i++) {
        var g = simState.gargoyles[i];
        if (g && (g.id === bb.entityId || g.isBoss)) {
          bossEnt = g;
          break;
        }
      }
    }
    if (bossEnt) {
      if (bossEnt.defeated) {
        bb.hp = 0;
        bb.defeated = true;
        bb.shieldActive = false;
        bb.telegraphedCells = [];
      } else {
        bb.hp = Math.max(0, typeof bossEnt.bossHp === 'number' ? bossEnt.bossHp : 1);
        bb.maxHp = Math.max(bb.maxHp || 1, typeof bossEnt.bossMaxHp === 'number' ? bossEnt.bossMaxHp : bb.hp);
        bb.shieldActive = bb.hp > 1;
        bb.phase = bb.hp <= Math.ceil(bb.maxHp / 2) ? 2 : 1;
      }
    }
    if (simState.victory) {
      bb.hp = 0;
      bb.defeated = true;
      bb.shieldActive = false;
      bb.telegraphedCells = [];
    }
    return bb;
  }

  function onBossStruck(simState, bossEntity, opts) {
    if (!simState || !simState.bossBattle || !simState.bossBattle.active) return null;
    var bb = simState.bossBattle;
    var prevPhase = bb.phase;
    var hadTelegraph = Array.isArray(bb.telegraphedCells) && bb.telegraphedCells.length > 0;

    syncBossHealth(simState);

    bb.interruptCount = (bb.interruptCount || 0) + 1;
    bb.staggeredTurns = Math.max(bb.staggeredTurns || 0, 1);
    bb.telegraphedCells = [];

    if (bb.defeated || bb.hp <= 0) {
      bb.lastAttackName = 'Boss Vanquished';
      bb.lastAttackMessage = bb.icon + ' ' + bb.name + ' shattered!';
      return { interrupted: hadTelegraph, phaseChanged: false, defeated: true, message: bb.lastAttackMessage };
    }

    var phaseChanged = bb.phase > prevPhase;
    if (phaseChanged) {
      bb.lastAttackName = 'Phase 2 Enraged';
      bb.lastAttackMessage = bb.icon + ' ' + bb.name + ' enters ENRAGED Phase 2 (' + bb.hp + '/' + bb.maxHp + ' HP)!';
    } else if (hadTelegraph) {
      bb.lastAttackName = 'Pattern Interrupted';
      bb.lastAttackMessage = '⚔️ Interrupted ' + bb.name + '\'s attack! (' + bb.hp + '/' + bb.maxHp + ' HP left)';
    } else {
      bb.lastAttackName = 'Armor Cracked';
      bb.lastAttackMessage = '⚔️ Cracked ' + bb.name + '\'s Crown Armor! (' + bb.hp + '/' + bb.maxHp + ' HP left)';
    }

    return {
      interrupted: hadTelegraph,
      phaseChanged: phaseChanged,
      defeated: false,
      hp: bb.hp,
      maxHp: bb.maxHp,
      message: bb.lastAttackMessage,
      instant: !!(opts && opts.instant)
    };
  }

  function stepBossTurn(simState, actionType, instant) {
    if (!simState || !simState.bossBattle || !simState.bossBattle.active) return null;
    var bb = syncBossHealth(simState);
    if (!bb || bb.defeated || simState.victory || simState.defeated) return null;

    // Astral Aid freezes Boss pattern cadence alongside the Shadow Rogue
    if (actionType === 'astralAid') {
      bb.frozenTurns = Math.max(bb.frozenTurns || 0, 1);
      bb.staggeredTurns = Math.max(bb.staggeredTurns || 0, 1);
      bb.telegraphedCells = [];
      bb.lastAttackName = 'Time-Locked';
      bb.lastAttackMessage = '⏳ Starlight Time-Crystal briefly froze ' + bb.name + '\'s pattern!';
      return { event: 'time_locked', message: bb.lastAttackMessage, tone: 'info' };
    }

    bb.turnCounter = (bb.turnCounter || 0) + 1;

    if (actionType === 'attack' && bb.staggeredTurns > 0) {
      return { event: 'staggered', message: null, tone: 'info' };
    }

    if (bb.frozenTurns > 0) {
      bb.frozenTurns -= 1;
    }
    if (bb.staggeredTurns > 0) {
      bb.staggeredTurns -= 1;
      return { event: 'staggered', message: null, tone: 'info' };
    }

    var patterns = Array.isArray(bb.patterns) && bb.patterns.length > 0 ? bb.patterns : BOSS_BLUEPRINTS[0].patterns;
    var curPat = patterns[bb.cycleIndex % patterns.length];
    var nextPat = patterns[(bb.cycleIndex + 1) % patterns.length];
    bb.currentPattern = curPat;
    bb.nextPattern = nextPat;
    bb.cycleIndex = (bb.cycleIndex + 1) % patterns.length;

    var bossEnt = findPrimaryBossGargoyle(simState);
    var warrior = findWarrior(simState);
    var res = {
      event: curPat.kind,
      patternId: curPat.id,
      label: curPat.label,
      hitWarrior: false,
      damageDealt: 0,
      message: null,
      tone: 'warn'
    };

    if (curPat.kind === 'telegraph_cross' || curPat.kind === 'telegraph_ring') {
      bb.telegraphedCells = computeTelegraphCells(simState, bossEnt, curPat.kind, curPat.radius || 1);
      bb.lastAttackName = curPat.label;
      bb.lastAttackMessage = bb.icon + ' ' + bb.name + ': ' + curPat.label + ' — Dodge or Strike [X]!';
      res.message = bb.lastAttackMessage;
      return res;
    }

    if (curPat.kind === 'damage_cross') {
      var zones = Array.isArray(bb.telegraphedCells) && bb.telegraphedCells.length > 0
        ? bb.telegraphedCells
        : computeTelegraphCells(simState, bossEnt, 'telegraph_cross', 1);
      bb.telegraphedCells = [];

      var struckWarrior = false;
      if (warrior && !warrior.defeated) {
        for (var zi = 0; zi < zones.length; zi++) {
          if (zones[zi].col === warrior.col && zones[zi].row === warrior.row) {
            struckWarrior = true;
            break;
          }
        }
      }

      if (struckWarrior && warrior) {
        if ((simState.aegisShield || 0) > 0) {
          simState.aegisShield -= 1;
          bb.lastAttackName = curPat.label + ' (Blocked)';
          bb.lastAttackMessage = '🛡️ Aegis Ward absorbed ' + bb.name + "'s " + curPat.label + '!';
          res.message = bb.lastAttackMessage;
          res.tone = 'gold';
          if (!instant && root.GAME.Audio && typeof root.GAME.Audio.playAstralAid === 'function') {
            root.GAME.Audio.playAstralAid();
          }
          if (!instant && root.GAME.VfxManager && typeof root.GAME.VfxManager.spawnCombatSpark === 'function') {
            var gs = (simState.gridSize || 8);
            var ts = (root.GAME.CONFIG && root.GAME.CONFIG.TILE_SIZE) || 2;
            var half = (gs - 1) * 0.5;
            root.GAME.VfxManager.spawnCombatSpark({ x: (warrior.col - half) * ts, y: 0.75, z: (warrior.row - half) * ts }, 0xC89BFF);
          }
          return res;
        }
        var dmg = Math.max(2, (curPat.damage || bb.damage || 4) + (bb.phase >= 2 ? 1 : 0));
        var maxHeroHp = warrior.maxHp || 24;
        warrior.hp = Math.max(0, (typeof warrior.hp === 'number' ? warrior.hp : maxHeroHp) - dmg);
        res.hitWarrior = true;
        res.damageDealt = dmg;
        if (warrior.hp <= 0) {
          warrior.defeated = true;
          warrior.alive = false;
          simState.defeated = true;
          simState.ambushed = false;
          simState.defeatReason = 'boss';
          bb.lastAttackName = curPat.label;
          bb.lastAttackMessage = '💥 ' + curPat.label + ' felled your Knight! Press [Z] to Undo or [R] to Retry.';
        } else {
          bb.lastAttackName = curPat.label;
          bb.lastAttackMessage = bb.icon + ' ' + curPat.label + ' grazed Knight (-' + dmg + ' HP · ' + warrior.hp + '/' + maxHeroHp + ')!';
        }
        res.message = bb.lastAttackMessage;
        if (!instant && root.GAME.Audio && typeof root.GAME.Audio.playTrapHurt === 'function') {
          root.GAME.Audio.playTrapHurt();
        }
        if (!instant && root.GAME.Haptics && typeof root.GAME.Haptics.warning === 'function') {
          root.GAME.Haptics.warning();
        }
      } else {
        bb.lastAttackName = curPat.label + ' (Dodged)';
        bb.lastAttackMessage = '✨ Dodged ' + bb.name + '\'s ' + curPat.label + '!';
        res.message = bb.lastAttackMessage;
        res.tone = 'info';
      }
      return res;
    }

    if (curPat.kind === 'rally_rogues') {
      bb.telegraphedCells = [];
      var rogues = Array.isArray(simState.rogues) && simState.rogues.length > 0
        ? simState.rogues
        : (simState.rogue ? [simState.rogue] : []);
      var healedCount = 0;
      for (var ri = 0; ri < rogues.length; ri++) {
        var rg = rogues[ri];
        if (!rg || rg.banished) continue;
        var rMax = rg.maxHp || 18;
        if (typeof rg.hp === 'number' && rg.hp < rMax) {
          rg.hp = Math.min(rMax, rg.hp + (curPat.heal || 3));
        }
        healedCount++;
      }
      bb.lastAttackName = curPat.label;
      bb.lastAttackMessage = bb.icon + ' ' + bb.name + ' uses ' + curPat.label + ' (' + healedCount + ' Shadow Hunter' + (healedCount === 1 ? '' : 's') + ' rallied)!';
      res.message = bb.lastAttackMessage;
      return res;
    }

    // shield_pulse or fallback
    bb.telegraphedCells = [];
    bb.lastAttackName = curPat.label;
    bb.lastAttackMessage = bb.icon + ' ' + bb.name + ' pulses ' + curPat.label + ' — Strike [X] to break Crown Armor!';
    res.message = bb.lastAttackMessage;
    res.tone = 'info';
    return res;
  }

  function getHudSnapshot(simState) {
    if (!simState || !simState.bossBattle || !simState.bossBattle.active) return null;
    var bb = syncBossHealth(simState);
    if (!bb) return null;
    var maxHp = Math.max(1, bb.maxHp || 1);
    var hp = Math.max(0, Math.min(maxHp, bb.hp || 0));
    return {
      active: true,
      levelId: bb.levelId,
      bossId: bb.bossId,
      name: bb.name,
      title: bb.title,
      archetype: bb.archetype,
      icon: bb.icon,
      accentHex: bb.accentHex,
      hp: hp,
      maxHp: maxHp,
      hpPct: Math.round((hp / maxHp) * 100),
      phase: bb.phase || 1,
      phaseLabel: bb.defeated ? 'VANQUISHED' : (bb.phase >= 2 ? 'PHASE 2 · ENRAGED' : 'PHASE 1 · ARMORED'),
      shieldActive: !!bb.shieldActive,
      patternLabel: bb.lastAttackName || (bb.currentPattern && bb.currentPattern.label) || 'Guarding Sanctum',
      nextPatternLabel: (bb.nextPattern && bb.nextPattern.label) || '',
      message: bb.lastAttackMessage || bb.mechanicsDesc,
      telegraphedCells: Array.isArray(bb.telegraphedCells) ? bb.telegraphedCells.slice() : [],
      telegraphCount: Array.isArray(bb.telegraphedCells) ? bb.telegraphedCells.length : 0,
      frozenTurns: bb.frozenTurns || 0,
      staggeredTurns: bb.staggeredTurns || 0,
      defeated: !!bb.defeated
    };
  }

  root.GAME.BossManager = {
    BOSS_BLUEPRINTS: BOSS_BLUEPRINTS,
    isBossLevel: isBossLevel,
    getBossBlueprint: getBossBlueprint,
    createBattleState: createBattleState,
    syncBossHealth: syncBossHealth,
    onBossStruck: onBossStruck,
    stepBossTurn: stepBossTurn,
    getHudSnapshot: getHudSnapshot
  };
})();
