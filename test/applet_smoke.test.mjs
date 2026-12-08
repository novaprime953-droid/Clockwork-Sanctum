import assert from 'node:assert/strict';
import fs from 'node:fs';
import path from 'node:path';
import test from 'node:test';
import vm from 'node:vm';

const ROOT = process.cwd();

function createGameSandbox() {
  const store = {};
  const sandbox = {
    console,
    Math,
    Date,
    JSON,
    Set,
    Map,
    Array,
    Object,
    Number,
    String,
    Boolean,
    Promise,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    CustomEvent: function (type, init) {
      this.type = type;
      this.detail = init?.detail;
    },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => {
        store[k] = String(v);
      },
      removeItem: (k) => {
        delete store[k];
      },
    },
    navigator: { vibrate: () => false },
  };
  const domListeners = {};
  sandbox.window = sandbox;
  sandbox.addEventListener = (type, fn) => {
    if (!domListeners[type]) domListeners[type] = [];
    domListeners[type].push(fn);
  };
  sandbox.dispatchEvent = (ev) => {
    const list = ev && ev.type && domListeners[ev.type] ? domListeners[ev.type].slice() : [];
    for (const fn of list) fn(ev);
    return true;
  };

  vm.createContext(sandbox);
  for (const file of [
    'public/js/config.js',
    'public/js/event-dispatcher.js',
    'public/js/progression.js',
    'public/js/daily-mission-manager.js',
    'public/js/boss-manager.js',
    'public/js/levels.js',
    'public/js/vfx-manager.js',
    'public/js/rogue-ai.js',
    'public/js/simulation.js',
    'public/js/tutorial-manager.js',
  ]) {
    vm.runInContext(fs.readFileSync(path.join(ROOT, file), 'utf8'), sandbox, {
      filename: file,
    });
  }

  sandbox.GAME.EventDispatcher.init();
  sandbox.GAME.VfxManager.init(null);
  sandbox.GAME.TutorialManager.init();

  sandbox.GAME.Simulation.init({
    world: null,
    contraptions: null,
    units: null,
    vfx: sandbox.GAME.VfxManager,
    audio: null,
    hud: {
      update() {},
      showToast() {},
      showVictory() {},
      showAmbush() {},
      hideVictory() {},
      hideAmbush() {},
    },
  });

  const hapticsCalls = [];
  sandbox.GAME.Haptics = {
    shatter: () => hapticsCalls.push('shatter'),
    bounce: (b) => hapticsCalls.push('bounce:' + b),
    victory: () => hapticsCalls.push('victory'),
    reward: () => hapticsCalls.push('reward'),
    warning: () => hapticsCalls.push('warning'),
    tap: () => hapticsCalls.push('tap'),
  };

  return { sandbox, store, hapticsCalls };
}

test('metadata.json and index.html are synchronized and complete with PWA metadata', () => {
  const meta = JSON.parse(fs.readFileSync(path.join(ROOT, 'metadata.json'), 'utf8'));
  assert.equal(meta.name, 'Clockwork Sanctum');
  assert.ok(meta.description.length > 20);
  assert.ok(Array.isArray(meta.requestFramePermissions));

  const html = fs.readFileSync(path.join(ROOT, 'index.html'), 'utf8');
  assert.ok(html.includes(`<title>${meta.name}</title>`));
  assert.ok(html.includes(meta.description));
  assert.ok(html.includes('id="game-canvas"'));
  assert.ok(html.includes('id="hud-root"'));
  assert.ok(html.includes('rel="apple-touch-icon"'));
  assert.ok(html.includes('name="theme-color"'));
  assert.ok(html.includes('viewport-fit=cover'), 'Expected viewport-fit=cover for iOS notch safe areas');
});

test('all engine scripts, shop UI, privacy policy, PWA assets, and Android deliverables exist', () => {
  const required = [
    '.env.example',
    'public/privacy-policy.html',
    'public/lib/three.min.js',
    'public/js/config.js',
    'public/js/event-dispatcher.js',
    'public/js/progression.js',
    'public/js/daily-mission-manager.js',
    'public/js/boss-manager.js',
    'public/js/levels.js',
    'public/js/textures.js',
    'public/js/world.js',
    'public/js/contraptions.js',
    'public/js/units.js',
    'public/js/vfx-post.js',
    'public/js/vfx-manager.js',
    'public/js/audio.js',
    'public/js/rogue-ai.js',
    'public/js/simulation.js',
    'public/js/hud.js',
    'public/js/tutorial-manager.js',
    'public/js/main.js',
    'public/icon.svg',
    'public/pwa-192x192.png',
    'public/pwa-512x512.png',
    'public/pwa-maskable-512x512.png',
    'public/apple-touch-icon.png',
    'src/config/admobConfig.ts',
    'src/services/admob.ts',
    'src/services/haptics.ts',
    'src/components/SanctumShopModal.tsx',
    'src/components/SettingsModal.tsx',
    'src/components/LevelCompleteOverlay.tsx',
    'src/components/PWAInstallButton.tsx',
    'src/components/OfflineIndicator.tsx',
    'capacitor.config.ts',
    'PLAY_STORE_GUIDE.md',
    'android/app/src/main/AndroidManifest.xml',
    'android/app/build.gradle',
    'android/app/proguard-rules.pro',
    'android/gradle.properties',
    'android/settings.gradle',
    'android/app/src/main/res/values/strings.xml',
    'ios/App/App/Info.plist',
    'ios/App/App/AppDelegate.swift',
    'ios/App/App/capacitor.config.json',
    'ios/App/App/public/index.html',
    'public/assets/welcome/logo_crest.png',
    'public/assets/welcome/btn_play.png',
    'public/assets/welcome/btn_islands.png',
    'public/assets/welcome/mascot_warrior.png',
    'public/assets/welcome/mascot_rogue.png',
    'public/assets/welcome/mascot_mage.png',
    'public/assets/welcome/cube_music.png',
    'public/assets/welcome/cube_stars.png',
    'public/assets/welcome/cube_guide.png',
    'public/assets/welcome/cube_gear.png',
  ];
  for (const rel of required) {
    const full = path.join(ROOT, rel);
    assert.ok(fs.existsSync(full), `Missing ${rel}`);
    assert.ok(fs.statSync(full).size > 80, `Empty ${rel}`);
  }

  const manifest = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/AndroidManifest.xml'),
    'utf8'
  );
  assert.ok(manifest.includes('com.google.android.gms.ads.APPLICATION_ID'));
  assert.ok(manifest.includes('android.permission.INTERNET'));
  assert.ok(manifest.includes('android.permission.ACCESS_NETWORK_STATE'));
  assert.ok(manifest.includes('android.permission.VIBRATE'));

  const viteCfg = fs.readFileSync(path.join(ROOT, 'vite.config.ts'), 'utf8');
  assert.ok(viteCfg.includes("registerType: 'prompt'"), 'VitePWA must use prompt mode to avoid auto-reload');
  assert.ok(!viteCfg.includes("registerType: 'autoUpdate'"), 'VitePWA must not use autoUpdate');

  const envExample = fs.readFileSync(path.join(ROOT, '.env.example'), 'utf8');
  for (const key of [
    'VITE_ADMOB_PRODUCTION',
    'VITE_ADMOB_APP_ID',
    'VITE_ADMOB_BANNER_ID',
    'VITE_ADMOB_INTERSTITIAL_ID',
    'VITE_ADMOB_REWARDED_ID',
  ]) {
    assert.ok(envExample.includes(key), `Missing ${key} in .env.example`);
  }
  const capCfg = fs.readFileSync(path.join(ROOT, 'capacitor.config.ts'), 'utf8');
  assert.ok(capCfg.includes("contentInset: 'always'"), 'Expected Capacitor iOS contentInset config');
});

