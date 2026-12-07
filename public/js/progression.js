/**
 * Clockwork Sanctum: Progression, Retention Streaks, Tasks, Live Events & Boosters
 * Persists daily login streaks, 7-day streak reward calendar, endless horizon progress,
 * daily/milestone tasks, rotating clockwork events, and AdMob reward grants in localStorage.
 * Exposes: window.GAME.Progress
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var STORAGE_KEY = 'cs_sanctum_save_v2';

  var STREAK_REWARD_LADDER = [
    { day: 1, shards: 25, astral: 0, label: 'Day 1' },
    { day: 2, shards: 35, astral: 0, label: 'Day 2' },
    { day: 3, shards: 45, astral: 1, label: 'Day 3' },
    { day: 4, shards: 55, astral: 0, label: 'Day 4' },
    { day: 5, shards: 70, astral: 0, label: 'Day 5' },
    { day: 6, shards: 85, astral: 1, label: 'Day 6' },
    { day: 7, shards: 120, astral: 2, label: 'Day 7 Crown' }
  ];

  var SHOP_CATALOG = {
    astralSkins: [
      {
        id: 'classic_starlight',
        name: 'Starlight Ivory',
        subtitle: 'Original cyan-gold arcane robe & time crystal',
        cost: 0,
        badge: 'Classic',
        primaryHex: '#7EF9FF',
        accentHex: '#FFE47A',
        robeHex: '#E9F7FF'
      },
      {
        id: 'crimson_bloodmoon',
        name: 'Bloodmoon Embers',
        subtitle: 'Scarlet astral aura with molten ember prism cage',
        cost: 120,
        badge: 'Crimson',
        primaryHex: '#FF6250',
        accentHex: '#FFD166',
        robeHex: '#FFD8D0'
      },
      {
        id: 'emerald_chronos',
        name: 'Verdant Chronos',
        subtitle: 'Jade time-weaver veil & luminous moss sigils',
        cost: 180,
        badge: 'Emerald',
        primaryHex: '#3CF59C',
        accentHex: '#E2FFE8',
        robeHex: '#D8FFE9'
      },
      {
        id: 'amethyst_crown',
        name: 'Imperial Amethyst',
        subtitle: 'Royal violet star-beam & gilded astrolabe lock',
        cost: 260,
        badge: 'Mythic',
        primaryHex: '#D580FF',
        accentHex: '#FFE985',
        robeHex: '#F3D9FF'
      }
    ],
    beamEffects: [
      {
        id: 'solar_gold',
        name: 'Helios Amber',
        subtitle: 'Warm sanctuary sunbeam & blazing gold flares',
        cost: 0,
        badge: 'Default',
        coreHex: '#FFFBE2',
        glowHex: '#FFC832',
        haloHex: '#FF8800'
      },
      {
        id: 'cerulean_frost',
        name: 'Astral Sapphire',
        subtitle: 'Crisp glacier-blue ray with diamond lens shimmer',
        cost: 110,
        badge: 'Frost',
        coreHex: '#EEFCFF',
        glowHex: '#56D6FF',
        haloHex: '#1D74F2'
      },
      {
        id: 'emerald_aurora',
        name: 'Sylvan Prism',
        subtitle: 'Radiant emerald aurora ribbons across sandstone tiles',
        cost: 175,
        badge: 'Aurora',
        coreHex: '#EDFFF4',
        glowHex: '#4BFF9D',
        haloHex: '#00A86B'
      },
      {
        id: 'eclipse_violet',
        name: 'Eclipse Nova',
        subtitle: 'Royal ultraviolet solar arc with orchid star-flares',
        cost: 250,
        badge: 'Obsidian',
        coreHex: '#FFF0FF',
        glowHex: '#DC6EFF',
        haloHex: '#7B2CBF'
      }
    ],
    consumables: [
      {
        id: 'solar_flare',
        name: 'Solar Flare Burst',
        subtitle: 'Unleash [G] in-level: shatters sun-struck or 1-HP Gargoyles, cracks Boss armor & stuns Shadow Rogues for 2 steps.',
        cost: 80,
        badge: 'Power-Up',
        icon: '☀️',
        primaryHex: '#FFE159',
        accentHex: '#FF7028',
        streakUnlockDay: 5
      },
      {
        id: 'astral_elixir',
        name: 'Astral Aid Flask',
        subtitle: 'Adds +1 Mage Astral Aid [F] freeze charge immediately inside the active island.',
        cost: 45,
        badge: 'Tactical',
        icon: '✨',
        primaryHex: '#7EF9FF',
        accentHex: '#2F88FF'
      },
      {
        id: 'vitality_tonic',
        name: "Knight's Vitality Tonic",
        subtitle: 'Restores +10 Warrior HP in-level (up to Max HP) to endure Ember Spikes & Boss blasts.',
        cost: 35,
        badge: 'Healing',
        icon: '🧪',
        primaryHex: '#5EF29A',
        accentHex: '#1FA968'
      },
      {
        id: 'chronos_prism',
        name: 'Aegis Ward Prism',
        subtitle: 'Surrounds your Knight with a Chronos Ward that blocks the next trap, Boss blast, or Rogue Ambush.',
        cost: 60,
        badge: 'Shield',
        icon: '🛡️',
        primaryHex: '#C89BFF',
        accentHex: '#6F42C1'
      }
    ]
  };

  function formatDateKey(dateObj) {
    var d = dateObj instanceof Date ? dateObj : new Date();
    var m = String(d.getMonth() + 1).padStart(2, '0');
    var day = String(d.getDate()).padStart(2, '0');
    return d.getFullYear() + '-' + m + '-' + day;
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

  var _dateOverride = null;

  function todayKey(overrideDate) {
    var effective = overrideDate !== undefined ? overrideDate : _dateOverride;
    if (typeof effective === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(effective)) {
      return effective;
    }
    return formatDateKey(effective instanceof Date ? effective : new Date());
  }

  function yesterdayKey(todayStr) {
    return shiftDateKey(todayStr || todayKey(), -1);
  }

  function getEventWindow() {
    var epochDays = Math.floor(Date.now() / 86400000);
    var weekIndex = Math.floor(epochDays / 7);
    var dayInCycle = epochDays % 7;
    var daysRemaining = 7 - dayInCycle;
    var events = [
      {
        code: 'eclipse_surge',
        title: 'Solar Eclipse Surge',
        subtitle: '+10 Bonus Shards per clear · Unlock Starlight Event Crates!',
        badge: '2X SHARD SURGE',
        bonusShardsPerClear: 10
      },
      {
        code: 'endless_horizon',
        title: 'Endless Horizon Festival',
        subtitle: 'Push Endless Islands Lv 9+ · Extra Astral Aid Boosters!',
        badge: 'HORIZON CLIMB',
        bonusShardsPerClear: 12
      },
      {
        code: 'clockwork_grand',
        title: 'Grand Sundial Championship',
        subtitle: 'Par 3★ clears double Event Progress & award Bonus Shards!',
        badge: 'PAR TRIALS',
        bonusShardsPerClear: 15
      }
    ];
    var picked = events[weekIndex % events.length];
    return Object.assign({}, picked, {
      id: picked.code + '_w' + weekIndex,
      daysRemaining: daysRemaining
    });
  }

  function defaultData() {
    var today = todayKey();
    return {
      version: 4,
      sunShards: 80,
      highestCleared: 0,
      highestUnlocked: 101, // All 100 Curated Chapters (including Boss Trials & Lv 100 Sovereign Citadel) + Endless Horizon Lv 101+
      bestStars: { 1: 0, 2: 0, 3: 0, 4: 0, 5: 0, 6: 0, 7: 0, 8: 0 },
      bestTimes: {},
      astralBoosters: 1,
      dailyStreak: 1,
      consecutiveDays: 1,
      longestStreak: 1,
      totalDaysPlayed: 1,
      lastVisitDate: today,
      streakHistory: [today],
      dailyClaimDate: null,
      dailyLoginRewardDate: null,
      dailyLoginRewardAmount: 0,
      dailyDate: today,
      dailyStats: {
        clears: 0,
        gargoyles: 0,
        astralUsed: 0,
        rogueBlinded: 0
      },
      claimedDailyTasks: {},
      dailyMissions: {
        date: today,
        missions: [],
        claimedIds: {}
      },
      shop: {
        unlockedAstralSkins: ['classic_starlight'],
        equippedAstralSkin: 'classic_starlight',
        unlockedBeamEffects: ['solar_gold'],
        equippedBeamEffect: 'solar_gold'
      },
      inventory: {
        solar_flare: 0,
        astral_elixir: 0,
        vitality_tonic: 0,
        chronos_prism: 0
      },
      solarFlareUnlocked: false,
      solarFlareGrantedByStreak: false,
      stats: {
        totalClears: 0,
        totalGargoyles: 0,
        totalAstralUsed: 0,
        totalRogueBlinded: 0,
        threeStarCount: 0,
        endlessClears: 0,
        bossClears: 0,
        actionsTaken: 0,
        adsWatched: 0,
        totalFails: 0,
        recentWinStreak: 0,
        recentFailStreak: 0
      },
      claimedMilestones: {},
      eventWeekKey: getEventWindow().id,
      eventClears: 0,
      claimedEventTiers: {}
    };
  }

  function syncRetentionDates(dataObj, todayOverride) {
    var today = todayKey(todayOverride);
    var yest = yesterdayKey(today);
    var changed = false;

    if (!Array.isArray(dataObj.streakHistory)) {
      dataObj.streakHistory = [];
    }

    if (dataObj.lastVisitDate !== today) {
      var prevVisit = dataObj.lastVisitDate;
      var prevClaim = dataObj.dailyClaimDate;
      var wasActiveYesterday = (prevVisit === yest || prevClaim === yest);

      if (prevVisit && !wasActiveYesterday) {
        // Missed at least one full calendar day: reset active streak while keeping longestStreak record
        dataObj.consecutiveDays = 1;
        dataObj.dailyStreak = 1;
      } else if (wasActiveYesterday) {
        // Returning on a consecutive calendar day -> advance active streak!
        dataObj.consecutiveDays = (dataObj.consecutiveDays || dataObj.dailyStreak || 1) + 1;
        dataObj.dailyStreak = ((dataObj.consecutiveDays - 1) % 7) + 1;
      }

      if (dataObj.streakHistory.indexOf(today) === -1) {
        dataObj.streakHistory.push(today);
        if (dataObj.streakHistory.length > 30) {
          dataObj.streakHistory = dataObj.streakHistory.slice(-30);
        }
        dataObj.totalDaysPlayed = Math.max(dataObj.totalDaysPlayed || 1, dataObj.streakHistory.length);
      }

      dataObj.lastVisitDate = today;
      dataObj.longestStreak = Math.max(dataObj.longestStreak || 1, dataObj.consecutiveDays || 1);
      changed = true;
    }

    if ((dataObj.consecutiveDays || 1) >= 5 && !dataObj.solarFlareUnlocked) {
      dataObj.solarFlareUnlocked = true;
      dataObj.inventory = dataObj.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };
      if (!dataObj.solarFlareGrantedByStreak) {
        dataObj.solarFlareGrantedByStreak = true;
        dataObj.inventory.solar_flare = (dataObj.inventory.solar_flare || 0) + 2;
      }
      changed = true;
    }

    if (dataObj.dailyDate !== today) {
      dataObj.dailyDate = today;
      dataObj.dailyStats = { clears: 0, gargoyles: 0, astralUsed: 0, rogueBlinded: 0 };
      dataObj.claimedDailyTasks = {};
      dataObj.dailyMissions = { date: today, missions: [], claimedIds: {} };
      changed = true;
    }

    var curEv = getEventWindow();
    if (dataObj.eventWeekKey !== curEv.id) {
      dataObj.eventWeekKey = curEv.id;
      dataObj.eventClears = 0;
      dataObj.claimedEventTiers = {};
      changed = true;
    }

    return changed;
  }

  function loadData() {
    var base = defaultData();
    try {
      if (typeof localStorage === 'undefined') return base;
      var raw = localStorage.getItem(STORAGE_KEY);
      if (!raw) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(base));
        return base;
      }
      var parsed = JSON.parse(raw);
      if (!parsed || typeof parsed !== 'object') return base;

      var merged = Object.assign({}, base, parsed);
      merged.bestStars = Object.assign({}, base.bestStars, parsed.bestStars || {});
      merged.bestTimes = Object.assign({}, parsed.bestTimes && typeof parsed.bestTimes === 'object' ? parsed.bestTimes : {});
      merged.stats = Object.assign({}, base.stats, parsed.stats || {});
      merged.claimedMilestones = Object.assign({}, parsed.claimedMilestones || {});
      merged.claimedDailyTasks = Object.assign({}, parsed.claimedDailyTasks || {});
      merged.claimedEventTiers = Object.assign({}, parsed.claimedEventTiers || {});
      merged.dailyStats = Object.assign({}, base.dailyStats, parsed.dailyStats || {});
      merged.dailyMissions = Object.assign({}, base.dailyMissions, parsed.dailyMissions || {});
      merged.dailyMissions.claimedIds = Object.assign({}, (parsed.dailyMissions && parsed.dailyMissions.claimedIds) || {});
      merged.shop = Object.assign({}, base.shop, parsed.shop || {});
      merged.inventory = Object.assign({}, base.inventory, parsed.inventory || {});
      merged.solarFlareUnlocked = !!(parsed.solarFlareUnlocked || (parsed.consecutiveDays || 1) >= 5);
      merged.solarFlareGrantedByStreak = !!parsed.solarFlareGrantedByStreak;
      if (!Array.isArray(merged.shop.unlockedAstralSkins) || merged.shop.unlockedAstralSkins.indexOf('classic_starlight') === -1) {
        merged.shop.unlockedAstralSkins = ['classic_starlight'].concat(Array.isArray(merged.shop.unlockedAstralSkins) ? merged.shop.unlockedAstralSkins : []);
      }
      if (!Array.isArray(merged.shop.unlockedBeamEffects) || merged.shop.unlockedBeamEffects.indexOf('solar_gold') === -1) {
        merged.shop.unlockedBeamEffects = ['solar_gold'].concat(Array.isArray(merged.shop.unlockedBeamEffects) ? merged.shop.unlockedBeamEffects : []);
      }
      merged.consecutiveDays = Math.max(1, Number(merged.consecutiveDays || merged.dailyStreak || 1));
      merged.dailyStreak = ((merged.consecutiveDays - 1) % 7) + 1;
      merged.longestStreak = Math.max(merged.longestStreak || 1, merged.consecutiveDays);
      merged.totalDaysPlayed = Math.max(merged.totalDaysPlayed || 1, (merged.streakHistory || []).length || 1);
      merged.highestUnlocked = Math.max(101, (merged.highestCleared || 0) + 1, merged.highestUnlocked || 101);

      if (syncRetentionDates(merged)) {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(merged));
      }
      return merged;
    } catch (e) {
      return base;
    }
  }

  var _data = loadData();

  function save() {
    try {
      if (typeof localStorage !== 'undefined') {
        localStorage.setItem(STORAGE_KEY, JSON.stringify(_data));
      }
    } catch (e) {}
    emitChange();
  }

  function emitChange() {
    try {
      if (typeof root.dispatchEvent === 'function' && typeof CustomEvent === 'function') {
        root.dispatchEvent(new CustomEvent('game:progress-change', { detail: getSummary() }));
      }
    } catch (e) {}
  }

  function triggerRewardHaptic() {
    try {
      if (root.GAME && root.GAME.Haptics && typeof root.GAME.Haptics.reward === 'function') {
        root.GAME.Haptics.reward();
      }
    } catch (e) {}
  }

  function rollDailyIfNeeded(todayOverride) {
    if (syncRetentionDates(_data, todayOverride)) {
      save();
    }
  }

  function countThreeStarIslands() {
    var cnt = 0;
    Object.keys(_data.bestStars).forEach(function (k) {
      if ((_data.bestStars[k] || 0) >= 3) cnt++;
    });
    return cnt;
  }

  function getTotalStars() {
    var sum = 0;
    Object.keys(_data.bestStars).forEach(function (k) {
      sum += (_data.bestStars[k] || 0);
    });
    return sum;
  }

  function getTasks() {
    rollDailyIfNeeded();
    var ds = _data.dailyStats;
    return [
      {
        id: 'daily_clear_2',
        scope: 'daily',
        icon: '🏝️',
        title: 'Sanctum Sweeper',
        desc: 'Clear 2 Sky Islands today',
        progress: ds.clears,
        target: 2,
        rewardShards: 35,
        rewardAstral: 0,
        claimed: !!_data.claimedDailyTasks.daily_clear_2
      },
      {
        id: 'daily_garg_6',
        scope: 'daily',
        icon: '🗿',
        title: 'Beam Artisan',
        desc: 'Defeat 6 Stone Gargoyles today',
        progress: ds.gargoyles,
        target: 6,
        rewardShards: 25,
        rewardAstral: 0,
        claimed: !!_data.claimedDailyTasks.daily_garg_6
      },
      {
        id: 'daily_astral_2',
        scope: 'daily',
        icon: '✨',
        title: 'Starlight Warden',
        desc: 'Cast Astral Aid [F] twice today',
        progress: ds.astralUsed,
        target: 2,
        rewardShards: 20,
        rewardAstral: 1,
        claimed: !!_data.claimedDailyTasks.daily_astral_2
      },
      {
        id: 'daily_blind_1',
        scope: 'daily',
        icon: '☀️',
        title: 'Solar Dazzle',
        desc: 'Sun-blind the Shadow Rogue in a beam',
        progress: ds.rogueBlinded,
        target: 1,
        rewardShards: 30,
        rewardAstral: 0,
        claimed: !!_data.claimedDailyTasks.daily_blind_1
      },
      {
        id: 'ms_3star_3',
        scope: 'milestone',
        icon: '★',
        title: 'Clockwork Perfection',
        desc: 'Earn 3-Star Par on 3 distinct Islands',
        progress: countThreeStarIslands(),
        target: 3,
        rewardShards: 60,
        rewardAstral: 1,
        claimed: !!_data.claimedMilestones.ms_3star_3
      },
      {
        id: 'ms_streak_3',
        scope: 'milestone',
        icon: '🔥',
        title: 'Devoted Chronomancer',
        desc: 'Reach a 3-Day Daily Login Streak',
        progress: _data.longestStreak || 1,
        target: 3,
        rewardShards: 75,
        rewardAstral: 1,
        claimed: !!_data.claimedMilestones.ms_streak_3
      },
      {
        id: 'ms_boss_3',
        scope: 'milestone',
        icon: '🔥',
        title: 'Apex Trial Slayer',
        desc: 'Conquer 3 Apex Boss Trials (every 3rd level)',
        progress: _data.stats.bossClears || 0,
        target: 3,
        rewardShards: 95,
        rewardAstral: 1,
        claimed: !!_data.claimedMilestones.ms_boss_3
      },
      {
        id: 'ms_endless_101',
        scope: 'milestone',
        icon: '🧭',
        title: 'Horizon Explorer',
        desc: 'Unlock Endless Sky Island 101+',
        progress: _data.highestUnlocked,
        target: 101,
        rewardShards: 160,
        rewardAstral: 1,
        claimed: !!_data.claimedMilestones.ms_endless_101
      },
      {
        id: 'ms_total_clears_15',
        scope: 'milestone',
        icon: '👑',
        title: 'Grand Chronomancer',
        desc: 'Clear 15 total Sky Islands',
        progress: _data.stats.totalClears || 0,
        target: 15,
        rewardShards: 150,
        rewardAstral: 2,
        claimed: !!_data.claimedMilestones.ms_total_clears_15
      }
    ];
  }

  function getEventInfo() {
    rollDailyIfNeeded();
    var ev = getEventWindow();
    var tiers = [
      { id: 'ev_t1', target: 2, rewardShards: 45, rewardAstral: 0, label: 'Bronze Crate (2 Clears)' },
      { id: 'ev_t2', target: 5, rewardShards: 90, rewardAstral: 1, label: 'Silver Crate (5 Clears)' },
      { id: 'ev_t3', target: 10, rewardShards: 160, rewardAstral: 2, label: 'Solar Crown Crate (10 Clears)' }
    ].map(function (t) {
      return Object.assign({}, t, {
        progress: _data.eventClears,
        claimed: !!_data.claimedEventTiers[t.id],
        ready: _data.eventClears >= t.target && !_data.claimedEventTiers[t.id]
      });
    });

    return Object.assign({}, ev, {
      clears: _data.eventClears,
      tiers: tiers
    });
  }

  function canClaimDailyChest(todayOverride) {
    return _data.dailyClaimDate !== todayKey(todayOverride);
  }

  function getStreakCalendar(todayOverride) {
    var today = todayKey(todayOverride);
    var cycleDay = ((Math.max(1, _data.consecutiveDays || _data.dailyStreak || 1) - 1) % 7) + 1;
    var claimedToday = _data.dailyClaimDate === today;

    return STREAK_REWARD_LADDER.map(function (entry) {
      var isCurrent = entry.day === cycleDay;
      var isClaimed = entry.day < cycleDay || (isCurrent && claimedToday);
      var isReady = isCurrent && !claimedToday;
      return {
        day: entry.day,
        label: entry.label,
        shards: entry.shards,
        astral: entry.astral,
        claimed: isClaimed,
        ready: isReady,
        current: isCurrent
      };
    });
  }

  function getDailyChestReward(todayOverride) {
    var cycleDay = ((Math.max(1, _data.consecutiveDays || _data.dailyStreak || 1) - 1) % 7) + 1;
    var tier = STREAK_REWARD_LADDER[cycleDay - 1] || STREAK_REWARD_LADDER[0];
    return {
      streak: _data.consecutiveDays || _data.dailyStreak || 1,
      cycleDay: cycleDay,
      longestStreak: _data.longestStreak || 1,
      totalDaysPlayed: _data.totalDaysPlayed || 1,
      shards: tier.shards,
      astral: tier.astral,
      canClaim: canClaimDailyChest(todayOverride),
      calendar: getStreakCalendar(todayOverride)
    };
  }

  function getStreakInfo(todayOverride) {
    var chest = getDailyChestReward(todayOverride);
    var today = todayKey(todayOverride);
    return {
      currentStreak: _data.consecutiveDays || _data.dailyStreak || 1,
      cycleDay: chest.cycleDay,
      longestStreak: _data.longestStreak || 1,
      totalDaysPlayed: _data.totalDaysPlayed || 1,
      lastVisitDate: _data.lastVisitDate,
      dailyClaimDate: _data.dailyClaimDate,
      dailyLoginRewardDate: _data.dailyLoginRewardDate || null,
      dailyLoginRewardAmount: Number(_data.dailyLoginRewardAmount) || 0,
      dailyLoginClaimedToday: _data.dailyLoginRewardDate === today,
      canClaimToday: chest.canClaim,
      todayReward: { shards: chest.shards, astral: chest.astral },
      calendar: chest.calendar,
      history: (_data.streakHistory || []).slice()
    };
  }

  function claimDailyChest(multiplier, todayOverride) {
    if (typeof todayOverride === 'string' || todayOverride instanceof Date) {
      _dateOverride = todayOverride;
    }
    var today = todayKey(todayOverride);
    if (!canClaimDailyChest(today)) return null;
    var mult = multiplier === 2 ? 2 : 1;
    var prevVisit = _data.lastVisitDate;
    var prevClaim = _data.dailyClaimDate;
    var yest = yesterdayKey(today);

    var currentCycle = _data.consecutiveDays || _data.dailyStreak || 1;
    if (_data.lastVisitDate !== today) {
      var wasActiveYest = (prevVisit === yest || prevClaim === yest);
      if (wasActiveYest) {
        currentCycle += 1;
      } else if (prevVisit || prevClaim) {
        currentCycle = 1;
      }
    }

    var cycleDay = ((currentCycle - 1) % 7) + 1;
    var tier = STREAK_REWARD_LADDER[cycleDay - 1] || STREAK_REWARD_LADDER[0];
    var shardsAward = tier.shards * mult;
    var astralAward = tier.astral;

    _data.consecutiveDays = currentCycle;
    _data.dailyStreak = cycleDay;
    _data.longestStreak = Math.max(_data.longestStreak || 1, currentCycle);
    _data.dailyClaimDate = today;
    _data.lastVisitDate = today;
    if (_data.streakHistory.indexOf(today) === -1) {
      _data.streakHistory.push(today);
      _data.totalDaysPlayed = Math.max(_data.totalDaysPlayed || 1, _data.streakHistory.length);
    }
    _data.sunShards += shardsAward;
    _data.astralBoosters += astralAward;
    if (_data.consecutiveDays >= 5 && !_data.solarFlareUnlocked) {
      _data.solarFlareUnlocked = true;
      _data.inventory = _data.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };
      if (!_data.solarFlareGrantedByStreak) {
        _data.solarFlareGrantedByStreak = true;
        _data.inventory.solar_flare = (_data.inventory.solar_flare || 0) + 2;
      }
    }
    save();
    triggerRewardHaptic();
    return {
      shards: shardsAward,
      astral: astralAward,
      streak: currentCycle,
      cycleDay: cycleDay,
      longestStreak: _data.longestStreak,
      solarFlareUnlocked: !!_data.solarFlareUnlocked
    };
  }

  function syncDailyLogin(todayOverride) {
    if (typeof todayOverride === 'string' || todayOverride instanceof Date) {
      _dateOverride = todayOverride;
    }
    var changed = syncRetentionDates(_data, todayOverride);
    if (changed) save();
    return getStreakInfo(todayOverride);
  }

  function grantDailyLoginReward(shards, dateOverride, streakDays) {
    if (typeof dateOverride === 'string' || dateOverride instanceof Date) {
      _dateOverride = dateOverride;
    }
    var today = todayKey(dateOverride);
    syncRetentionDates(_data, today);

    if (_data.dailyLoginRewardDate === today) {
      return {
        granted: false,
        alreadyClaimed: true,
        dateKey: today,
        shards: Number(_data.dailyLoginRewardAmount) || 0,
        streak: _data.consecutiveDays || _data.dailyStreak || 1,
        sunShards: _data.sunShards
      };
    }

    var effectiveStreak = Math.max(1, Number(streakDays) || _data.consecutiveDays || _data.dailyStreak || 1);
    var amount = Math.max(10, Number(shards) || (20 + Math.min(6, effectiveStreak - 1) * 10));
    _data.sunShards += amount;
    _data.dailyLoginRewardDate = today;
    _data.dailyLoginRewardAmount = amount;
    save();
    triggerRewardHaptic();
    return {
      granted: true,
      alreadyClaimed: false,
      dateKey: today,
      shards: amount,
      streak: effectiveStreak,
      sunShards: _data.sunShards
    };
  }

  function claimTask(taskId) {
    var tasks = getTasks();
    var target = null;
    for (var i = 0; i < tasks.length; i++) {
      if (tasks[i].id === taskId) {
        target = tasks[i];
        break;
      }
    }
    if (!target || target.claimed || target.progress < target.target) return null;

    if (target.scope === 'daily') {
      _data.claimedDailyTasks[taskId] = true;
    } else {
      _data.claimedMilestones[taskId] = true;
    }
    _data.sunShards += target.rewardShards;
    _data.astralBoosters += (target.rewardAstral || 0);
    save();
    triggerRewardHaptic();
    return { shards: target.rewardShards, astral: target.rewardAstral || 0, title: target.title };
  }

  function claimEventTier(tierId) {
    var ev = getEventInfo();
    var picked = null;
    for (var i = 0; i < ev.tiers.length; i++) {
      if (ev.tiers[i].id === tierId) {
        picked = ev.tiers[i];
        break;
      }
    }
    if (!picked || picked.claimed || ev.clears < picked.target) return null;
    _data.claimedEventTiers[tierId] = true;
    _data.sunShards += picked.rewardShards;
    _data.astralBoosters += (picked.rewardAstral || 0);
    save();
    triggerRewardHaptic();
    return { shards: picked.rewardShards, astral: picked.rewardAstral || 0, label: picked.label };
  }

  function getClaimableCount() {
    var cnt = canClaimDailyChest() ? 1 : 0;
    getTasks().forEach(function (t) {
      if (!t.claimed && t.progress >= t.target) cnt++;
    });
    getEventInfo().tiers.forEach(function (tier) {
      if (tier.ready) cnt++;
    });
    if (root.GAME.DailyMissions && typeof root.GAME.DailyMissions.getClaimableCount === 'function') {
      cnt += root.GAME.DailyMissions.getClaimableCount();
    }
    return cnt;
  }

  function getCurrentDateKey() {
    return todayKey();
  }

  function getDailyMissionsStore(dateOverride) {
    rollDailyIfNeeded(dateOverride);
    return _data.dailyMissions ? Object.assign({}, _data.dailyMissions, {
      missions: Array.isArray(_data.dailyMissions.missions) ? _data.dailyMissions.missions.slice() : [],
      claimedIds: Object.assign({}, _data.dailyMissions.claimedIds || {})
    }) : { date: todayKey(dateOverride), missions: [], claimedIds: {} };
  }

  function setDailyMissionsStore(store) {
    _data.dailyMissions = {
      date: (store && store.date) || todayKey(),
      missions: Array.isArray(store && store.missions) ? store.missions.slice() : [],
      claimedIds: Object.assign({}, (store && store.claimedIds) || {})
    };
    save();
  }

  function grantDailyMissionReward(shards, astral) {
    _data.sunShards += Math.max(0, Number(shards) || 0);
    _data.astralBoosters += Math.max(0, Number(astral) || 0);
    save();
    triggerRewardHaptic();
  }

  function getShopCatalog() {
    return {
      astralSkins: SHOP_CATALOG.astralSkins.slice(),
      beamEffects: SHOP_CATALOG.beamEffects.slice(),
      consumables: SHOP_CATALOG.consumables.slice()
    };
  }

  function getInventory() {
    var inv = _data.inventory || {};
    return {
      solar_flare: Math.max(0, Number(inv.solar_flare) || 0),
      astral_elixir: Math.max(0, Number(inv.astral_elixir) || 0),
      vitality_tonic: Math.max(0, Number(inv.vitality_tonic) || 0),
      chronos_prism: Math.max(0, Number(inv.chronos_prism) || 0)
    };
  }

  function getShopState() {
    return {
      sunShards: _data.sunShards,
      unlockedAstralSkins: (_data.shop && _data.shop.unlockedAstralSkins ? _data.shop.unlockedAstralSkins : ['classic_starlight']).slice(),
      equippedAstralSkin: (_data.shop && _data.shop.equippedAstralSkin) || 'classic_starlight',
      unlockedBeamEffects: (_data.shop && _data.shop.unlockedBeamEffects ? _data.shop.unlockedBeamEffects : ['solar_gold']).slice(),
      equippedBeamEffect: (_data.shop && _data.shop.equippedBeamEffect) || 'solar_gold',
      inventory: getInventory(),
      solarFlareUnlocked: !!(_data.solarFlareUnlocked || (_data.consecutiveDays || 1) >= 5),
      consecutiveDays: _data.consecutiveDays || 1
    };
  }

  function findShopItem(category, itemId) {
    var list = category === 'beamEffects'
      ? SHOP_CATALOG.beamEffects
      : (category === 'consumables' ? SHOP_CATALOG.consumables : SHOP_CATALOG.astralSkins);
    for (var i = 0; i < list.length; i++) {
      if (list[i].id === itemId) return list[i];
    }
    return null;
  }

  function applyCosmeticsToScene() {
    try {
      var shop = getShopState();
      if (root.GAME.Units && typeof root.GAME.Units.applyAstralSkin === 'function') {
        root.GAME.Units.applyAstralSkin(shop.equippedAstralSkin);
      }
      if (root.GAME.Contraptions && typeof root.GAME.Contraptions.applyBeamEffect === 'function') {
        root.GAME.Contraptions.applyBeamEffect(shop.equippedBeamEffect);
      }
    } catch (e) {}
  }

  function buyOrEquipShopItem(category, itemId) {
    if (category === 'consumables') {
      return buyConsumable(itemId);
    }
    var catKey = category === 'beamEffects' ? 'beamEffects' : 'astralSkins';
    var item = findShopItem(catKey, itemId);
    if (!item) return { ok: false, reason: 'not_found' };

    var unlockedKey = catKey === 'beamEffects' ? 'unlockedBeamEffects' : 'unlockedAstralSkins';
    var equippedKey = catKey === 'beamEffects' ? 'equippedBeamEffect' : 'equippedAstralSkin';

    _data.shop = _data.shop || defaultData().shop;
    var unlocked = _data.shop[unlockedKey];
    var alreadyUnlocked = unlocked.indexOf(itemId) !== -1;

    if (!alreadyUnlocked) {
      if (_data.sunShards < item.cost) {
        return { ok: false, reason: 'insufficient_shards', needed: item.cost - _data.sunShards };
      }
      _data.sunShards -= item.cost;
      unlocked.push(itemId);
    }

    _data.shop[equippedKey] = itemId;
    save();
    applyCosmeticsToScene();
    if (!alreadyUnlocked) {
      triggerRewardHaptic();
    }

    return {
      ok: true,
      purchased: !alreadyUnlocked,
      equipped: itemId,
      sunShards: _data.sunShards,
      shop: getShopState()
    };
  }

  function buyConsumable(itemId) {
    var item = findShopItem('consumables', itemId);
    if (!item) return { ok: false, reason: 'not_found' };
    if (_data.sunShards < item.cost) {
      return { ok: false, reason: 'insufficient_shards', needed: item.cost - _data.sunShards };
    }
    _data.sunShards -= item.cost;
    _data.inventory = _data.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };
    _data.inventory[itemId] = (Number(_data.inventory[itemId]) || 0) + 1;
    if (itemId === 'solar_flare') {
      _data.solarFlareUnlocked = true;
    }
    save();
    triggerRewardHaptic();
    return {
      ok: true,
      purchased: true,
      itemId: itemId,
      count: _data.inventory[itemId],
      sunShards: _data.sunShards,
      inventory: getInventory(),
      shop: getShopState()
    };
  }

  function consumeItem(itemId) {
    _data.inventory = _data.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };
    var cur = Number(_data.inventory[itemId]) || 0;
    if (cur <= 0) return { ok: false, reason: 'none_owned', count: 0 };
    _data.inventory[itemId] = cur - 1;
    save();
    return {
      ok: true,
      itemId: itemId,
      remaining: _data.inventory[itemId],
      inventory: getInventory()
    };
  }

  function unlockSolarFlareFromStreak(grantCount) {
    var wasUnlocked = !!_data.solarFlareUnlocked;
    _data.solarFlareUnlocked = true;
    _data.inventory = _data.inventory || { solar_flare: 0, astral_elixir: 0, vitality_tonic: 0, chronos_prism: 0 };
    var granted = 0;
    if (!_data.solarFlareGrantedByStreak) {
      _data.solarFlareGrantedByStreak = true;
      granted = Math.max(1, Number(grantCount) || 2);
      _data.inventory.solar_flare = (Number(_data.inventory.solar_flare) || 0) + granted;
    }
    save();
    if (!wasUnlocked || granted > 0) {
      triggerRewardHaptic();
    }
    return {
      unlocked: true,
      justUnlocked: !wasUnlocked,
      grantedCharges: granted,
      totalCharges: _data.inventory.solar_flare
    };
  }

  function recordAction() {
    _data.stats.actionsTaken += 1;
  }

  function recordGargoyleDefeat(count) {
    rollDailyIfNeeded();
    var c = Math.max(1, count || 1);
    _data.dailyStats.gargoyles += c;
    _data.stats.totalGargoyles += c;
    save();
  }

  function recordAstralAid() {
    rollDailyIfNeeded();
    _data.dailyStats.astralUsed += 1;
    _data.stats.totalAstralUsed += 1;
    save();
  }

  function recordSunBlind() {
    rollDailyIfNeeded();
    _data.dailyStats.rogueBlinded += 1;
    _data.stats.totalRogueBlinded += 1;
    save();
  }

  function recordLevelTime(levelId, timeMs, opts) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var ms = Math.round(Number(timeMs) || 0);
    if (!isFinite(ms) || ms <= 0) return null;

    _data.bestTimes = _data.bestTimes || {};
    var key = String(id);
    var prev = _data.bestTimes[key] && typeof _data.bestTimes[key] === 'object' ? _data.bestTimes[key] : null;
    var prevBestMs = prev && Number(prev.bestTimeMs) > 0 ? Number(prev.bestTimeMs) : null;
    var isNewRecord = !prevBestMs || ms < prevBestMs;
    var bestTimeMs = isNewRecord ? ms : prevBestMs;
    var stepsVal = opts && typeof opts.steps === 'number' ? Math.max(1, Math.round(opts.steps)) : (prev ? prev.bestSteps : 1);
    var bestSteps = (prev && typeof prev.bestSteps === 'number')
      ? (isNewRecord ? stepsVal : Math.min(prev.bestSteps, stepsVal))
      : stepsVal;
    var starsVal = opts && typeof opts.stars === 'number'
      ? Math.max(1, Math.min(3, Math.round(opts.stars)))
      : (Number(_data.bestStars && _data.bestStars[id]) || (prev ? prev.stars : 1));
    var bestStars = Math.max(starsVal, Number(prev && prev.stars) || 0, Number(_data.bestStars && _data.bestStars[id]) || 0);
    var attempts = (prev && Number(prev.attempts) > 0 ? Number(prev.attempts) : 0) + 1;
    var title = (opts && opts.title) || (prev && prev.title) || ('Island #' + id);
    var isBoss = (opts && opts.isBossTrial !== undefined)
      ? !!opts.isBossTrial
      : (prev && prev.isBossTrial !== undefined ? !!prev.isBossTrial : (id % 3 === 0 || id === 50 || id === 100));

    _data.bestTimes[key] = {
      levelId: id,
      bestTimeMs: bestTimeMs,
      bestSteps: bestSteps,
      stars: bestStars,
      attempts: attempts,
      title: String(title),
      isBossTrial: isBoss,
      achievedAt: isNewRecord ? new Date().toISOString() : ((prev && prev.achievedAt) || new Date().toISOString())
    };
    save();

    return {
      levelId: id,
      timeMs: ms,
      bestTimeMs: bestTimeMs,
      previousBestMs: prevBestMs,
      isNewRecord: isNewRecord,
      attempts: attempts
    };
  }

  function getBestTimeForLevel(levelId) {
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var map = _data.bestTimes || {};
    var rec = map[String(id)] || map[id];
    return rec ? Object.assign({}, rec) : null;
  }

  function getBestTimesLeaderboard(opts) {
    var cfg = opts || {};
    var sortBy = cfg.sortBy === 'level' ? 'level' : 'fastest';
    var map = _data.bestTimes || {};
    var list = [];
    Object.keys(map).forEach(function (k) {
      var entry = map[k];
      if (!entry || !(Number(entry.bestTimeMs) > 0)) return;
      var lvl = Math.max(1, Number(entry.levelId || k) || 1);
      list.push({
        levelId: lvl,
        bestTimeMs: Math.round(Number(entry.bestTimeMs)),
        bestSteps: Math.max(1, Number(entry.bestSteps) || 1),
        stars: Math.max(1, Math.min(3, Number(entry.stars || (_data.bestStars && _data.bestStars[lvl])) || 1)),
        attempts: Math.max(1, Number(entry.attempts) || 1),
        title: entry.title || ('Island #' + lvl),
        isBossTrial: entry.isBossTrial !== undefined ? !!entry.isBossTrial : (lvl % 3 === 0 || lvl === 50 || lvl === 100),
        achievedAt: entry.achievedAt || null
      });
    });

    list.sort(function (a, b) {
      if (sortBy === 'level') {
        return a.levelId - b.levelId;
      }
      if (a.bestTimeMs !== b.bestTimeMs) {
        return a.bestTimeMs - b.bestTimeMs;
      }
      return a.levelId - b.levelId;
    });

    if (typeof cfg.limit === 'number' && cfg.limit > 0 && list.length > cfg.limit) {
      return list.slice(0, cfg.limit);
    }
    return list;
  }

  function recordLevelClear(levelId, stars, opts) {
    rollDailyIfNeeded();
    var id = Math.max(1, Math.floor(Number(levelId) || 1));
    var earnedStars = Math.max(1, Math.min(3, Number(stars) || 1));
    var prevStars = _data.bestStars[id] || 0;
    if (earnedStars > prevStars) {
      _data.bestStars[id] = earnedStars;
    }

    if (id > _data.highestCleared) {
      _data.highestCleared = id;
    }
    _data.highestUnlocked = Math.max(_data.highestUnlocked, _data.highestCleared + 1, 101);

    var isBoss = (opts && opts.isBossTrial !== undefined) ? !!opts.isBossTrial : (id % 3 === 0 || id === 50 || id === 100);
    var ev = getEventWindow();
    var baseShards = 12 + earnedStars * 5 + Math.min(45, Math.floor(id * 1.4));
    var bossBonus = isBoss ? 15 : 0;
    var eventBonus = ev.bonusShardsPerClear || 10;
    var totalReward = baseShards + bossBonus + eventBonus;

    _data.sunShards += totalReward;
    _data.dailyStats.clears += 1;
    _data.stats.totalClears += 1;
    _data.stats.recentFailStreak = 0;
    _data.stats.recentWinStreak = (_data.stats.recentWinStreak || 0) + 1;
    if (isBoss) {
      _data.stats.bossClears = (_data.stats.bossClears || 0) + 1;
    }
    if (id > 100) {
      _data.stats.endlessClears += 1;
    }
    _data.stats.threeStarCount = countThreeStarIslands();
    _data.eventClears += (ev.code === 'clockwork_grand' && earnedStars === 3) ? 2 : 1;

    var timeRecord = null;
    if (opts && typeof opts.completionTimeMs === 'number' && opts.completionTimeMs > 0) {
      timeRecord = recordLevelTime(id, opts.completionTimeMs, {
        steps: opts.steps,
        stars: earnedStars,
        title: opts.title,
        isBossTrial: isBoss
      });
    } else {
      save();
    }
    return {
      baseShards: baseShards,
      bossBonus: bossBonus,
      eventBonus: eventBonus,
      totalShards: totalReward,
      highestUnlocked: _data.highestUnlocked,
      timeRecord: timeRecord
    };
  }

  function recordLevelFail(levelId) {
    rollDailyIfNeeded();
    _data.stats.totalFails = (_data.stats.totalFails || 0) + 1;
    _data.stats.recentFailStreak = (_data.stats.recentFailStreak || 0) + 1;
    _data.stats.recentWinStreak = 0;
    save();
    return {
      levelId: Number(levelId) || 1,
      recentFailStreak: _data.stats.recentFailStreak,
      totalFails: _data.stats.totalFails
    };
  }

  function getPerformanceProfile() {
    var clearedCount = 0;
    var starSum = 0;
    Object.keys(_data.bestStars || {}).forEach(function (k) {
      var st = Number(_data.bestStars[k] || 0);
      if (st > 0) {
        clearedCount++;
        starSum += st;
      }
    });
    var avgStars = clearedCount > 0 ? +(starSum / clearedCount).toFixed(2) : 2.0;
    var totalClears = _data.stats.totalClears || 0;
    var totalFails = _data.stats.totalFails || 0;
    var winStreak = _data.stats.recentWinStreak || 0;
    var failStreak = _data.stats.recentFailStreak || 0;
    var threeStarRatio = totalClears > 0 ? +((_data.stats.threeStarCount || 0) / totalClears).toFixed(2) : 0;

    var skillScore = 0;
    if (failStreak >= 2 || (totalFails >= 3 && avgStars < 1.8 && winStreak === 0)) {
      skillScore = -1.0;
    } else if ((avgStars >= 2.65 && clearedCount >= 3) || winStreak >= 4) {
      skillScore = 1.0;
    } else if (avgStars >= 2.25 && winStreak >= 2) {
      skillScore = 0.5;
    }

    var perfOffset = skillScore >= 0.9 ? 1 : (skillScore <= -0.6 ? -1 : 0);
    var tier = perfOffset >= 1 ? 'master' : (skillScore >= 0.4 ? 'adept' : (perfOffset <= -1 ? 'assisted' : 'balanced'));
    var label = perfOffset >= 1 ? 'Ascendant' : (skillScore >= 0.4 ? 'Skilled' : (perfOffset <= -1 ? 'Merciful' : 'Balanced'));

    return {
      skillScore: skillScore,
      perfOffset: perfOffset,
      tier: tier,
      label: label,
      avgStars: avgStars,
      threeStarRatio: threeStarRatio,
      clearedCount: clearedCount,
      winStreak: winStreak,
      failStreak: failStreak,
      totalFails: totalFails
    };
  }

  function grantAdReward(kind, amount) {
    _data.stats.adsWatched += 1;
    if (kind === 'victory2x') {
      var bonus = Math.max(15, Number(amount) || 25);
      _data.sunShards += bonus;
      save();
      triggerRewardHaptic();
      return { shards: bonus };
    }
    if (kind === 'shards') {
      var s = Math.max(15, Number(amount) || 35);
      _data.sunShards += s;
      save();
      triggerRewardHaptic();
      return { shards: s };
    }
    save();
    triggerRewardHaptic();
    return { ok: true };
  }

  function spendShardsForAstral() {
    if (_data.astralBoosters > 0) {
      _data.astralBoosters -= 1;
      save();
      return { paidBy: 'booster', remainingBoosters: _data.astralBoosters };
    }
    if (_data.sunShards < 25) return null;
    _data.sunShards -= 25;
    save();
    return { paidBy: 'shards', cost: 25, sunShards: _data.sunShards };
  }

  function getBestStarsMap() {
    return Object.assign({}, _data.bestStars);
  }

  function getSummary() {
    return {
      sunShards: _data.sunShards,
      highestCleared: _data.highestCleared,
      highestUnlocked: _data.highestUnlocked,
      bestStars: getBestStarsMap(),
      bestTimes: Object.assign({}, _data.bestTimes || {}),
      bestTimesLeaderboard: getBestTimesLeaderboard({ sortBy: 'fastest' }),
      totalStars: getTotalStars(),
      astralBoosters: _data.astralBoosters,
      streak: getStreakInfo(),
      dailyChest: getDailyChestReward(),
      tasks: getTasks(),
      dailyMissions: root.GAME.DailyMissions && typeof root.GAME.DailyMissions.getMissions === 'function'
        ? root.GAME.DailyMissions.getMissions()
        : [],
      shop: getShopState(),
      shopCatalog: getShopCatalog(),
      inventory: getInventory(),
      solarFlareUnlocked: !!(_data.solarFlareUnlocked || (_data.consecutiveDays || 1) >= 5),
      event: getEventInfo(),
      claimableCount: getClaimableCount(),
      stats: Object.assign({}, _data.stats),
      performance: getPerformanceProfile()
    };
  }

  root.GAME.Progress = {
    STORAGE_KEY: STORAGE_KEY,
    STREAK_REWARD_LADDER: STREAK_REWARD_LADDER,
    SHOP_CATALOG: SHOP_CATALOG,
    getSummary: getSummary,
    getPerformanceProfile: getPerformanceProfile,
    getTasks: getTasks,
    getEventInfo: getEventInfo,
    getStreakInfo: getStreakInfo,
    getDailyChestReward: getDailyChestReward,
    getBestStarsMap: getBestStarsMap,
    getBestTimeForLevel: getBestTimeForLevel,
    getBestTimesLeaderboard: getBestTimesLeaderboard,
    getTotalStars: getTotalStars,
    getClaimableCount: getClaimableCount,
    getCurrentDateKey: getCurrentDateKey,
    getDailyMissionsStore: getDailyMissionsStore,
    setDailyMissionsStore: setDailyMissionsStore,
    grantDailyMissionReward: grantDailyMissionReward,
    grantDailyLoginReward: grantDailyLoginReward,
    getShopCatalog: getShopCatalog,
    getShopState: getShopState,
    getInventory: getInventory,
    buyOrEquipShopItem: buyOrEquipShopItem,
    buyConsumable: buyConsumable,
    consumeItem: consumeItem,
    unlockSolarFlareFromStreak: unlockSolarFlareFromStreak,
    applyCosmeticsToScene: applyCosmeticsToScene,
    syncDailyLogin: syncDailyLogin,
    claimDailyChest: claimDailyChest,
    claimTask: claimTask,
    claimEventTier: claimEventTier,
    spendShardsForAstral: spendShardsForAstral,
    grantAdReward: grantAdReward,
    recordAction: recordAction,
    recordGargoyleDefeat: recordGargoyleDefeat,
    recordAstralAid: recordAstralAid,
    recordSunBlind: recordSunBlind,
    recordLevelTime: recordLevelTime,
    recordLevelClear: recordLevelClear,
    recordLevelFail: recordLevelFail
  };
})();
