/**
 * Copyright 2018 Google Inc. All Rights Reserved.
 * Licensed under the Apache License, Version 2.0 (the "License");
 * you may not use this file except in compliance with the License.
 * You may obtain a copy of the License at
 *     http://www.apache.org/licenses/LICENSE-2.0
 * Unless required by applicable law or agreed to in writing, software
 * distributed under the License is distributed on an "AS IS" BASIS,
 * WITHOUT WARRANTIES OR CONDITIONS OF ANY KIND, either express or implied.
 * See the License for the specific language governing permissions and
 * limitations under the License.
 */

// If the loader is already loaded, just stop.
if (!self.define) {
  let registry = {};

  // Used for `eval` and `importScripts` where we can't get script URL by other means.
  // In both cases, it's safe to use a global var because those functions are synchronous.
  let nextDefineUri;

  const singleRequire = (uri, parentUri) => {
    uri = new URL(uri + ".js", parentUri).href;
    return registry[uri] || (
      
        new Promise(resolve => {
          if ("document" in self) {
            const script = document.createElement("script");
            script.src = uri;
            script.onload = resolve;
            document.head.appendChild(script);
          } else {
            nextDefineUri = uri;
            importScripts(uri);
            resolve();
          }
        })
      
      .then(() => {
        let promise = registry[uri];
        if (!promise) {
          throw new Error(`Module ${uri} didn’t register its module`);
        }
        return promise;
      })
    );
  };

  self.define = (depsNames, factory) => {
    const uri = nextDefineUri || ("document" in self ? document.currentScript.src : "") || location.href;
    if (registry[uri]) {
      // Module is already loading or loaded.
      return;
    }
    let exports = {};
    const require = depUri => singleRequire(depUri, uri);
    const specialDeps = {
      module: { uri },
      exports,
      require
    };
    registry[uri] = Promise.all(depsNames.map(
      depName => specialDeps[depName] || require(depName)
    )).then(deps => {
      factory(...deps);
      return exports;
    });
  };
}
define(['./workbox-f0c192c2'], (function (workbox) { 'use strict';

  self.addEventListener('message', event => {
    if (event.data && event.data.type === 'SKIP_WAITING') {
      self.skipWaiting();
    }
  });

  /**
   * The precacheAndRoute() method efficiently caches and responds to
   * requests for URLs in the manifest.
   * See https://goo.gl/S9QRab
   */
  workbox.precacheAndRoute([{
    "url": "registerSW.js",
    "revision": "402b66900e731ca748771b6fc5e7a068"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "e5aaffc4879a370981f2d785a2e5b9c8"
  }, {
    "url": "pwa-512x512.png",
    "revision": "46496117d1c03160c2098efcf73ad4a6"
  }, {
    "url": "pwa-192x192.png",
    "revision": "006701d6a037617601d59705ca5ef10a"
  }, {
    "url": "privacy-policy.html",
    "revision": "a441027b19aed14010739cb6b251db41"
  }, {
    "url": "manifest.webmanifest",
    "revision": "62f4dfeb754fa0c2833cd6f3c3163feb"
  }, {
    "url": "index.html",
    "revision": "1705f9af57fa75b1c2f864736c6cb842"
  }, {
    "url": "icon.svg",
    "revision": "0d0f65753077b100e1e30c30996e862c"
  }, {
    "url": "favicon.ico",
    "revision": "7e0a83d295dff7f2b30825bd5a875338"
  }, {
    "url": "apple-touch-icon.png",
    "revision": "14f7e12732af2f0ac3d521d7eb07ad0e"
  }, {
    "url": "lib/three.min.js",
    "revision": "5332c3eb95eb954892dc857ca4779ba2"
  }, {
    "url": "js/world.js",
    "revision": "11f06d64adafd946fece294c4d202374"
  }, {
    "url": "js/vfx-post.js",
    "revision": "7a56585084dbf3d22e02ea1c4b212bbd"
  }, {
    "url": "js/vfx-manager.js",
    "revision": "c952aa7a1c2cae16a8462069fa04101b"
  }, {
    "url": "js/units.js",
    "revision": "495f93501d0d05126dfa4e6905502779"
  }, {
    "url": "js/tutorial-manager.js",
    "revision": "0cbbf60f5d80f8e63a40d665c24c1f36"
  }, {
    "url": "js/textures.js",
    "revision": "c77a78cc1e139475c9e63a5b8a05ddeb"
  }, {
    "url": "js/simulation.js",
    "revision": "b68b334b079296783da164740f2f606a"
  }, {
    "url": "js/rogue-ai.js",
    "revision": "13bdc43c2939b7a0f3d04e9dd53f600b"
  }, {
    "url": "js/progression.js",
    "revision": "bef1fb4f243ca443d8b998feae38716b"
  }, {
    "url": "js/main.js",
    "revision": "9381b6e1226c4c1fa2c2a1675d2169c7"
  }, {
    "url": "js/levels.js",
    "revision": "d7e2aae7ffb1d5a9069774656a857fda"
  }, {
    "url": "js/hud.js",
    "revision": "38f99d7bd11791f84429dc437a3401df"
  }, {
    "url": "js/event-dispatcher.js",
    "revision": "261f0cc5ba71def6cb0f5fa6dc896fe5"
  }, {
    "url": "js/daily-mission-manager.js",
    "revision": "4b38dc0fdca5ddaaf9312bb54c037d67"
  }, {
    "url": "js/contraptions.js",
    "revision": "7a515e0327b65c2adcc4606b304c71bd"
  }, {
    "url": "js/config.js",
    "revision": "99f5418065159aaf010a2d3de6a3611c"
  }, {
    "url": "js/boss-manager.js",
    "revision": "8e41b00ff09d504382789d86308de860"
  }, {
    "url": "js/audio.js",
    "revision": "1d95c1386d2069ad14c82691a9879edb"
  }, {
    "url": "assets/web-B0n9ooY6.js",
    "revision": null
  }, {
    "url": "assets/web-3fgSiIrp.js",
    "revision": null
  }, {
    "url": "assets/index-SmHvZqbE.js",
    "revision": null
  }, {
    "url": "assets/index-DanVQoha.css",
    "revision": null
  }, {
    "url": "assets/welcome/mascot_warrior.png",
    "revision": null
  }, {
    "url": "assets/welcome/mascot_rogue.png",
    "revision": null
  }, {
    "url": "assets/welcome/mascot_mage.png",
    "revision": null
  }, {
    "url": "assets/welcome/logo_crest.png",
    "revision": null
  }, {
    "url": "assets/welcome/cube_stars.png",
    "revision": null
  }, {
    "url": "assets/welcome/cube_music.png",
    "revision": null
  }, {
    "url": "assets/welcome/cube_guide.png",
    "revision": null
  }, {
    "url": "assets/welcome/cube_gear.png",
    "revision": null
  }, {
    "url": "assets/welcome/btn_play.png",
    "revision": null
  }, {
    "url": "assets/welcome/btn_islands.png",
    "revision": null
  }, {
    "url": "apple-touch-icon.png",
    "revision": "14f7e12732af2f0ac3d521d7eb07ad0e"
  }, {
    "url": "icon.svg",
    "revision": "0d0f65753077b100e1e30c30996e862c"
  }, {
    "url": "pwa-192x192.png",
    "revision": "006701d6a037617601d59705ca5ef10a"
  }, {
    "url": "pwa-512x512.png",
    "revision": "46496117d1c03160c2098efcf73ad4a6"
  }, {
    "url": "pwa-maskable-512x512.png",
    "revision": "e5aaffc4879a370981f2d785a2e5b9c8"
  }, {
    "url": "manifest.webmanifest",
    "revision": "62f4dfeb754fa0c2833cd6f3c3163feb"
  }], {});
  workbox.cleanupOutdatedCaches();
  workbox.registerRoute(new workbox.NavigationRoute(workbox.createHandlerBoundToURL("index.html")));

}));