test('100 curated chapters, Boss Trials (every 3rd + Lv 50..100 Grand Bosses), 14x14 boards, and endless levels (101..106) solve deterministically', () => {
  const { sandbox } = createGameSandbox();

  assert.equal(sandbox.GAME.LEVEL_COUNT, 100);

  const batch = sandbox.GAME_TEST.runAllSolutions();
  assert.equal(batch.allPassed, true);
  assert.ok(batch.total >= 106);

  for (let id = 1; id <= 106; id++) {
    const def = sandbox.GAME.getLevelDefinition(id);
    const expectedBoss = id % 3 === 0 || (id >= 50 && id <= 100 && id % 10 === 0);
    assert.equal(
      !!def.isBossTrial,
      expectedBoss,
      `Level ${id} isBossTrial flag mismatch (expected ${expectedBoss})`
    );
    const expectedGrid = id <= 30 ? 8 : id <= 35 ? 10 : id <= 79 ? 12 : 14;
    assert.equal(def.gridSize || def.tiles.length, expectedGrid, `Level ${id} gridSize mismatch`);

    const res = sandbox.GAME_TEST.runLevelSolution(id);
    assert.equal(res.passed, true, `Level ${id} solution failed`);
    assert.equal(res.victory, true, `Level ${id} did not reach victory`);
  }

  // Verify progressive Rogue speed scaling & Boss Trial surges
  const cfg1 = sandbox.GAME.getRogueSpeedConfig(1);
  assert.equal(cfg1.speed, 1);
  assert.equal(cfg1.surgeEvery, 0);
  assert.equal(sandbox.GAME.getRogueSpeedConfig(10).surgeEvery, 3);
  assert.equal(sandbox.GAME.getRogueSpeedConfig(15).speed, 2);
  assert.ok(sandbox.GAME.getRogueSpeedConfig(15).label.includes('Boss'));
  assert.equal(sandbox.GAME.getRogueSpeedConfig(24).speed, 2);
  assert.equal(sandbox.GAME.getRogueSpeedConfig(50).speed, 3);
  assert.ok(sandbox.GAME.getRogueSpeedConfig(100).speed >= 4);

  const lvl9 = sandbox.GAME.getLevelDefinition(9);
  const lvl26 = sandbox.GAME.getLevelDefinition(26);
  const lvl33 = sandbox.GAME.getLevelDefinition(33);
  const lvl50 = sandbox.GAME.getLevelDefinition(50);
  const lvl80 = sandbox.GAME.getLevelDefinition(80);
  const lvl100 = sandbox.GAME.getLevelDefinition(100);
  assert.ok(lvl9.gargoyles.length >= 3);
  assert.ok(lvl26.gargoyles.length >= 5, `Expected Lv 26 to place >= 5 gargoyles, got ${lvl26.gargoyles.length}`);
  assert.equal(lvl33.gridSize, 10);
  assert.equal(lvl50.gridSize, 12);
  assert.ok(lvl50.gargoyles.length >= 9 && lvl50.isBossTrial === true);
  assert.ok(lvl50.gargoyles.some((g) => g.bossHp >= 3), 'Expected Lv 50 Sovereign Citadel to have a >=3-HP Grand Boss');
  assert.equal(lvl80.gridSize, 14);
  assert.ok(lvl80.gargoyles.some((g) => g.bossHp >= 5), 'Expected Lv 80 Void Chronocitadel to have a >=5-HP Grand Boss');
  assert.equal(lvl100.gridSize, 14);
  assert.ok(lvl100.gargoyles.length >= 10 && lvl100.isBossTrial === true && lvl100.isGrandBoss === true);
  assert.equal(lvl100.rogues.length, 4, 'Expected Lv 100 Citadel to deploy 4 Shadow Rogues');
  assert.ok(lvl100.gargoyles.some((g) => g.bossHp >= 6), 'Expected Lv 100 Helios Eternity to have a 6-HP Grand Boss');

  // Verify Spikes and Heal tiles exist on 10x10, 12x12, and 14x14 maps
  const flat50 = lvl50.tiles.flat();
  assert.ok(flat50.filter((t) => t.type === 'spikes').length >= 6);
  assert.ok(flat50.filter((t) => t.type === 'heal').length >= 2);
  const flat100 = lvl100.tiles.flat();
  assert.ok(flat100.filter((t) => t.type === 'spikes').length >= 10);
  assert.ok(flat100.filter((t) => t.type === 'heal').length >= 3);

  // Verify Rogue steps 2 tiles per player step on speed-2 Boss Trial Lv 24
  sandbox.GAME.Simulation.loadLevel(24, true);
  const stBeforeMove = sandbox.GAME.Simulation.getState();
  const rBefore = { col: stBeforeMove.rogue.col, row: stBeforeMove.rogue.row };
  const firstSolStep = sandbox.GAME.getSolution(24).find((s) => s.type !== 'astralAid');
  assert.ok(firstSolStep);
  sandbox.GAME.Simulation.executeAction(firstSolStep, true);
  const stAfterMove = sandbox.GAME.Simulation.getState();
  const rogueStepsTaken =
    Math.abs(stAfterMove.rogue.col - rBefore.col) + Math.abs(stAfterMove.rogue.row - rBefore.row);
  assert.equal(rogueStepsTaken, 2, `Expected Lv 24 Rogue to move 2 tiles in 1 step, moved ${rogueStepsTaken}`);
});

test('Ember Spike Traps, Heal Springs, and Warrior Sword Strike boss/rogue combat work correctly', () => {
  const { sandbox } = createGameSandbox();

  // Verify Armored Boss HP cracking on Lv 50 via Warrior Sword Strike
  sandbox.GAME.Simulation.loadLevel(50, true);
  const st50 = sandbox.GAME.Simulation.getState();
  const boss = st50.gargoyles.find((g) => g.bossHp > 1);
  assert.ok(boss);
  assert.equal(boss.bossHp, 4);

  const atkRes1 = sandbox.GAME.Simulation.executeAction({ type: 'attack', col: boss.col, row: boss.row }, true);
  assert.equal(atkRes1, true);
  assert.equal(boss.bossHp, 3);

  const atkRes2 = sandbox.GAME.Simulation.executeAction({ type: 'attack', col: boss.col, row: boss.row }, true);
  assert.equal(atkRes2, true);
  assert.equal(boss.bossHp, 2);

  // Verify Rogue Sword Strike deals damage & staggers/holds target Rogue on that step
  sandbox.GAME.Simulation.loadLevel(31, true);
  const st31 = sandbox.GAME.Simulation.getState();
  if (Array.isArray(st31.rogues)) {
    for (let i = 1; i < st31.rogues.length; i++) st31.rogues[i].banished = true;
  }
  const rogueHpBefore = st31.rogue.hp;
  const war31 = st31.heroes.find((h) => h.id === 'warrior');
  const distBeforeStrike = Math.abs(war31.col - st31.rogue.col) + Math.abs(war31.row - st31.rogue.row);
  const rogueAtk = sandbox.GAME.Simulation.executeAction({ type: 'attack', col: st31.rogue.col, row: st31.rogue.row }, true);
  assert.equal(rogueAtk, true);
  assert.ok(st31.rogue.hp < rogueHpBefore, 'Expected Warrior strike to damage Shadow Rogue');
  const distAfterStrike = Math.abs(war31.col - st31.rogue.col) + Math.abs(war31.row - st31.rogue.row);
  assert.ok(distAfterStrike >= 1 && !st31.defeated, 'Expected staggered Rogue not to ambush Warrior on strike turn');

  // Verify Ember Spike (-6 HP) and Sanctum Heal Spring (+6 HP once)
  sandbox.GAME.Simulation.loadLevel(31, true);
  const stHazard = sandbox.GAME.Simulation.getState();
  if (Array.isArray(stHazard.rogues)) {
    for (let i = 0; i < stHazard.rogues.length; i++) stHazard.rogues[i].banished = true;
  }
  if (stHazard.rogue) stHazard.rogue.banished = true;
  stHazard.pendulum = null;
  const warrior = stHazard.heroes.find((h) => h.id === 'warrior');
  const spikeTile = stHazard.tiles.flat().find((t) => t.type === 'spikes');
  const healTile = stHazard.tiles.flat().find((t) => t.type === 'heal');
  assert.ok(spikeTile && healTile);

  const hpBefore = warrior.hp;
  const adjSpike = stHazard.tiles.flat().find(
    (t) =>
      Math.abs(t.col - spikeTile.col) + Math.abs(t.row - spikeTile.row) === 1 &&
      t.walkable !== false &&
      t.type !== 'spikes'
  );
  if (adjSpike) {
    warrior.col = adjSpike.col;
    warrior.row = adjSpike.row;
    const stepSpike = sandbox.GAME.Simulation.executeAction({ type: 'move', heroId: 'warrior', col: spikeTile.col, row: spikeTile.row }, true);
    assert.equal(stepSpike, true);
    assert.equal(warrior.hp, hpBefore - 6);

    const adjHeal = stHazard.tiles.flat().find(
      (t) =>
        Math.abs(t.col - healTile.col) + Math.abs(t.row - healTile.row) === 1 &&
        t.walkable !== false &&
        t.type !== 'spikes'
    );
    if (adjHeal) {
      warrior.col = adjHeal.col;
      warrior.row = adjHeal.row;
      const stepHeal = sandbox.GAME.Simulation.executeAction({ type: 'move', heroId: 'warrior', col: healTile.col, row: healTile.row }, true);
      assert.equal(stepHeal, true);
      assert.equal(warrior.hp, hpBefore);
      assert.equal(healTile.healUsed, true);
    }
  }

  const hudSrc = fs.readFileSync(path.join(ROOT, 'public/js/hud.js'), 'utf8');
  assert.ok(hudSrc.includes("strikeBtn.id = 'cs-strike-btn'"), 'Expected HUD Strike [X] combat button');
});

