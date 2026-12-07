/**
 * Clockwork Sanctum: Explosive Particle & Combat VFX Manager (js/vfx-manager.js)
 * Pooled 3D sandstone shards, golden ember sparks, shockwave rings, and Solar Flare bursts.
 * Zero per-frame allocations inside update(dt, elapsed). Safe in headless Node tests.
 * Exposes: window.GAME.VfxManager
 */
(function () {
  'use strict';

  var root = typeof window !== 'undefined' ? window : globalThis;
  root.GAME = root.GAME || {};

  var MAX_CHUNKS = 56;
  var MAX_SPARKS = 180;
  var MAX_RINGS = 10;

  var _scene = null;
  var _group = null;
  var _initialized = false;

  // Pooled Three.js objects
  var _chunkPool = [];
  var _ringPool = [];
  var _sparkSlots = [];
  var _sparkGeo = null;
  var _sparkPosAttr = null;
  var _sparkColorAttr = null;
  var _sparkMat = null;
  var _sparkPoints = null;
  var _sparkTexture = null;

  // Deterministic/headlessly inspectable stats
  var _stats = {
    explosionsTriggered: 0,
    solarFlaresTriggered: 0,
    combatSparksTriggered: 0,
    lastTriggerKind: null,
    lastPos: null,
    activeChunks: 0,
    activeSparks: 0,
    activeRings: 0
  };

  function hasThree() {
    return typeof THREE !== 'undefined' && typeof document !== 'undefined';
  }

  function createSparkTexture() {
    if (!hasThree()) return null;
    try {
      var canvas = document.createElement('canvas');
      canvas.width = 64;
      canvas.height = 64;
      var ctx = canvas.getContext('2d');
      if (!ctx) return null;
      var grad = ctx.createRadialGradient(32, 32, 2, 32, 32, 30);
      grad.addColorStop(0.0, 'rgba(255, 255, 240, 1.0)');
      grad.addColorStop(0.35, 'rgba(255, 214, 96, 0.92)');
      grad.addColorStop(0.7, 'rgba(255, 128, 28, 0.42)');
      grad.addColorStop(1.0, 'rgba(255, 90, 0, 0.0)');
      ctx.fillStyle = grad;
      ctx.fillRect(0, 0, 64, 64);
      var tex = new THREE.CanvasTexture(canvas);
      tex.needsUpdate = true;
      return tex;
    } catch (e) {
      return null;
    }
  }

  function hexToRgb01(hex) {
    var num = typeof hex === 'number' ? hex : parseInt(String(hex || '#FFC846').replace('#', ''), 16);
    if (!isFinite(num)) num = 0xFFC846;
    return {
      r: ((num >> 16) & 255) / 255,
      g: ((num >> 8) & 255) / 255,
      b: (num & 255) / 255
    };
  }

  function init(scene) {
    _scene = scene || null;
    if (!scene || !hasThree()) {
      _initialized = true;
      return;
    }

    if (_group && _group.parent === scene && _initialized) {
      return;
    }

    clear();
    _group = new THREE.Group();
    _group.name = 'SanctumVfxManagerGroup';

    // 1. Pooled Multi-Faceted Stone & Sun-Gold Shatter Chunks
    var chunkGeo = new THREE.OctahedronGeometry(0.11, 0);
    var chunkPalette = [0x9FA5AD, 0xC8A874, 0xFFD24C, 0xFF8C32];
    var chunkMats = chunkPalette.map(function (col) {
      return new THREE.MeshStandardMaterial({
        color: col,
        roughness: 0.48,
        metalness: 0.25,
        emissive: col === 0xFFD24C || col === 0xFF8C32 ? col : 0x221810,
        emissiveIntensity: col === 0xFFD24C || col === 0xFF8C32 ? 0.55 : 0.12
      });
    });

    _chunkPool = [];
    for (var i = 0; i < MAX_CHUNKS; i++) {
      var mesh = new THREE.Mesh(chunkGeo, chunkMats[i % chunkMats.length]);
      mesh.visible = false;
      mesh.castShadow = false;
      mesh.receiveShadow = false;
      _group.add(mesh);
      _chunkPool.push({
        mesh: mesh,
        active: false,
        life: 0,
        maxLife: 1,
        vx: 0,
        vy: 0,
        vz: 0,
        rx: 0,
        ry: 0,
        rz: 0,
        baseScale: 1
      });
    }

    // 2. Pooled Expanding Solar Shockwave Rings
    var ringGeo = new THREE.RingGeometry(0.22, 0.42, 28);
    ringGeo.rotateX(-Math.PI * 0.5);
    _ringPool = [];
    for (var r = 0; r < MAX_RINGS; r++) {
      var ringMat = new THREE.MeshBasicMaterial({
        color: 0xFFD452,
        transparent: true,
        opacity: 0.0,
        blending: THREE.AdditiveBlending,
        depthWrite: false,
        side: THREE.DoubleSide
      });
      var ringMesh = new THREE.Mesh(ringGeo, ringMat);
      ringMesh.visible = false;
      _group.add(ringMesh);
      _ringPool.push({
        mesh: ringMesh,
        mat: ringMat,
        active: false,
        life: 0,
        maxLife: 0.5,
        maxScale: 4.5
      });
    }

    // 3. Pooled Additive Spark Buffer
    _sparkTexture = createSparkTexture();
    _sparkGeo = new THREE.BufferGeometry();
    var posArr = new Float32Array(MAX_SPARKS * 3);
    var colArr = new Float32Array(MAX_SPARKS * 3);
    for (var p = 0; p < MAX_SPARKS; p++) {
      posArr[p * 3 + 1] = -999;
      colArr[p * 3] = 1;
      colArr[p * 3 + 1] = 0.85;
      colArr[p * 3 + 2] = 0.35;
    }
    _sparkPosAttr = new THREE.BufferAttribute(posArr, 3);
    _sparkPosAttr.setUsage(THREE.DynamicDrawUsage);
    _sparkColorAttr = new THREE.BufferAttribute(colArr, 3);
    _sparkColorAttr.setUsage(THREE.DynamicDrawUsage);
    _sparkGeo.setAttribute('position', _sparkPosAttr);
    _sparkGeo.setAttribute('color', _sparkColorAttr);

    _sparkMat = new THREE.PointsMaterial({
      size: 0.46,
      map: _sparkTexture,
      vertexColors: true,
      transparent: true,
      opacity: 0.95,
      blending: THREE.AdditiveBlending,
      depthWrite: false,
      sizeAttenuation: true
    });
    _sparkPoints = new THREE.Points(_sparkGeo, _sparkMat);
    _sparkPoints.frustumCulled = false;
    _group.add(_sparkPoints);

    _sparkSlots = [];
    for (var s = 0; s < MAX_SPARKS; s++) {
      _sparkSlots.push({
        active: false,
        life: 0,
        maxLife: 0.6,
        x: 0,
        y: -999,
        z: 0,
        vx: 0,
        vy: 0,
        vz: 0,
        gravity: -6.0,
        r: 1,
        g: 0.85,
        b: 0.35
      });
    }

    scene.add(_group);
    _initialized = true;
  }

  function clear() {
    var i;
    for (i = 0; i < _chunkPool.length; i++) {
      _chunkPool[i].active = false;
      if (_chunkPool[i].mesh) _chunkPool[i].mesh.visible = false;
    }
    for (i = 0; i < _ringPool.length; i++) {
      _ringPool[i].active = false;
      if (_ringPool[i].mesh) _ringPool[i].mesh.visible = false;
    }
    for (i = 0; i < _sparkSlots.length; i++) {
      _sparkSlots[i].active = false;
      _sparkSlots[i].y = -999;
      if (_sparkPosAttr) _sparkPosAttr.setXYZ(i, 0, -999, 0);
    }
    if (_sparkPosAttr) _sparkPosAttr.needsUpdate = true;
    _stats.activeChunks = 0;
    _stats.activeSparks = 0;
    _stats.activeRings = 0;
  }

  function allocChunk(x, y, z, vx, vy, vz, maxLife, scale) {
    for (var i = 0; i < _chunkPool.length; i++) {
      var c = _chunkPool[i];
      if (!c.active) {
        c.active = true;
        c.life = 0;
        c.maxLife = maxLife;
        c.vx = vx;
        c.vy = vy;
        c.vz = vz;
        c.rx = (Math.random() - 0.5) * 14;
        c.ry = (Math.random() - 0.5) * 14;
        c.rz = (Math.random() - 0.5) * 14;
        c.baseScale = scale;
        c.mesh.position.set(x, y, z);
        c.mesh.rotation.set(Math.random() * 6, Math.random() * 6, Math.random() * 6);
        c.mesh.scale.setScalar(scale);
        c.mesh.visible = true;
        return;
      }
    }
  }

  function allocRing(x, y, z, colorHex, maxScale, maxLife) {
    for (var i = 0; i < _ringPool.length; i++) {
      var r = _ringPool[i];
      if (!r.active) {
        r.active = true;
        r.life = 0;
        r.maxLife = maxLife;
        r.maxScale = maxScale;
        r.mat.color.setHex(colorHex || 0xFFD452);
        r.mat.opacity = 0.92;
        r.mesh.position.set(x, y, z);
        r.mesh.scale.setScalar(0.35);
        r.mesh.visible = true;
        return;
      }
    }
  }

  function allocSpark(x, y, z, vx, vy, vz, maxLife, colorRgb, gravity) {
    for (var i = 0; i < _sparkSlots.length; i++) {
      var s = _sparkSlots[i];
      if (!s.active) {
        s.active = true;
        s.life = 0;
        s.maxLife = maxLife;
        s.x = x;
        s.y = y;
        s.z = z;
        s.vx = vx;
        s.vy = vy;
        s.vz = vz;
        s.gravity = gravity !== undefined ? gravity : -6.2;
        s.r = colorRgb.r;
        s.g = colorRgb.g;
        s.b = colorRgb.b;
        return;
      }
    }
  }

  function spawnShatterExplosion(worldPos, opts) {
    var pos = worldPos || { x: 0, y: 0.65, z: 0 };
    var wx = Number(pos.x) || 0;
    var wy = pos.y !== undefined ? Number(pos.y) : 0.65;
    var wz = Number(pos.z) || 0;
    var options = opts || {};
    var isBoss = !!options.isBoss;
    var chunkCount = isBoss ? 24 : 14;
    var sparkCount = isBoss ? 44 : 26;

    _stats.explosionsTriggered += 1;
    _stats.lastTriggerKind = isBoss ? 'boss_shatter' : 'gargoyle_shatter';
    _stats.lastPos = { x: wx, y: wy, z: wz };

    if (!_scene || !hasThree()) return true;

    allocRing(wx, 0.14, wz, isBoss ? 0xFF7B29 : 0xFFE066, isBoss ? 5.8 : 3.9, isBoss ? 0.62 : 0.45);
    if (isBoss) {
      allocRing(wx, 0.22, wz, 0xFFF3B0, 4.2, 0.36);
    }

    for (var i = 0; i < chunkCount; i++) {
      var ang = (i / chunkCount) * Math.PI * 2 + (Math.random() - 0.5) * 0.45;
      var spd = (isBoss ? 4.4 : 3.0) + Math.random() * 2.8;
      var up = (isBoss ? 5.4 : 4.1) + Math.random() * 3.0;
      var scale = (isBoss ? 1.25 : 0.85) + Math.random() * 0.65;
      allocChunk(
        wx + (Math.random() - 0.5) * 0.25,
        wy + Math.random() * 0.35,
        wz + (Math.random() - 0.5) * 0.25,
        Math.cos(ang) * spd,
        up,
        Math.sin(ang) * spd,
        0.55 + Math.random() * 0.45,
        scale
      );
    }

    var goldRgb = hexToRgb01(options.sparkHex || 0xFFD85C);
    var emberRgb = hexToRgb01(0xFF7A28);
    for (var s = 0; s < sparkCount; s++) {
      var sAng = Math.random() * Math.PI * 2;
      var sSpd = 1.8 + Math.random() * (isBoss ? 5.5 : 4.2);
      var sUp = 2.6 + Math.random() * 4.4;
      allocSpark(
        wx + (Math.random() - 0.5) * 0.2,
        wy + 0.1 + Math.random() * 0.4,
        wz + (Math.random() - 0.5) * 0.2,
        Math.cos(sAng) * sSpd,
        sUp,
        Math.sin(sAng) * sSpd,
        0.42 + Math.random() * 0.44,
        s % 3 === 0 ? emberRgb : goldRgb,
        -6.8
      );
    }
    return true;
  }

  function spawnSolarFlareBurst(worldPos, opts) {
    var pos = worldPos || { x: 0, y: 0.75, z: 0 };
    var wx = Number(pos.x) || 0;
    var wy = pos.y !== undefined ? Number(pos.y) : 0.75;
    var wz = Number(pos.z) || 0;
    var options = opts || {};

    _stats.solarFlaresTriggered += 1;
    _stats.lastTriggerKind = 'solar_flare';
    _stats.lastPos = { x: wx, y: wy, z: wz };

    if (!_scene || !hasThree()) return true;

    allocRing(wx, 0.18, wz, 0xFFE86E, 7.2, 0.65);
    allocRing(wx, 0.28, wz, 0xFF7A24, 5.4, 0.48);

    var sunRgb = hexToRgb01(options.colorHex || 0xFFF296);
    var flareRgb = hexToRgb01(0xFF6A1A);
    for (var s = 0; s < 54; s++) {
      var ang = (s / 54) * Math.PI * 2 + (Math.random() - 0.5) * 0.25;
      var spd = 2.6 + Math.random() * 6.2;
      var up = 3.2 + Math.random() * 4.8;
      allocSpark(
        wx,
        wy + 0.2,
        wz,
        Math.cos(ang) * spd,
        up,
        Math.sin(ang) * spd,
        0.55 + Math.random() * 0.45,
        s % 2 === 0 ? sunRgb : flareRgb,
        -4.5
      );
    }
    return true;
  }

  function spawnCombatSpark(worldPos, colorHex) {
    var pos = worldPos || { x: 0, y: 0.6, z: 0 };
    var wx = Number(pos.x) || 0;
    var wy = pos.y !== undefined ? Number(pos.y) : 0.6;
    var wz = Number(pos.z) || 0;

    _stats.combatSparksTriggered += 1;
    _stats.lastTriggerKind = 'combat_spark';
    _stats.lastPos = { x: wx, y: wy, z: wz };

    if (!_scene || !hasThree()) return true;

    allocRing(wx, 0.14, wz, colorHex || 0x7EF9FF, 2.6, 0.34);
    var rgb = hexToRgb01(colorHex || 0x99F6FF);
    for (var i = 0; i < 16; i++) {
      var ang = Math.random() * Math.PI * 2;
      var spd = 1.6 + Math.random() * 3.0;
      allocSpark(
        wx,
        wy + 0.15,
        wz,
        Math.cos(ang) * spd,
        2.0 + Math.random() * 2.5,
        Math.sin(ang) * spd,
        0.32 + Math.random() * 0.25,
        rgb,
        -7.0
      );
    }
    return true;
  }

  function update(dt) {
    var stepDt = Math.min(Math.max(Number(dt) || 0.016, 0.001), 0.05);
    if (!_scene || !hasThree()) return;

    var activeChunks = 0;
    var activeRings = 0;
    var activeSparks = 0;

    // 1. Update pooled chunks
    for (var i = 0; i < _chunkPool.length; i++) {
      var c = _chunkPool[i];
      if (!c.active) continue;
      c.life += stepDt;
      if (c.life >= c.maxLife) {
        c.active = false;
        c.mesh.visible = false;
        continue;
      }
      activeChunks++;
      var t = c.life / c.maxLife;
      c.vy -= 14.5 * stepDt;
      c.mesh.position.x += c.vx * stepDt;
      c.mesh.position.y += c.vy * stepDt;
      c.mesh.position.z += c.vz * stepDt;
      if (c.mesh.position.y < 0.08) {
        c.mesh.position.y = 0.08;
        c.vy = Math.abs(c.vy) * 0.42;
        c.vx *= 0.72;
        c.vz *= 0.72;
      }
      c.mesh.rotation.x += c.rx * stepDt;
      c.mesh.rotation.y += c.ry * stepDt;
      c.mesh.rotation.z += c.rz * stepDt;
      var sc = c.baseScale * Math.max(0.05, 1.0 - Math.pow(t, 1.6));
      c.mesh.scale.setScalar(sc);
    }

    // 2. Update expanding shockwave rings
    for (var r = 0; r < _ringPool.length; r++) {
      var ring = _ringPool[r];
      if (!ring.active) continue;
      ring.life += stepDt;
      if (ring.life >= ring.maxLife) {
        ring.active = false;
        ring.mesh.visible = false;
        continue;
      }
      activeRings++;
      var rt = ring.life / ring.maxLife;
      var easeOut = 1.0 - Math.pow(1.0 - rt, 2.4);
      ring.mesh.scale.setScalar(0.35 + (ring.maxScale - 0.35) * easeOut);
      ring.mat.opacity = 0.88 * (1.0 - rt);
    }

    // 3. Update additive ember sparks
    if (_sparkPosAttr && _sparkColorAttr) {
      var dirty = false;
      for (var s = 0; s < _sparkSlots.length; s++) {
        var sp = _sparkSlots[s];
        if (!sp.active) continue;
        sp.life += stepDt;
        if (sp.life >= sp.maxLife) {
          sp.active = false;
          _sparkPosAttr.setXYZ(s, 0, -999, 0);
          dirty = true;
          continue;
        }
        activeSparks++;
        var st = sp.life / sp.maxLife;
        var fade = 1.0 - st;
        sp.vy += sp.gravity * stepDt;
        sp.x += sp.vx * stepDt;
        sp.y += sp.vy * stepDt;
        sp.z += sp.vz * stepDt;
        if (sp.y < 0.06) {
          sp.y = 0.06;
          sp.vy = Math.abs(sp.vy) * 0.35;
        }
        _sparkPosAttr.setXYZ(s, sp.x, sp.y, sp.z);
        _sparkColorAttr.setXYZ(s, sp.r * fade, sp.g * fade, sp.b * fade);
        dirty = true;
      }
      if (dirty) {
        _sparkPosAttr.needsUpdate = true;
        _sparkColorAttr.needsUpdate = true;
      }
    }

    _stats.activeChunks = activeChunks;
    _stats.activeRings = activeRings;
    _stats.activeSparks = activeSparks;
  }

  function getStats() {
    return Object.assign({}, _stats);
  }

  root.GAME.VfxManager = {
    init: init,
    clear: clear,
    spawnShatterExplosion: spawnShatterExplosion,
    spawnSolarFlareBurst: spawnSolarFlareBurst,
    spawnCombatSpark: spawnCombatSpark,
    update: update,
    getStats: getStats
  };
})();
