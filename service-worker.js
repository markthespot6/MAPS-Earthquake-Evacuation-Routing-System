const CACHE_NAME = "quakeroute-shell-v3";
const APP_ROOT = new URL("./", self.registration.scope);
const APP_FILES = [
    "index.html",
    "style.css",
    "data.js",
    "maps-config.js",
    "script.js",
    "manifest.webmanifest",
    "offline-icon.svg"
];
const LEAFLET_URL = "https://unpkg.com/leaflet@1.9.4/dist/";
const LEAFLET_FILES = [
    `${LEAFLET_URL}leaflet.css`,
    `${LEAFLET_URL}leaflet.js`,
    `${LEAFLET_URL}images/marker-icon.png`,
    `${LEAFLET_URL}images/marker-icon-2x.png`,
    `${LEAFLET_URL}images/marker-shadow.png`
];

self.addEventListener("install", event => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE_NAME);
        await cache.addAll(
            APP_FILES.map(file => new URL(file, APP_ROOT))
        );

        await Promise.all(
            LEAFLET_FILES.map(async url => {
                const request = new Request(url, { mode: "no-cors" });

                try {
                    const response = await fetch(request);
                    await cache.put(request, response);
                } catch (error) {
                    console.warn("Leaflet could not be saved for offline use.", error);
                }
            })
        );

        await self.skipWaiting();
    })());
});

self.addEventListener("activate", event => {
    event.waitUntil((async () => {
        const cacheNames = await caches.keys();

        await Promise.all(
            cacheNames
                .filter(name =>
                    name.startsWith("quakeroute-shell-") &&
                    name !== CACHE_NAME
                )
                .map(name => caches.delete(name))
        );

        await self.clients.claim();
    })());
});

self.addEventListener("fetch", event => {
    const { request } = event;

    if (request.method !== "GET") {
        return;
    }

    const url = new URL(request.url);

    if (url.origin === self.location.origin) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);

            if (url.pathname.endsWith("/maps-config.js")) {
                try {
                    const response = await fetch(request);

                    if (response.ok) {
                        await cache.put(request, response.clone());
                    }

                    return response;
                } catch (error) {
                    const cached = await cache.match(request);

                    if (cached) {
                        return cached;
                    }

                    throw error;
                }
            }

            if (request.mode === "navigate") {
                try {
                    const response = await fetch(request);

                    if (response.ok) {
                        await cache.put(
                            new URL("index.html", APP_ROOT),
                            response.clone()
                        );
                    }

                    return response;
                } catch {
                    return (
                        await cache.match(request) ||
                        await cache.match(new URL("index.html", APP_ROOT))
                    );
                }
            }

            const cached = await cache.match(request);

            if (cached) {
                return cached;
            }

            const response = await fetch(request);

            if (response.ok) {
                await cache.put(request, response.clone());
            }

            return response;
        })());
        return;
    }

    if (
        url.origin === "https://unpkg.com" &&
        url.pathname.startsWith("/leaflet@1.9.4/dist/")
    ) {
        event.respondWith((async () => {
            const cache = await caches.open(CACHE_NAME);
            const cached = await cache.match(request);

            if (cached) {
                return cached;
            }

            const response = await fetch(request);
            await cache.put(request, response.clone());
            return response;
        })());
    }
});