test('daily-mission-manager generates 3 daily objectives, tracks run feats, and persists completion', () => {
  const { sandbox, store } = createGameSandbox();
  const dm = sandbox.GAME.DailyMissions;
  const prog = sandbox.GAME.Progress;
  assert.ok(dm, 'Expected GAME.DailyMissions to be registered');

  const dayA = '2026-12-05';
  const dayB = '2026-12-06';

  const missionsA1 = dm.syncForDate(dayA);
  const missionsA2 = dm.getMissions(dayA);
  assert.equal(missionsA1.length, 3);
  assert.deepEqual(
    missionsA1.map((m) => m.id),
    missionsA2.map((m) => m.id),
    'Daily missions must remain deterministic for the same date'
  );
  assert.ok(
    missionsA1.some((m) => m.isSingleRun),
    'Daily missions should always include at least one single-run feat'
  );

  // Different date generates a fresh deterministic set of 3 distinct objectives
  const missionsB = dm.getMissions(dayB);
  assert.equal(missionsB.length, 3);
  assert.equal(new Set(missionsB.map((m) => m.id)).size, 3);

  // Switch active date back to dayA and simulate completing a 5-gargoyle Boss run
  dm.syncForDate(dayA);
  dm.onRunStart(30);
  for (let i = 0; i < 5; i++) {
    dm.onGargoyleDefeat(1);
  }
  dm.onAstralAid();
  dm.onSunBlind();
  dm.onSluiceToggle();
  dm.onLevelClear({ levelId: 30, stars: 3, isBossTrial: true, hintsUsed: 0, gargoylesDefeated: 5 });

  const afterA = dm.getMissions(dayA);
  const completedIds = afterA.filter((m) => m.completed).map((m) => m.id);
  assert.ok(completedIds.length >= 1, 'Expected at least one mission to complete after 5-gargoyle Boss clear');

  const shardsBeforeClaim = prog.getSummary().sunShards;
  const claimResult = dm.claimMission(completedIds[0]);
  assert.ok(claimResult && claimResult.shards > 0);
  assert.equal(prog.getSummary().sunShards, shardsBeforeClaim + claimResult.shards);

  // Double-claim is blocked
  assert.equal(dm.claimMission(completedIds[0]), null);

  // Verify persistence in localStorage save payload
  const saved = JSON.parse(store[prog.STORAGE_KEY]);
  assert.ok(saved.dailyMissions && saved.dailyMissions.date === dayA);
  assert.equal(saved.dailyMissions.claimedIds[completedIds[0]], true);
});

test('Sanctum Shop cosmetic unlocks, Boss Trial clear bonus, Haptics events, and retention streaks persist in localStorage', () => {
  const { sandbox, store, hapticsCalls } = createGameSandbox();
  const prog = sandbox.GAME.Progress;

  // Verify live non-instant gargoyle shatter & victory trigger Capacitor Haptics callbacks
  sandbox.GAME.Simulation.loadLevel(1, true);
  const sol1 = sandbox.GAME.getSolution(1);
  for (const step of sol1) {
    sandbox.GAME.Simulation.executeAction(step, false);
  }
  assert.ok(hapticsCalls.includes('shatter'), 'Expected gargoyle shatter to trigger Haptics.shatter');
  assert.ok(hapticsCalls.includes('victory'), 'Expected stage clear to trigger Haptics.victory');

  // Test Boss Trial (+15) shard clear bonus on Level 3 vs normal Level 1
  const clearNormal = prog.recordLevelClear(1, 3, { isBossTrial: false });
  const clearBoss = prog.recordLevelClear(3, 3, { isBossTrial: true });
  assert.equal(clearBoss.bossBonus, 15);
  assert.ok(clearBoss.totalShards > clearNormal.totalShards);

  // Verify starting shop state
  const initialShop = prog.getShopState();
  assert.equal(initialShop.equippedAstralSkin, 'classic_starlight');
  assert.equal(initialShop.equippedBeamEffect, 'solar_gold');

  // Insufficient shards cannot buy Mythic Amethyst skin (cost 260, current shards < 200)
  const failBuy = prog.buyOrEquipShopItem('astralSkins', 'amethyst_crown');
  assert.equal(failBuy.ok, false);
  assert.equal(failBuy.reason, 'insufficient_shards');

  // Grant enough shards via streak rewards to purchase cosmetics
  const day1 = '2026-12-01';
  const day2 = '2026-12-02';
  const day3 = '2026-12-03';
  const day5 = '2026-12-05';

  const s1Info = prog.syncDailyLogin(day1);
  assert.equal(s1Info.currentStreak, 1);
  const chest1 = prog.claimDailyChest(false, day1);
  assert.equal(chest1.shards, 25);

  const s2Info = prog.syncDailyLogin(day2);
  assert.equal(s2Info.currentStreak, 2);
  const chest2 = prog.claimDailyChest(false, day2);
  assert.equal(chest2.shards, 35);

  const boostersBeforeDay3 = prog.getSummary().astralBoosters;
  const s3Info = prog.syncDailyLogin(day3);
  assert.equal(s3Info.currentStreak, 3);
  assert.equal(s3Info.longestStreak, 3);
  const chest3 = prog.claimDailyChest(false, day3);
  assert.equal(chest3.shards, 45);
  assert.equal(chest3.astral, 1);
  assert.equal(prog.getSummary().astralBoosters, boostersBeforeDay3 + 1);

  const streakTask = prog.getTasks().find((t) => t.id === 'ms_streak_3');
  assert.ok(streakTask && streakTask.progress >= 3);
  const claimedMs = prog.claimTask('ms_streak_3');
  assert.ok(claimedMs && claimedMs.shards === 75);

  // Buy & equip Bloodmoon skin + Frost beam
  const buySkin = prog.buyOrEquipShopItem('astralSkins', 'crimson_bloodmoon');
  assert.equal(buySkin.ok, true);
  assert.equal(buySkin.purchased, true);
  assert.equal(prog.getShopState().equippedAstralSkin, 'crimson_bloodmoon');

  const buyBeam = prog.buyOrEquipShopItem('beamEffects', 'cerulean_frost');
  assert.equal(buyBeam.ok, true);
  assert.equal(buyBeam.purchased, true);
  assert.equal(prog.getShopState().equippedBeamEffect, 'cerulean_frost');

  // Re-equipping classic item succeeds for free
  const equipClassic = prog.buyOrEquipShopItem('astralSkins', 'classic_starlight');
  assert.equal(equipClassic.ok, true);
  assert.equal(equipClassic.purchased, false);
  assert.equal(prog.getShopState().equippedAstralSkin, 'classic_starlight');

  // Re-equip Bloodmoon before verifying persistence
  prog.buyOrEquipShopItem('astralSkins', 'crimson_bloodmoon');

  // Skip Day 4 and return on Day 5 -> current streak resets to 1 while longestStreak stays 3
  const s5Info = prog.syncDailyLogin(day5);
  assert.equal(s5Info.currentStreak, 1);
  assert.equal(s5Info.longestStreak, 3);
  assert.ok(s5Info.totalDaysPlayed >= 4);

  const savedJson = JSON.parse(store[prog.STORAGE_KEY]);
  assert.equal(savedJson.longestStreak, 3);
  assert.equal(savedJson.consecutiveDays, 1);
  assert.ok(savedJson.shop.unlockedAstralSkins.includes('crimson_bloodmoon'));
  assert.ok(savedJson.shop.unlockedBeamEffects.includes('cerulean_frost'));
  assert.equal(savedJson.shop.equippedAstralSkin, 'crimson_bloodmoon');
  assert.equal(savedJson.shop.equippedBeamEffect, 'cerulean_frost');
  assert.ok(hapticsCalls.includes('reward'), 'Expected claiming chest/tasks/cosmetics to trigger Haptics.reward');
});

