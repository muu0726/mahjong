const CACHE_NAME = 'mahjong-v1';
const urlsToCache = [
    '/',
    '/index.html',
    '/game.html',
    '/css/base.css',
    '/css/game.css',
    '/css/lobby.css',
    '/css/mobile.css',
    '/css/tables.css',
    '/css/tiles.css',
    '/css/variables.css',
    '/css/yaku.css',
    '/js/main.js',
    '/js/game/AiGameEngine.js',
    '/js/game/GameBoard.js'
];

self.addEventListener('install', event => {
    event.waitUntil(
        caches.open(CACHE_NAME)
            .then(cache => {
                return cache.addAll(urlsToCache);
            })
    );
});

self.addEventListener('fetch', event => {
    event.respondWith(
        caches.match(event.request)
            .then(response => {
                // キャッシュがあればそれを返し、無ければネットワークから取得
                return response || fetch(event.request);
            })
    );
});
