/* 맞팔체크 PWA — 초경량 오프라인 앱 셸 Service Worker
 * - 앱 기능은 원래 네트워크 요청이 0건입니다. 이 SW는 앱 셸(HTML/매니페스트/아이콘/방침)만 캐시합니다.
 * - 같은 출처(same-origin) GET만 다룹니다. 쿠팡 파트너스·인스타그램 등 외부 요청은 건드리지 않습니다.
 * - 업데이트: 아래 VERSION을 올려 sw.js를 배포하면 새 캐시가 만들어지고 이전 캐시는 activate 때 삭제됩니다.
 *   (index.html·manifest·아이콘 등 앱 셸이 바뀔 때마다 VERSION을 반드시 올려 주세요.)
 */
'use strict';

var VERSION = '1.4.0';
var CACHE_PREFIX = 'followcheck-shell-';
var CACHE_NAME = CACHE_PREFIX + 'v' + VERSION;

/* 배포 사이트 루트 기준 상대 경로 — 하위 경로(GitHub Pages /repo/)에서도 동작합니다. */
var APP_SHELL = [
  './',
  './index.html',
  './manifest.webmanifest',
  './icons/favicon-32.png',
  './icons/icon-192.png',
  './icons/icon-512.png',
  './privacy-policy-ko.html',
  './privacy-policy-en.html'
];

self.addEventListener('install', function (event) {
  event.waitUntil(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.addAll(APP_SHELL.map(function (path) {
        return new Request(path, { cache: 'reload' });
      }));
    }).then(function () {
      return self.skipWaiting();
    })
  );
});

self.addEventListener('activate', function (event) {
  event.waitUntil(
    caches.keys().then(function (keys) {
      return Promise.all(keys.map(function (key) {
        if (key.indexOf(CACHE_PREFIX) === 0 && key !== CACHE_NAME) {
          return caches.delete(key);
        }
        return null;
      }));
    }).then(function () {
      return self.clients.claim();
    })
  );
});

self.addEventListener('fetch', function (event) {
  var req = event.request;
  if (req.method !== 'GET') return;

  var url;
  try { url = new URL(req.url); } catch (e) { return; }
  if (url.origin !== self.location.origin) return; /* 외부 링크(제휴·인스타그램)는 가로채지 않음 */
  if (url.pathname.indexOf('/.well-known/') !== -1) return; /* Digital Asset Links는 네트워크로 */

  /* 페이지 이동(navigation): 캐시 우선, 없으면 앱 셸(index.html)로 폴백. 네트워크 요청 없음. */
  if (req.mode === 'navigate') {
    event.respondWith(
      caches.open(CACHE_NAME).then(function (cache) {
        return cache.match(req, { ignoreSearch: true }).then(function (hit) {
          if (hit) return hit;
          return cache.match('./index.html').then(function (shell) {
            return shell || fetch(req);
          });
        });
      })
    );
    return;
  }

  /* 앱 셸 정적 자원: 캐시에 있으면 네트워크 없이 캐시에서 응답. 없으면 평소처럼 네트워크. */
  event.respondWith(
    caches.open(CACHE_NAME).then(function (cache) {
      return cache.match(req, { ignoreSearch: true }).then(function (hit) {
        return hit || fetch(req);
      });
    })
  );
});