test('soundtrack mute state persists across levels & reloads, and HUD renders floating toggle + menu streak notice', () => {
  const store = {};
  const audioSrc = fs.readFileSync(path.join(ROOT, 'public/js/audio.js'), 'utf8');

  const bootAudioVm = () => {
    const sb = {
      console,
      Math,
      Date,
      Number,
      String,
      Boolean,
      Promise,
      setTimeout: () => 0,
      clearTimeout: () => {},
      setInterval: () => 0,
      clearInterval: () => {},
      CustomEvent: function (type, init) {
        this.type = type;
        this.detail = init?.detail;
      },
      localStorage: {
        getItem: (k) => (k in store ? store[k] : null),
        setItem: (k, v) => {
          store[k] = String(v);
        },
        removeItem: (k) => {
          delete store[k];
        },
      },
      location: { search: '' },
      addEventListener: () => {},
      dispatchEvent: () => true,
    };
    sb.window = sb;
    vm.createContext(sb);
    vm.runInContext(audioSrc, sb, { filename: 'public/js/audio.js' });
    sb.GAME.Audio.init();
    return sb;
  };

  const vm1 = bootAudioVm();
  assert.equal(vm1.GAME.Audio.isMusicMuted(), false);
  assert.equal(vm1.GAME.Audio.isMuted(), false);

  // Mute soundtrack via floating HUD control
  vm1.GAME.Audio.toggleMusicMuted();
  assert.equal(vm1.GAME.Audio.isMusicMuted(), true);
  assert.equal(vm1.GAME.Audio.isMuted(), false, 'Muting soundtrack alone should preserve SFX');
  assert.equal(store.cs_soundtrack_muted_v1, '1');

  // Advancing levels must keep soundtrack muted
  vm1.GAME.Audio.setLevel(2);
  vm1.GAME.Audio.setLevel(15);
  vm1.GAME.Audio.setLevel(32);
  assert.equal(vm1.GAME.Audio.isMusicMuted(), true);

  // Fresh reload restores persisted soundtrack mute state
  const vm2 = bootAudioVm();
  assert.equal(vm2.GAME.Audio.isMusicMuted(), true);

  // Unmuting persists cleanly too
  vm2.GAME.Audio.toggleMusicMuted();
  assert.equal(vm2.GAME.Audio.isMusicMuted(), false);
  assert.equal(store.cs_soundtrack_muted_v1, '0');

  const hudSrc = fs.readFileSync(path.join(ROOT, 'public/js/hud.js'), 'utf8');
  assert.ok(hudSrc.includes('id="cs-floating-bgm-btn"') || hudSrc.includes("floatingBgmBtn.id = 'cs-floating-bgm-btn'"));
  assert.ok(hudSrc.includes('handleToggleMusicMute'));
  assert.ok(hudSrc.includes('id="cs-welcome-streak-notice"'));
  assert.ok(hudSrc.includes('handleClaimStreakBanner'));
  assert.ok(hudSrc.includes('game:progress-change'));

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8');
  assert.ok(cssSrc.includes('.cs-floating-bgm-btn'));
  assert.ok(cssSrc.includes('.cs-welcome-streak-notice'));
  assert.ok(cssSrc.includes('.cs-boss-bar'));
});

test('BossManager triggers battles every 10 levels with health bar, patterns, and performance-scaled encounters across 100 levels', () => {
  const { sandbox } = createGameSandbox();
  const bm = sandbox.GAME.BossManager;
  const prog = sandbox.GAME.Progress;
  assert.ok(bm, 'Expected GAME.BossManager to be registered');

  // 1. Boss battles trigger strictly every 10 levels across all 100 curated chapters
  for (let lvl = 1; lvl <= 100; lvl++) {
    assert.equal(bm.isBossLevel(lvl), lvl >= 10 && lvl % 10 === 0, `Boss check mismatch at Lv ${lvl}`);
  }

  // 2. Load Level 10 Grand Boss encounter & inspect HUD snapshot + strike/astral mechanics
  sandbox.GAME.Simulation.loadLevel(10, true);
  const st10 = sandbox.GAME.Simulation.getState();
  assert.equal(st10.isGrandBoss, true);
  assert.ok(st10.bossBattle && st10.bossBattle.active);
  const snapInit = bm.getHudSnapshot(st10);
  assert.ok(snapInit && snapInit.active && snapInit.maxHp >= 2);
  assert.equal(snapInit.hp, snapInit.maxHp);

  // Trigger Astral Aid: freezes Boss pattern & all active Shadow Rogues
  const aidRes = sandbox.GAME.Simulation.executeAction({ type: 'astralAid' }, true);
  assert.equal(aidRes, true);
  assert.ok(st10.bossBattle.frozenTurns > 0, 'Expected Astral Aid to time-lock Grand Boss');
  assert.ok(st10.rogue && st10.rogue.frozenSteps > 0);

  // Strike Boss Gargoyle directly on Level 30 to reduce Boss HP bar & trigger stagger
  sandbox.GAME.Simulation.loadLevel(30, true);
  const st30 = sandbox.GAME.Simulation.getState();
  const boss30 = st30.gargoyles.find((g) => g.isBoss && g.bossHp > 1);
  assert.ok(boss30, 'Expected Level 30 to feature an armored Grand Boss Gargoyle');
  const hpBefore30 = bm.getHudSnapshot(st30).hp;
  const struck30 = sandbox.GAME.Simulation.executeAction({ type: 'attack', col: boss30.col, row: boss30.row }, true);
  assert.equal(struck30, true);
  const snapAfterStrike = bm.getHudSnapshot(st30);
  assert.ok(snapAfterStrike.hp < hpBefore30, 'Expected Boss HP bar to drop after Warrior Sword Strike');
  assert.equal(snapAfterStrike.staggeredTurns, 1, 'Expected Boss to be staggered on strike turn');

  // 3. Dynamic player performance profile + level generator scaling across all 100 levels
  for (let i = 1; i <= 5; i++) {
    prog.recordLevelClear(i, 3, { isBossTrial: i % 3 === 0 });
  }
  const highPerf = prog.getPerformanceProfile();
  assert.equal(highPerf.perfOffset, 1, 'Expected 5 consecutive 3-star clears to earn +1 performance offset');

  const highLv20 = sandbox.GAME.buildLevelWithPerformance(20, { perfOffset: 1 });
  const lowLv20 = sandbox.GAME.buildLevelWithPerformance(20, { perfOffset: -1 });
  assert.ok(highLv20.rogues.length >= lowLv20.rogues.length, 'High-skill curve should deploy >= Rogues than assisted curve');
  assert.ok(highLv20.gargoyles.length >= lowLv20.gargoyles.length, 'High-skill curve should place >= Gargoyles than assisted curve');

  // Verify Lv 1..100 solve cleanly under both assisted (-1) and mastery (+1) performance profiles
  for (const perfOffset of [-1, 1]) {
    for (let id = 1; id <= 100; id++) {
      sandbox.GAME.buildLevelWithPerformance(id, { perfOffset });
      const simRes = sandbox.GAME_TEST.runLevelSolution(id);
      assert.equal(simRes.victory, true, `Level ${id} failed under perfOffset=${perfOffset}`);
    }
  }

  // Record consecutive fails -> shifts performance profile to assisted (-1)
  prog.recordLevelFail(40);
  prog.recordLevelFail(40);
  const lowPerf = prog.getPerformanceProfile();
  assert.equal(lowPerf.perfOffset, -1, 'Expected consecutive fails to activate assisted difficulty offset');

  const hudSrc = fs.readFileSync(path.join(ROOT, 'public/js/hud.js'), 'utf8');
  assert.ok(hudSrc.includes('cs-boss-bar'));
  assert.ok(hudSrc.includes('getHudSnapshot'));

  const unitsSrc = fs.readFileSync(path.join(ROOT, 'public/js/units.js'), 'utf8');
  assert.ok(unitsSrc.includes('MAX_ROGUE_SLOTS = 4'));
});

