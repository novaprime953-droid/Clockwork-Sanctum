/**
 * Clockwork Sanctum: Daily Mission Manager
 * Generates 3 deterministic daily objectives per calendar date (e.g., "Shatter 5 gargoyles in one run"),
 * tracks live single-run & cumulative daily progress, and persists completion/claim state via
 * window.GAME.Progress localStorage ("cs_sanctum_save_v2").
 * Exposes: window.GAME.DailyMissions
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var STORAGE_KEY = 'cs_sanctum_save_v2';
  var SOLAR_FLARE_STREAK_TARGET = 5;

  var MISSION_POOL = [
    {
      id: 'run_garg_5',
      category: 'run_shatter',
      isSingleRun: true,
      icon: '💥',
      title: 'Prism Rampage',
      desc: 'Shatter 5 gargoyles in one run',
      target: 5,
      rewardShards: 75,
      rewardAstral: 1
    },
    {
      id: 'run_garg_4',
      category: 'run_shatter',
      isSingleRun: true,
      icon: '🗿',
      title: 'Solar Sweep',
      desc: 'Shatter 4 gargoyles in one run',
      target: 4,
      rewardShards: 55,
      rewardAstral: 0
    },
    {
      id: 'run_no_hint',
      category: 'run_mastery',
      isSingleRun: true,
      icon: '🧭',
      title: 'Pure Chronomancer',
      desc: 'Clear an island with 0 hints used',
      target: 1,
      rewardShards: 50,
      rewardAstral: 0
    },
    {
      id: 'daily_clears_3',
      category: 'clears',
      isSingleRun: false,
      icon: '🏝️',
      title: 'Island Conqueror',
      desc: 'Clear 3 Sky Islands today',
      target: 3,
      rewardShards: 65,
      rewardAstral: 1
    },
    {
      id: 'daily_boss_1',
      category: 'boss',
      isSingleRun: false,
      icon: '🔥',
      title: 'Apex Challenger',
      desc: 'Conquer a Boss Trial (every 3rd level)',
      target: 1,
      rewardShards: 85,
      rewardAstral: 1
    },
    {
      id: 'daily_par_2',
      category: 'par',
      isSingleRun: false,
      icon: '★',
      title: 'Clockwork Precision',
      desc: 'Earn 3-Star Par on 2 islands today',
      target: 2,
      rewardShards: 70,
      rewardAstral: 1
    },
    {
      id: 'daily_garg_8',
      category: 'total_shatter',
      isSingleRun: false,
      icon: '⚔️',
      title: 'Stonebreaker',
      desc: 'Defeat 8 Stone Gargoyles today',
      target: 8,
      rewardShards: 60,
      rewardAstral: 0
    },
    {
      id: 'daily_blind_1',
      category: 'rogue',
      isSingleRun: false,
      icon: '☀️',
      title: 'Radiant Ambush',
      desc: 'Sun-blind the Shadow Rogue in a beam',
      target: 1,
      rewardShards: 45,
      rewardAstral: 0
    },
    {
      id: 'daily_astral_2',
      category: 'astral',
      isSingleRun: false,
      icon: '✨',
      title: 'Astral Caller',
      desc: 'Cast Mage Astral Aid twice today',
      target: 2,
      rewardShards: 50,
      rewardAstral: 1
    },
    {
      id: 'daily_sluice_2',
      category: 'mechanism',
      isSingleRun: false,
      icon: '🌊',
      title: 'Aqueduct Engineer',
      desc: 'Open 2 Aqueduct Sluice Gates today',
      target: 2,
      rewardShards: 45,
      rewardAstral: 0
    }
  ];

  var _run = {
    active: false,
    levelId: 1,
    gargoylesDefeated: 0,
    hintsUsed: 0,
    astralUsed: 0,
    sluicesOpened: 0,
    sunBlinded: 0
  };

  function getProgressApi() {
    return root.GAME && root.GAME.Progress ? root.GAME.Progress : null;
  }

  function formatDateKey(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
  }

  function resolveDateKey(dateOverride) {
    if (typeof dateOverride === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(dateOverride)) {
      return dateOverride;
    }
    if (dateOverride instanceof Date) {
      return formatDateKey(dateOverride);
    }
    var prog = getProgressApi();
    if (prog && typeof prog.getCurrentDateKey === 'function') {
      return prog.getCurrentDateKey();
    }
    return formatDateKey(new Date());
  }

  function hashDateSeed(dateStr) {
    var str = 'cs_daily_' + String(dateStr || '');
    var h = 2166136261 >>> 0;
    for (var i = 0; i < str.length; i++) {
      h ^= str.charCodeAt(i);
      h = Math.imul(h, 16777619) >>> 0;
    }
    return h || 1337;
  }

  function mulberry32(seed) {
    var a = seed >>> 0;
    return function () {
      a = (a + 0x6D2B79F5) >>> 0;
      var t = Math.imul(a ^ (a >>> 15), 1 | a);
      t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
      return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
    };
  }

  function cloneTemplate(tpl, progressVal, claimedVal) {
    var prog = Math.max(0, Math.min(tpl.target, Number(progressVal) || 0));
    var completed = prog >= tpl.target;
    return {
      id: tpl.id,
      category: tpl.category,
      isSingleRun: !!tpl.isSingleRun,
      icon: tpl.icon,
      title: tpl.title,
      desc: tpl.desc,
      target: tpl.target,
      progress: prog,
      completed: completed,
      claimed: !!claimedVal,
      ready: completed && !claimedVal,
      rewardShards: tpl.rewardShards,
      rewardAstral: tpl.rewardAstral || 0
    };
  }

  function findTemplate(id) {
    for (var i = 0; i < MISSION_POOL.length; i++) {
      if (MISSION_POOL[i].id === id) return MISSION_POOL[i];
    }
    return null;
  }

  function generateDailyMissionIds(dateKey) {
    var rng = mulberry32(hashDateSeed(dateKey));

    var singleRunPool = MISSION_POOL.filter(function (m) {
      return m.isSingleRun;
    });
    var dailyPool = MISSION_POOL.filter(function (m) {
      return !m.isSingleRun;
    });

    // Guarantee at least 1 single-run feat (e.g. "Shatter 5 gargoyles in one run") + 2 distinct category missions
    var chosen = [];
    var usedCategories = {};

    var firstIdx = Math.floor(rng() * singleRunPool.length);
    var first = singleRunPool[firstIdx];
    chosen.push(first.id);
    usedCategories[first.category] = true;

    // Shuffle dailyPool + remaining singleRunPool deterministically
    var rest = dailyPool.concat(singleRunPool.filter(function (m) {
      return m.id !== first.id;
    }));
    for (var i = rest.length - 1; i > 0; i--) {
      var j = Math.floor(rng() * (i + 1));
      var tmp = rest[i];
      rest[i] = rest[j];
      rest[j] = tmp;
    }

    for (var k = 0; k < rest.length && chosen.length < 3; k++) {
      var candidate = rest[k];
      if (!usedCategories[candidate.category]) {
        chosen.push(candidate.id);
        usedCategories[candidate.category] = true;
      }
    }

    return chosen;
  }

  function readStoreFallback(dateKey) {
    try {
      if (typeof localStorage === 'undefined') {
        return { date: dateKey, missions: [], claimedIds: {} };
      }
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) return { date: dateKey, missions: [], claimedIds: {} };
      var parsed = JSON.parse(raw);
      return (parsed && parsed.dailyMissions) || { date: dateKey, missions: [], claimedIds: {} };
    } catch (e) {
      return { date: dateKey, missions: [], claimedIds: {} };
    }
  }

  function writeStoreFallback(store) {
    try {
      if (typeof localStorage === 'undefined') return;
      var raw = localStorage.getItem(STORAGE_KEY);
      var parsed = raw ? JSON.parse(raw) : {};
      parsed.dailyMissions = store;
      localStorage.setItem(STORAGE_KEY, JSON.stringify(parsed));
    } catch (e) {}
  }

  function loadAndSyncStore(dateOverride) {
    var dateKey = resolveDateKey(dateOverride);
    var prog = getProgressApi();
    var store = prog && typeof prog.getDailyMissionsStore === 'function'
      ? prog.getDailyMissionsStore(dateKey)
      : readStoreFallback(dateKey);

    var needsSave = false;
    if (!store || store.date !== dateKey || !Array.isArray(store.missions) || store.missions.length !== 3) {
      var ids = generateDailyMissionIds(dateKey);
      store = {
        date: dateKey,
        missions: ids.map(function (id) {
          return { id: id, progress: 0, completed: false, claimed: false };
        }),
        claimedIds: {}
      };
      needsSave = true;
    } else {
      store.claimedIds = store.claimedIds || {};
      store.missions = store.missions.map(function (entry) {
        var tpl = findTemplate(entry.id) || MISSION_POOL[0];
        var p = Math.max(0, Math.min(tpl.target, Number(entry.progress) || 0));
        var cl = !!(entry.claimed || store.claimedIds[tpl.id]);
        return {
          id: tpl.id,
          progress: p,
          completed: p >= tpl.target,
          claimed: cl
        };
      });
    }

    if (needsSave) {
      persistStore(store);
    }
    return store;
  }

  function persistStore(store) {
    var prog = getProgressApi();
    if (prog && typeof prog.setDailyMissionsStore === 'function') {
      prog.setDailyMissionsStore(store);
    } else {
      writeStoreFallback(store);
    }
  }

  function shiftDateKey(dateKey, deltaDays) {
    var parts = String(dateKey || '').split('-');
    if (parts.length !== 3) {
      return formatDateKey(new Date(Date.now() + deltaDays * 86400000));
    }
    var dt = new Date(Number(parts[0]), Number(parts[1]) - 1, Number(parts[2]));
    dt.setDate(dt.getDate() + deltaDays);
    return formatDateKey(dt);
  }

  function syncDailyStreak(dateOverride) {
    var today = resolveDateKey(dateOverride);
    var yesterday = shiftDateKey(today, -1);
    var prog = getProgressApi();

    if (prog && typeof prog.syncDailyLogin === 'function') {
      var sInfo = prog.syncDailyLogin(dateOverride);
      var streakDays = Math.max(1, Number((sInfo && sInfo.currentStreak) || 1));
      var justUnlocked = false;
      if (streakDays >= SOLAR_FLARE_STREAK_TARGET && typeof prog.unlockSolarFlareFromStreak === 'function') {
        var uRes = prog.unlockSolarFlareFromStreak(2);
        justUnlocked = !!(uRes && uRes.justUnlocked);
      }
      var shopState = typeof prog.getShopState === 'function' ? prog.getShopState() : null;
      var inv = (shopState && shopState.inventory) || {};
      var flareUnlocked = !!((shopState && shopState.solarFlareUnlocked) || streakDays >= SOLAR_FLARE_STREAK_TARGET);
      return {
        currentStreak: streakDays,
        longestStreak: Math.max(streakDays, Number((sInfo && sInfo.longestStreak) || streakDays)),
        targetDays: SOLAR_FLARE_STREAK_TARGET,
        daysRemaining: Math.max(0, SOLAR_FLARE_STREAK_TARGET - streakDays),
        lastPlayedDate: today,
        solarFlareUnlocked: flareUnlocked,
        solarFlareJustUnlocked: justUnlocked,
        solarFlareCharges: Math.max(0, Number(inv.solar_flare) || 0)
      };
    }

    // Standalone localStorage fallback if Progress module is absent
    var rawObj = {};
    try {
      if (typeof localStorage !== 'undefined') {
        var saved = localStorage.getItem(STORAGE_KEY);
        rawObj = saved ? JSON.parse(saved) : {};
      }
    } catch (e) {
      rawObj = {};
    }

    var prevDate = rawObj.lastVisitDate || null;
    var curStreak = Math.max(1, Number(rawObj.consecutiveDays || 1));
    if (prevDate && prevDate !== today) {
      curStreak = prevDate === yesterday ? curStreak + 1 : 1;
    }
    rawObj.lastVisitDate = today;
    rawObj.consecutiveDays = curStreak;
    rawObj.longestStreak = Math.max(curStreak, Number(rawObj.longestStreak || 1));
    rawObj.inventory = rawObj.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };

    var justUnlockedFallback = false;
    if (curStreak >= SOLAR_FLARE_STREAK_TARGET && !rawObj.solarFlareUnlocked) {
      rawObj.solarFlareUnlocked = true;
      justUnlockedFallback = true;
      if (!rawObj.solarFlareGrantedByStreak) {
        rawObj.solarFlareGrantedByStreak = true;
        rawObj.inventory.solar_flare = (Number(rawObj.inventory.solar_flare) || 0) + 2;
      }
    }

    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rawObj));
      }
    } catch (e2) {}

    return {
      currentStreak: curStreak,
      longestStreak: rawObj.longestStreak,
      targetDays: SOLAR_FLARE_STREAK_TARGET,
      daysRemaining: Math.max(0, SOLAR_FLARE_STREAK_TARGET - curStreak),
      lastPlayedDate: today,
      solarFlareUnlocked: !!rawObj.solarFlareUnlocked,
      solarFlareJustUnlocked: justUnlockedFallback,
      solarFlareCharges: Math.max(0, Number(rawObj.inventory.solar_flare) || 0)
    };
  }

  function getStreakStatus(dateOverride) {
    return syncDailyStreak(dateOverride);
  }

  function computeDailyLoginShards(streakDays) {
    var d = Math.max(1, Number(streakDays) || 1);
    return 20 + Math.min(6, d - 1) * 10;
  }

  function claimDailyLoginReward(dateOverride) {
    var today = resolveDateKey(dateOverride);
    var streakInfo = syncDailyStreak(today);
    var rewardShards = computeDailyLoginShards(streakInfo.currentStreak);
    var prog = getProgressApi();

    if (prog && typeof prog.grantDailyLoginReward === 'function') {
      var res = prog.grantDailyLoginReward(rewardShards, today, streakInfo.currentStreak);
      return Object.assign({}, res, {
        currentStreak: streakInfo.currentStreak,
        longestStreak: streakInfo.longestStreak,
        solarFlareUnlocked: streakInfo.solarFlareUnlocked,
        solarFlareJustUnlocked: streakInfo.solarFlareJustUnlocked,
        nextDayShards: computeDailyLoginShards(streakInfo.currentStreak + 1)
      });
    }

    var rawObj = {};
    try {
      if (typeof localStorage !== 'undefined') {
        var saved = localStorage.getItem(STORAGE_KEY);
        rawObj = saved ? JSON.parse(saved) : {};
      }
    } catch (e) {
      rawObj = {};
    }

    if (rawObj.dailyLoginRewardDate === today) {
      return {
        granted: false,
        alreadyClaimed: true,
        dateKey: today,
        shards: Number(rawObj.dailyLoginRewardAmount) || rewardShards,
        streak: streakInfo.currentStreak,
        currentStreak: streakInfo.currentStreak,
        longestStreak: streakInfo.longestStreak,
        sunShards: Number(rawObj.sunShards) || 0,
        solarFlareUnlocked: streakInfo.solarFlareUnlocked,
        solarFlareJustUnlocked: streakInfo.solarFlareJustUnlocked,
        nextDayShards: computeDailyLoginShards(streakInfo.currentStreak + 1)
      };
    }

    rawObj.sunShards = (Number(rawObj.sunShards) || 80) + rewardShards;
    rawObj.dailyLoginRewardDate = today;
    rawObj.dailyLoginRewardAmount = rewardShards;
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(rawObj));
      }
    } catch (e2) {}

    return {
      granted: true,
      alreadyClaimed: false,
      dateKey: today,
      shards: rewardShards,
      streak: streakInfo.currentStreak,
      currentStreak: streakInfo.currentStreak,
      longestStreak: streakInfo.longestStreak,
      sunShards: rawObj.sunShards,
      solarFlareUnlocked: streakInfo.solarFlareUnlocked,
      solarFlareJustUnlocked: streakInfo.solarFlareJustUnlocked,
      nextDayShards: computeDailyLoginShards(streakInfo.currentStreak + 1)
    };
  }

  function getDailyLoginRewardStatus(dateOverride) {
    var today = resolveDateKey(dateOverride);
    var streakInfo = syncDailyStreak(today);
    var rewardShards = computeDailyLoginShards(streakInfo.currentStreak);
    var prog = getProgressApi();
    if (prog && typeof prog.getStreakInfo === 'function') {
      var ps = prog.getStreakInfo(today);
      return {
        claimedToday: !!ps.dailyLoginClaimedToday,
        dateKey: today,
        shards: ps.dailyLoginClaimedToday ? (ps.dailyLoginRewardAmount || rewardShards) : rewardShards,
        currentStreak: streakInfo.currentStreak,
        longestStreak: streakInfo.longestStreak,
        nextDayShards: computeDailyLoginShards(streakInfo.currentStreak + 1),
        solarFlareUnlocked: streakInfo.solarFlareUnlocked
      };
    }
    var claimedTodayFallback = false;
    var amtFallback = rewardShards;
    try {
      if (typeof localStorage !== 'undefined') {
        var saved = localStorage.getItem(STORAGE_KEY);
        var rawObj = saved ? JSON.parse(saved) : {};
        claimedTodayFallback = rawObj.dailyLoginRewardDate === today;
        if (claimedTodayFallback && rawObj.dailyLoginRewardAmount) {
          amtFallback = Number(rawObj.dailyLoginRewardAmount) || rewardShards;
        }
      }
    } catch (e) {}
    return {
      claimedToday: claimedTodayFallback,
      dateKey: today,
      shards: amtFallback,
      currentStreak: streakInfo.currentStreak,
      longestStreak: streakInfo.longestStreak,
      nextDayShards: computeDailyLoginShards(streakInfo.currentStreak + 1),
      solarFlareUnlocked: streakInfo.solarFlareUnlocked
    };
  }

  function init(dateOverride) {
    var loginRes = claimDailyLoginReward(dateOverride);
    loadAndSyncStore(dateOverride);
    return loginRes;
  }

  function syncForDate(dateOverride) {
    syncDailyStreak(dateOverride);
    loadAndSyncStore(dateOverride);
    return getMissions(dateOverride);
  }

  function getMissions(dateOverride) {
    var store = loadAndSyncStore(dateOverride);
    return store.missions.map(function (entry) {
      var tpl = findTemplate(entry.id) || MISSION_POOL[0];
      return cloneTemplate(tpl, entry.progress, entry.claimed || (store.claimedIds && store.claimedIds[tpl.id]));
    });
  }

  function updateMissionProgress(updaterFn) {
    var store = loadAndSyncStore();
    var changed = false;
    for (var i = 0; i < store.missions.length; i++) {
      var entry = store.missions[i];
      var tpl = findTemplate(entry.id);
      if (!tpl) continue;
      var nextVal = updaterFn(tpl, entry.progress || 0);
      if (typeof nextVal === 'number' && !isNaN(nextVal)) {
        var clamped = Math.max(0, Math.min(tpl.target, nextVal));
        if (clamped !== entry.progress) {
          entry.progress = clamped;
          entry.completed = clamped >= tpl.target;
          changed = true;
        }
      }
    }
    if (changed) {
      persistStore(store);
    }
    return changed;
  }

  function onRunStart(levelId) {
    _run.active = true;
    _run.levelId = Math.max(1, Number(levelId) || 1);
    _run.gargoylesDefeated = 0;
    _run.hintsUsed = 0;
    _run.astralUsed = 0;
    _run.sluicesOpened = 0;
    _run.sunBlinded = 0;
    loadAndSyncStore();
  }

  function onGargoyleDefeat(count) {
    var c = Math.max(1, Number(count) || 1);
    _run.gargoylesDefeated += c;
    updateMissionProgress(function (tpl, cur) {
      if (tpl.id === 'run_garg_5' || tpl.id === 'run_garg_4') {
        return Math.max(cur, _run.gargoylesDefeated);
      }
      if (tpl.id === 'daily_garg_8') {
        return cur + c;
      }
      return cur;
    });
  }

  function onAstralAid() {
    _run.astralUsed += 1;
    updateMissionProgress(function (tpl, cur) {
      if (tpl.id === 'daily_astral_2') return cur + 1;
      return cur;
    });
  }

  function onSunBlind() {
    _run.sunBlinded += 1;
    updateMissionProgress(function (tpl, cur) {
      if (tpl.id === 'daily_blind_1') return cur + 1;
      return cur;
    });
  }

  function onSluiceToggle() {
    _run.sluicesOpened += 1;
    updateMissionProgress(function (tpl, cur) {
      if (tpl.id === 'daily_sluice_2') return cur + 1;
      return cur;
    });
  }

  function onHintUsed() {
    _run.hintsUsed += 1;
  }

  function onLevelClear(info) {
    var payload = info || {};
    var lvlId = Math.max(1, Number(payload.levelId || _run.levelId) || 1);
    var stars = Math.max(1, Math.min(3, Number(payload.stars) || 1));
    var isBoss = payload.isBossTrial !== undefined ? !!payload.isBossTrial : (lvlId % 3 === 0 || lvlId === 50 || lvlId === 100);
    var hintsInRun = payload.hintsUsed !== undefined ? Number(payload.hintsUsed) : _run.hintsUsed;
    var gargInRun = payload.gargoylesDefeated !== undefined
      ? Math.max(_run.gargoylesDefeated, Number(payload.gargoylesDefeated) || 0)
      : _run.gargoylesDefeated;

    updateMissionProgress(function (tpl, cur) {
      if (tpl.id === 'daily_clears_3') return cur + 1;
      if (tpl.id === 'daily_boss_1' && isBoss) return cur + 1;
      if (tpl.id === 'daily_par_2' && stars >= 3) return cur + 1;
      if (tpl.id === 'run_no_hint' && hintsInRun === 0) return 1;
      if (tpl.id === 'run_garg_5' || tpl.id === 'run_garg_4') {
        return Math.max(cur, gargInRun);
      }
      return cur;
    });
  }

  function claimMission(missionId) {
    var store = loadAndSyncStore();
    var targetEntry = null;
    var targetTpl = findTemplate(missionId);
    for (var i = 0; i < store.missions.length; i++) {
      if (store.missions[i].id === missionId) {
        targetEntry = store.missions[i];
        break;
      }
    }
    if (!targetEntry || !targetTpl) return null;
    if (targetEntry.claimed || (store.claimedIds && store.claimedIds[missionId])) return null;
    if ((targetEntry.progress || 0) < targetTpl.target) return null;

    targetEntry.claimed = true;
    targetEntry.completed = true;
    store.claimedIds = store.claimedIds || {};
    store.claimedIds[missionId] = true;
    persistStore(store);

    var prog = getProgressApi();
    if (prog && typeof prog.grantDailyMissionReward === 'function') {
      prog.grantDailyMissionReward(targetTpl.rewardShards, targetTpl.rewardAstral || 0, targetTpl.title);
    }

    return {
      id: targetTpl.id,
      title: targetTpl.title,
      shards: targetTpl.rewardShards,
      astral: targetTpl.rewardAstral || 0
    };
  }

  function getClaimableCount(dateOverride) {
    var missions = getMissions(dateOverride);
    var cnt = 0;
    for (var i = 0; i < missions.length; i++) {
      if (missions[i].ready) cnt++;
    }
    return cnt;
  }

  function getRunStats() {
    return Object.assign({}, _run);
  }

  root.GAME.DailyMissions = {
    MISSION_POOL: MISSION_POOL,
    SOLAR_FLARE_STREAK_TARGET: SOLAR_FLARE_STREAK_TARGET,
    init: init,
    syncForDate: syncForDate,
    syncDailyStreak: syncDailyStreak,
    getStreakStatus: getStreakStatus,
    claimDailyLoginReward: claimDailyLoginReward,
    getDailyLoginRewardStatus: getDailyLoginRewardStatus,
    computeDailyLoginShards: computeDailyLoginShards,
    getMissions: getMissions,
    getRunStats: getRunStats,
    getClaimableCount: getClaimableCount,
    onRunStart: onRunStart,
    onGargoyleDefeat: onGargoyleDefeat,
    onAstralAid: onAstralAid,
    onSunBlind: onSunBlind,
    onSluiceToggle: onSluiceToggle,
    onHintUsed: onHintUsed,
    onLevelClear: onLevelClear,
    claimMission: claimMission
  };
})();
