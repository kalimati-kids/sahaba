/* قصص الصحابة — offline shell + on-demand audio caching */
var SHELL = 'sahaba-shell-v2';
var MEDIA = 'sahaba-media-v2';
var SHELL_FILES = [
    './',
    './index.html',
    './style.css',
    './app.js',
    './data.js',
    './manifest.webmanifest',
    './icons/icon-192.png',
    './icons/icon-512.png',
    './img/cover-abubakr.jpg',
    './img/cover-omar.jpg',
    './img/cover-bilal.jpg',
    './img/cover-khalid.jpg',
    './img/cover-saad.jpg'
];

self.addEventListener('install', function (event) {
    event.waitUntil(
        caches.open(SHELL).then(function (c) { return c.addAll(SHELL_FILES); }).then(function () {
            return self.skipWaiting();
        })
    );
});

self.addEventListener('activate', function (event) {
    event.waitUntil(
        caches.keys().then(function (keys) {
            return Promise.all(keys.map(function (k) {
                if (k !== SHELL && k !== MEDIA) return caches.delete(k);
            }));
        }).then(function () { return self.clients.claim(); })
    );
});

self.addEventListener('fetch', function (event) {
    var req = event.request;
    if (req.method !== 'GET') return;
    var url = new URL(req.url);
    if (url.origin !== location.origin) return;

    if (/\/audio\//.test(url.pathname)) {
        event.respondWith(
            caches.open(MEDIA).then(function (cache) {
                return cache.match(req).then(function (hit) {
                    if (hit) return hit;
                    return fetch(req).then(function (res) {
                        if (res && res.ok) cache.put(req, res.clone());
                        return res;
                    });
                });
            })
        );
        return;
    }

    event.respondWith(
        caches.match(req).then(function (hit) {
            return hit || fetch(req).then(function (res) {
                return res;
            }).catch(function () {
                return caches.match('./index.html');
            });
        })
    );
});