test('VfxManager shatter explosions, 5-day streak Solar Flare unlock, real Shop consumables & audio/haptic settings work end-to-end', () => {
  const { sandbox, store, hapticsCalls } = createGameSandbox();
  const vfx = sandbox.GAME.VfxManager;
  const dm = sandbox.GAME.DailyMissions;
  const prog = sandbox.GAME.Progress;
  const sim = sandbox.GAME.Simulation;

  // 1. VfxManager spawns explosive bursts when a sunbeam shatters a gargoyle in live turn execution
  sim.loadLevel(1, true);
  vfx.clear();
  const burstsBefore = vfx.getStats().explosionsTriggered;
  const sol1 = sandbox.GAME.LEVEL_SOLUTIONS[1];
  for (const step of sol1) {
    sim.executeAction(step, false);
  }
  const vfxStats = vfx.getStats();
  assert.ok(vfxStats.explosionsTriggered - burstsBefore >= 3, 'Expected sunbeam shatter to trigger VfxManager explosions for all 3 gargoyles');
  assert.equal(vfxStats.lastTriggerKind, 'gargoyle_shatter');
  assert.ok(hapticsCalls.some((c) => c.startsWith('bounce:')), 'Expected sunbeam bounce to trigger hapticBounce');
  vfx.update(0.12);
  vfx.update(2.0);
  assert.equal(vfx.getStats().activeSparks, 0, 'Expected sparks to clean up after lifetime expires');

  // 2. 5-day consecutive streak unlocks Solar Flare power-up & grants +2 free charges
  const streakDates = ['2026-11-10', '2026-11-11', '2026-11-12', '2026-11-13', '2026-11-14'];
  let streakSnap = null;
  for (let i = 0; i < streakDates.length; i++) {
    streakSnap = dm.syncDailyStreak(streakDates[i]);
    if (i < 4) {
      assert.equal(streakSnap.solarFlareUnlocked, false, `Solar Flare should stay locked on Day ${i + 1}`);
    }
  }
  assert.equal(streakSnap.currentStreak, 5);
  assert.equal(streakSnap.solarFlareUnlocked, true);
  assert.ok(streakSnap.solarFlareCharges >= 2, 'Expected 5-day streak to grant +2 free Solar Flare charges');

  // Skipping a day resets consecutive streak while preserving unlocked Solar Flare
  const brokenSnap = dm.syncDailyStreak('2026-11-16');
  assert.equal(brokenSnap.currentStreak, 1);
  assert.equal(brokenSnap.solarFlareUnlocked, true);

  // 3. Real shop consumables: purchase + use in live level (Solar Flare, Astral Elixir, Vitality Tonic, Aegis Ward Prism)
  prog.grantAdReward('shards', 300);
  const buyElixir = prog.buyConsumable('astral_elixir');
  const buyTonic = prog.buyConsumable('vitality_tonic');
  const buyWard = prog.buyConsumable('chronos_prism');
  assert.equal(buyElixir.ok, true);
  assert.equal(buyTonic.ok, true);
  assert.equal(buyWard.ok, true);

  sim.loadLevel(1, true);
  const st = sim.getState();
  const aidBefore = st.astralAid.charges;
  const useElixir = sim.useConsumableItem('astral_elixir', false);
  assert.equal(useElixir.ok, true);
  assert.equal(sim.getState().astralAid.charges, aidBefore + 1);

  st.heroes[0].hp = 10;
  const expectedHp = Math.min(st.heroes[0].maxHp || 20, 10 + 12);
  const useTonic = sim.useConsumableItem('vitality_tonic', false);
  assert.equal(useTonic.ok, true);
  assert.equal(sim.getState().heroes[0].hp, expectedHp);

  const useWard = sim.useConsumableItem('chronos_prism', false);
  assert.equal(useWard.ok, true);
  assert.equal(sim.getState().aegisShield, 1);

  // Use Solar Flare earned from 5-day streak -> shatters a gargoyle, triggers flare burst & freezes Rogue
  const flaresBefore = vfx.getStats().solarFlaresTriggered;
  const defBefore = sim.getState().gargoyles.filter((g) => g.defeated).length;
  const flareRes = sim.useSolarFlare(false);
  assert.equal(flareRes.ok, true);
  const defAfter = sim.getState().gargoyles.filter((g) => g.defeated).length;
  assert.ok(defAfter > defBefore, 'Expected Solar Flare to shatter a Gargoyle');
  assert.ok(sim.getState().rogue.frozenSteps >= 2, 'Expected Solar Flare to freeze Shadow Rogue');
  assert.ok(vfx.getStats().solarFlaresTriggered - flaresBefore >= 1, 'Expected Solar Flare VFX burst');

  // 4. SFX volume persistence in audio.js + Settings & Haptic intensity wiring
  const audioSrc = fs.readFileSync(path.join(ROOT, 'public/js/audio.js'), 'utf8');
  const audioVm = {
    console,
    Math,
    Date,
    Number,
    String,
    Boolean,
    Promise,
    setTimeout: () => 0,
    clearTimeout: () => {},
    setInterval: () => 0,
    clearInterval: () => {},
    CustomEvent: function (type, init) {
      this.type = type;
      this.detail = init?.detail;
    },
    localStorage: {
      getItem: (k) => (k in store ? store[k] : null),
      setItem: (k, v) => { store[k] = String(v); },
      removeItem: (k) => { delete store[k]; },
    },
    location: { search: '' },
    addEventListener: () => {},
    dispatchEvent: () => true,
  };
  audioVm.window = audioVm;
  vm.createContext(audioVm);
  vm.runInContext(audioSrc, audioVm, { filename: 'public/js/audio.js' });
  audioVm.GAME.Audio.init();
  audioVm.GAME.Audio.setSfxVolume(0.35);
  assert.equal(store.cs_sfx_volume_v1, '0.35');
  assert.equal(audioVm.GAME.Audio.getSfxVolume(), 0.35);

  const settingsSrc = fs.readFileSync(path.join(ROOT, 'src/components/SettingsModal.tsx'), 'utf8');
  assert.ok(settingsSrc.includes('Background Music'));
  assert.ok(settingsSrc.includes('Sound Effects Volume'));
  assert.ok(settingsSrc.includes('Haptic Feedback'));
  assert.ok(settingsSrc.includes('Solar Flare'));

  const shopSrc = fs.readFileSync(path.join(ROOT, 'src/components/SanctumShopModal.tsx'), 'utf8');
  assert.ok(shopSrc.includes('Usable Items'));
  assert.ok(shopSrc.includes('handleBuyConsumable'));
  assert.ok(shopSrc.includes('handleUseConsumable'));

  const hapticsSrc = fs.readFileSync(path.join(ROOT, 'src/services/haptics.ts'), 'utf8');
  assert.ok(hapticsSrc.includes('cs_haptic_intensity_v1'));
  assert.ok(hapticsSrc.includes('hapticBounce'));
});

test('RogueAI pathing, level-progressive speed, game-loop collision, TutorialManager (Lv 1-3), and Play Store checks pass', () => {
  const { sandbox } = createGameSandbox();
  const ai = sandbox.GAME.RogueAI;
  const tut = sandbox.GAME.TutorialManager;
  const sim = sandbox.GAME.Simulation;

  assert.ok(ai, 'Expected GAME.RogueAI to be registered');
  assert.ok(tut, 'Expected GAME.TutorialManager to be registered');

  // 1. Progressive chase speed scaling across levels
  const p1 = ai.getSpeedProfileForLevel(1);
  const p25 = ai.getSpeedProfileForLevel(25);
  const p50 = ai.getSpeedProfileForLevel(50);
  const p70 = ai.getSpeedProfileForLevel(70);
  assert.equal(p1.speed, 1);
  assert.equal(p25.speed, 2);
  assert.equal(p50.speed, 3);
  assert.ok(p70.speed >= 4, 'Expected endless Horizon Lv 70 Rogue chase speed to scale above curated speed');

  // 2. Shortest walkable path calculation & game-loop collision detection (with Aegis Ward + Ambush)
  sim.loadLevel(1, false);
  const st1 = sim.getState();
  const pathInfo = ai.computePath(st1, st1.rogue);
  assert.ok(pathInfo.path.length >= 1 && pathInfo.distToWarrior === pathInfo.path.length);

  // Place Warrior & Rogue on colliding tile while Aegis Ward active -> Simulation.update blocks & freezes Rogue
  const war = st1.heroes.find((h) => h.id === 'warrior');
  st1.aegisShield = 1;
  st1.rogue.col = war.col;
  st1.rogue.row = war.row;
  st1.rogue.frozenSteps = 0;
  sim.update(1 / 60, 0.016);
  assert.equal(st1.aegisShield, 0, 'Expected loop collision check to consume Aegis Ward');
  assert.ok(st1.rogue.frozenSteps >= 2, 'Expected Aegis Ward collision defense to freeze Rogue');
  assert.equal(st1.defeated, false);

  // Clear freeze & place colliding again -> Simulation.update triggers Shadow Ambush defeat
  st1.rogue.frozenSteps = 0;
  sim.update(1 / 60, 0.033);
  assert.equal(st1.defeated, true);
  assert.equal(st1.ambushed, true);

  // 3. TutorialManager guides Levels 1, 2, and 3 (Mirror Drag + Astral Aid [F]) and hides on Level 4+
  tut.reset();
  for (const lvl of [1, 2, 3]) {
    sim.loadLevel(lvl, false);
    assert.equal(tut.isActiveForLevel(lvl), true, `Expected Tutorial active on Level ${lvl}`);
    const step1 = tut.getCurrentHint();
    assert.ok(step1 && step1.title.includes('Astral Aid'), `Expected Lv ${lvl} Step 1 to explain Mage's Astral Aid`);
    // Using Astral Aid auto-advances to the Mirror Dragging hint
    const usedAid = sim.executeAction({ type: 'astralAid' }, true);
    assert.equal(usedAid, true);
    const step2 = tut.getCurrentHint();
    assert.ok(
      step2 && step2.body.toLowerCase().includes('drag') && step2.body.toLowerCase().includes('mirror'),
      `Expected Lv ${lvl} Step 2 to explain dragging mirrors to direct sunbeams`
    );
  }

  sim.loadLevel(4, false);
  assert.equal(tut.isActiveForLevel(4), false);
  assert.equal(tut.getCurrentHint(), null);

  // 4. Verify mirror drag + React modal input isolation & updated Play Store guide
  const mainSrc = fs.readFileSync(path.join(ROOT, 'public/js/main.js'), 'utf8');
  assert.ok(mainSrc.includes('applyMirrorDragDelta'), 'Expected pointer mirror dragging in main.js');
  assert.ok(mainSrc.includes("document.getElementById('root')"), 'Expected React modal pointer isolation in main.js');

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('./js/rogue-ai.js'));
  assert.ok(appSrc.includes('./js/tutorial-manager.js'));

  const guideSrc = fs.readFileSync(path.join(ROOT, 'PLAY_STORE_GUIDE.md'), 'utf8');
  assert.ok(guideSrc.includes('100 curated chapters'));
  assert.ok(!guideSrc.includes('30 curated chapters'));
});

test('Daily login currency rewards, localStorage best-times leaderboard, and Best Times HUD tab work end-to-end', () => {
  const { sandbox, store } = createGameSandbox();
  const dm = sandbox.GAME.DailyMissions;
  const prog = sandbox.GAME.Progress;

  // 1. Daily login reward grants Sun Shards on first open of the day and prevents duplicate grants same day
  const shardsStart = prog.getSummary().sunShards;
  const day1Claim = dm.claimDailyLoginReward('2026-12-01');
  assert.equal(day1Claim.granted, true);
  assert.equal(day1Claim.shards, 20);
  assert.equal(prog.getSummary().sunShards, shardsStart + 20);

  const day1Repeat = dm.claimDailyLoginReward('2026-12-01');
  assert.equal(day1Repeat.granted, false);
  assert.equal(day1Repeat.alreadyClaimed, true);
  assert.equal(prog.getSummary().sunShards, shardsStart + 20);

  // Consecutive daily logins scale reward currency with streak days
  const day2Claim = dm.claimDailyLoginReward('2026-12-02');
  assert.equal(day2Claim.granted, true);
  assert.equal(day2Claim.currentStreak, 2);
  assert.equal(day2Claim.shards, 30);

  // 2. LocalStorage speedrun leaderboard tracks fastest completion time per level
  const rSlow = prog.recordLevelClear(1, 2, { completionTimeMs: 12450, steps: 5, title: 'The Sundial Courtyard' });
  assert.ok(rSlow.timeRecord && rSlow.timeRecord.bestTimeMs === 12450 && rSlow.timeRecord.isNewRecord === true);

  const rFast = prog.recordLevelTime(1, 6120, { steps: 4, stars: 3, title: 'The Sundial Courtyard' });
  assert.equal(rFast.bestTimeMs, 6120);
  assert.equal(rFast.isNewRecord, true);

  const rSlowerRetry = prog.recordLevelTime(1, 9800, { steps: 4, stars: 3, title: 'The Sundial Courtyard' });
  assert.equal(rSlowerRetry.bestTimeMs, 6120);
  assert.equal(rSlowerRetry.isNewRecord, false);
  assert.equal(rSlowerRetry.attempts, 3);

  prog.recordLevelTime(10, 4210, { steps: 5, stars: 3, title: 'The Terraced Conduit', isBossTrial: true });
  prog.recordLevelTime(100, 18540, { steps: 10, stars: 3, title: 'The Helios Eternity', isBossTrial: true });

  const fastBoard = prog.getBestTimesLeaderboard({ sortBy: 'fastest' });
  assert.equal(fastBoard.length, 3);
  assert.equal(fastBoard[0].levelId, 10);
  assert.equal(fastBoard[0].bestTimeMs, 4210);
  assert.equal(fastBoard[1].levelId, 1);
  assert.equal(fastBoard[2].levelId, 100);

  const levelBoard = prog.getBestTimesLeaderboard({ sortBy: 'level' });
  assert.deepEqual(Array.from(levelBoard.map((x) => x.levelId)), [1, 10, 100]);

  const persisted = JSON.parse(store[prog.STORAGE_KEY]);
  assert.equal(persisted.bestTimes['1'].bestTimeMs, 6120);
  assert.equal(persisted.bestTimes['100'].bestTimeMs, 18540);
  assert.equal(persisted.dailyLoginRewardDate, '2026-12-02');

  // 3. Best Times HUD tab, welcome button, and CSS styles exist
  const hudSrc = fs.readFileSync(path.join(ROOT, 'public/js/hud.js'), 'utf8');
  assert.ok(hudSrc.includes('data-tab="best_times"'));
  assert.ok(hudSrc.includes('cs-welcome-best-times-btn'));
  assert.ok(hudSrc.includes('getBestTimesLeaderboard'));

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8');
  assert.ok(cssSrc.includes('.cs-best-times-list'));
  assert.ok(cssSrc.includes('.cs-best-time-val'));
});

test('Simulation handles rotatingObstacles, movingPlatforms, and shiftingEmitters cleanly across 100 scaling levels', () => {
  const { sandbox } = createGameSandbox();
  const sim = sandbox.GAME.Simulation;

  // 1. Register a custom synthetic test level exercising all three modifiers simultaneously
  sandbox.GAME.LEVELS[999] = {
    id: 999,
    gridSize: 8,
    name: 'Modifier Calibration Chamber',
    title: 'Modifier Calibration Chamber',
    tiles: Array.from({ length: 8 }, (_, r) =>
      Array.from({ length: 8 }, (_, c) => ({
        col: c,
        row: r,
        type: (r === 5 && c >= 2 && c <= 4) ? 'chasm' : 'sandstone',
        walkable: !(r === 5 && c >= 2 && c <= 4),
        blocksBeam: false,
        blocksWater: !(r === 5 && c >= 2 && c <= 4)
      }))
    ),
    heroes: [
      { id: 'warrior', type: 'warrior', name: 'Warrior', col: 2, row: 5, hp: 24, maxHp: 24, ap: 99, maxAp: 99, move: 8, moveRange: 8, power: 3, armor: 2 }
    ],
    rogue: { id: 'rogue', type: 'rogue', name: 'Shadow Rogue', col: 7, row: 6, hp: 18, maxHp: 18, speed: 1, frozenSteps: 5, banished: false },
    astralAid: { charges: 2, maxCharges: 2, freezeSteps: 2 },
    gargoyles: [
      { id: 'g1', type: 'gargoyle', col: 6, row: 2, hp: 9, maxHp: 9, armor: 3, defeated: false }
    ],
    emitters: [
      { id: 'e1', col: 0, row: 2, dir: 2, active: true, blocksTile: true }
    ],
    mirrors: [
      { id: 'm1', col: 1, row: 6, rot: 0, movable: true, rotatable: true }
    ],
    rotatingObstacles: [
      { id: 'ro_1', col: 3, row: 2, rot: 1, deltaRot: 1, interval: 1, blocksWalk: true, blockMode: 'axis' }
    ],
    movingPlatforms: [
      { id: 'mp_1', col: 2, row: 5, width: 1, height: 1, axis: 'col', minPos: 2, maxPos: 4, stepDir: 1, interval: 1, carriesEntities: true }
    ],
    shiftingEmitters: [
      { id: 'se_1', emitterId: 'e1', mode: 'rotate', interval: 1, dirSequence: [2, 1], dirIndex: 0 }
    ],
    gearRows: [],
    sluiceGates: [],
    exit: { col: 4, row: 0, unlocked: false, exitOnClear: true }
  };
  sandbox.GAME.LEVEL_SOLUTIONS[999] = [
    { type: 'rotateMirror', mirrorId: 'm1', deltaRot: 1 }
  ];

  sim.loadLevel(999, true);
  let st = sim.getState();

  // Initially: emitter aims South (dir=2), rotating baffle at (3,2) is rot=1 (blocks E-W beams!), hero stands on moving platform at (2,5) over chasm
  assert.equal(st.gargoyles[0].defeated, false);
  assert.equal(st.heroes[0].col, 2);
  assert.equal(st.movingPlatforms[0].col, 2);
  assert.equal(st.rotatingObstacles[0].rot, 1);
  assert.equal(st.emitters[0].dir, 2);
  assert.equal(sim.getActiveModifiers().length, 3);

  // astralAid does NOT step modifiers (keeps deterministic 0-step freeze parity)
  assert.equal(sim.executeAction({ type: 'astralAid' }, true), true);
  assert.equal(st.rotatingObstacles[0].rot, 1);
  assert.equal(st.movingPlatforms[0].col, 2);
  assert.equal(st.emitters[0].dir, 2);

  // Player step 1 (rotate dummy mirror at 1,6): triggers all 3 modifiers!
  // - rotatingObstacle turns 1 -> 2 (E-W open!)
  // - movingPlatform glides (2,5) -> (3,5), carrying Warrior from (2,5) -> (3,5) over chasm!
  // - shiftingEmitter rotates dir 2 -> 1 (East!), piercing open baffle at (3,2) to shatter Gargoyle g1 at (6,2)!
  assert.equal(sim.executeAction({ type: 'rotateMirror', mirrorId: 'm1', deltaRot: 1 }, true), true);
  st = sim.getState();
  assert.equal(st.rotatingObstacles[0].rot, 2);
  assert.equal(st.movingPlatforms[0].col, 3);
  assert.equal(st.heroes[0].col, 3, 'Expected movingPlatform to carry Warrior across chasm');
  assert.equal(st.emitters[0].dir, 1);
  assert.equal(st.gargoyles[0].defeated, true, 'Expected shifted sunlight + opened rotating baffle to shatter Gargoyle');
  assert.equal(st.victory, true);

  // Undo cleanly restores modifier positions/rotations/emitter directions
  assert.equal(sim.undo(), true);
  st = sim.getState();
  assert.equal(st.rotatingObstacles[0].rot, 1);
  assert.equal(st.movingPlatforms[0].col, 2);
  assert.equal(st.heroes[0].col, 2);
  assert.equal(st.emitters[0].dir, 2);
  assert.equal(st.gargoyles[0].defeated, false);
  assert.equal(st.victory, false);
  delete sandbox.GAME.LEVELS[999];
  delete sandbox.GAME.LEVEL_SOLUTIONS[999];

  // 2. Verify progressive modifier & complexity scaling across curated 100 levels
  const l15 = sandbox.GAME.getLevelDefinition(15);
  const l25 = sandbox.GAME.getLevelDefinition(25);
  const l40 = sandbox.GAME.getLevelDefinition(40);
  const l75 = sandbox.GAME.getLevelDefinition(75);
  const l100 = sandbox.GAME.getLevelDefinition(100);

  assert.ok(l15.rotatingObstacles && l15.rotatingObstacles.length >= 1, 'Expected Lv 15+ to feature rotatingObstacles');
  assert.ok(l25.movingPlatforms && l25.movingPlatforms.length >= 1, 'Expected Lv 25+ to feature movingPlatforms');
  assert.ok(l40.shiftingEmitters && l40.shiftingEmitters.length >= 1, 'Expected Lv 40+ to feature shiftingEmitters');
  assert.ok(l75.rotatingObstacles.length >= 1 && l75.movingPlatforms.length >= 1 && l75.shiftingEmitters.length >= 1);
  assert.ok(l100.rotatingObstacles.length >= 1 && l100.movingPlatforms.length >= 1 && l100.shiftingEmitters.length >= 1);

  const c10 = sandbox.GAME.getDifficultyCurveConfig(10);
  const c50 = sandbox.GAME.getDifficultyCurveConfig(50);
  const c100 = sandbox.GAME.getDifficultyCurveConfig(100);
  assert.ok(c100.bounceTarget >= c50.bounceTarget && c50.bounceTarget >= c10.bounceTarget, 'Sunbeam bounce complexity should scale across 100 levels');
  assert.ok(c100.gargoyleCount >= c50.gargoyleCount && c50.gargoyleCount >= c10.gargoyleCount, 'Gargoyle count should scale across 100 levels');
  assert.ok(c100.rogueCount >= c50.rogueCount && c50.rogueCount >= c10.rogueCount, 'Rogue count should scale across 100 levels');

  // 3. Verify 3D contraptions, world grounding, and HUD modifier strip hooks exist
  const contrSrc = fs.readFileSync(path.join(ROOT, 'public/js/contraptions.js'), 'utf8');
  assert.ok(contrSrc.includes('createRotObstacleRig'));
  assert.ok(contrSrc.includes('createMovingPlatformRig'));
  const worldSrc = fs.readFileSync(path.join(ROOT, 'public/js/world.js'), 'utf8');
  assert.ok(worldSrc.includes('isWorldPosOnMovingPlatform'));
  const hudSrc = fs.readFileSync(path.join(ROOT, 'public/js/hud.js'), 'utf8');
  assert.ok(hudSrc.includes('cs-mod-strip'));
});

test('Centralized EventDispatcher and LevelCompleteOverlay Next Level, Replay, Armory, and 2x Shards actions work end-to-end', () => {
  const { sandbox } = createGameSandbox();
  const sim = sandbox.GAME.Simulation;
  const disp = sandbox.GAME.EventDispatcher;
  const prog = sandbox.GAME.Progress;
  assert.ok(disp && typeof disp.dispatch === 'function', 'Expected GAME.EventDispatcher');

  const eventsSeen = [];
  sandbox.addEventListener('game:open-shop', () => eventsSeen.push('game:open-shop'));
  sandbox.addEventListener('game:sim-state', (ev) => {
    if (ev && ev.detail) eventsSeen.push(`sim:${ev.detail.levelId}:${Boolean(ev.detail.victory)}`);
  });

  // 1. Solve Level 1 -> victory === true
  sim.loadLevel(1, false);
  for (const step of sandbox.GAME.LEVEL_SOLUTIONS[1]) {
    sim.executeAction(step, false);
  }
  assert.equal(sim.getState().victory, true);

  // 2. 2x Shards via EventDispatcher
  const shardsBefore = prog.getSummary().sunShards;
  disp.dispatch('game:claim-double-shards', { levelId: 1 });
  assert.equal(sim.getState().lastDoubleClaimed, true);
  assert.ok(prog.getSummary().sunShards > shardsBefore);

  // 3. Armory button event forwards cleanly to game:open-shop
  sandbox.dispatchEvent(new sandbox.CustomEvent('game:open-armory', { detail: { source: 'level-complete' } }));
  assert.ok(eventsSeen.includes('game:open-shop'));

  // 4. Replay button restarts current level & clears victory state
  sandbox.dispatchEvent(new sandbox.CustomEvent('game:replay-level', { detail: { levelId: 1 } }));
  assert.equal(sim.getState().levelId, 1);
  assert.equal(sim.getState().victory, false);
  assert.equal(sim.getState().steps, 0);

  // 5. Solve Level 1 again -> Next Level advances directly to Level 2
  for (const step of sandbox.GAME.LEVEL_SOLUTIONS[1]) {
    sim.executeAction(step, false);
  }
  assert.equal(sim.getState().victory, true);
  sandbox.dispatchEvent(new sandbox.CustomEvent('game:next-level', { detail: { levelId: 2, fromLevelId: 1 } }));
  assert.equal(sim.getState().levelId, 2);
  assert.equal(sim.getState().victory, false);

  // 6. Verify CSS pointer-events fix & React wiring in LevelCompleteOverlay.tsx and App.tsx
  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8');
  const lvlCompBlock = cssSrc.slice(cssSrc.indexOf('.cs-lvlcomp-backdrop'), cssSrc.indexOf('.cs-lvlcomp-card'));
  assert.ok(lvlCompBlock.includes('pointer-events: auto'), 'Expected .cs-lvlcomp-backdrop to set pointer-events: auto inside #root');

  const overlaySrc = fs.readFileSync(path.join(ROOT, 'src/components/LevelCompleteOverlay.tsx'), 'utf8');
  assert.ok(overlaySrc.includes('game:next-level'));
  assert.ok(overlaySrc.includes('game:replay-level'));
  assert.ok(overlaySrc.includes('game:open-armory'));
  assert.ok(overlaySrc.includes('game:claim-double-shards'));

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('./js/event-dispatcher.js'));
  assert.ok(appSrc.includes("window.addEventListener('game:next-level'"));
  assert.ok(appSrc.includes("window.addEventListener('game:replay-level'"));
  assert.ok(appSrc.includes("window.addEventListener('game:open-armory'"));
});

test('Android native immersive fullscreen, multi-device responsive screens, and mobile WebGL speedup are wired cleanly', () => {
  const mainActSrc = fs.readFileSync(
    path.join(ROOT, 'android/app/src/main/java/com/clockworksanctum/game/MainActivity.java'),
    'utf8'
  );
  assert.ok(mainActSrc.includes('WindowCompat.setDecorFitsSystemWindows'));
  assert.ok(mainActSrc.includes('WindowInsetsControllerCompat'));
  assert.ok(mainActSrc.includes('LAYOUT_IN_DISPLAY_CUTOUT_MODE_SHORT_EDGES'));
  assert.ok(mainActSrc.includes('OVER_SCROLL_NEVER'));

  const stylesSrc = fs.readFileSync(path.join(ROOT, 'android/app/src/main/res/values/styles.xml'), 'utf8');
  assert.ok(stylesSrc.includes('android:windowFullscreen'));
  const stylesV28Src = fs.readFileSync(path.join(ROOT, 'android/app/src/main/res/values-v28/styles.xml'), 'utf8');
  assert.ok(stylesV28Src.includes('shortEdges'));

  const appSrc = fs.readFileSync(path.join(ROOT, 'src/App.tsx'), 'utf8');
  assert.ok(appSrc.includes('backbutton'));
  assert.ok(appSrc.includes('cs-native-app'));

  const cssSrc = fs.readFileSync(path.join(ROOT, 'src/style.css'), 'utf8');
  assert.ok(cssSrc.includes('100dvh'), 'Expected 100dvh mobile game viewport locking');
  assert.ok(cssSrc.includes('overscroll-behavior: none'));
  assert.ok(!cssSrc.includes('backdrop-filter:'), 'Expected backdrop-filter over WebGL canvas to be removed for Android FPS');

  const landscapeIdx = cssSrc.indexOf('@media (max-height: 540px)');
  assert.ok(landscapeIdx !== -1);
  const landscapeSection = cssSrc.slice(landscapeIdx);
  assert.ok(landscapeSection.includes('.cs-hero-deck'), 'Landscape mobile HUD must keep Hero/Astral Aid deck accessible');

  const mainJsSrc = fs.readFileSync(path.join(ROOT, 'public/js/main.js'), 'utf8');
  assert.ok(mainJsSrc.includes('computeEffectiveDpr'));
  assert.ok(mainJsSrc.includes('visualViewport'));
  assert.ok(mainJsSrc.includes('renderer.compile'));

  const vfxPostSrc = fs.readFileSync(path.join(ROOT, 'public/js/vfx-post.js'), 'utf8');
  assert.ok(vfxPostSrc.includes('detectGpuProfile'));
  assert.ok(vfxPostSrc.includes('PCFShadowMap'));
});


