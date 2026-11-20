// Service worker de Louan Record Player
// -----------------------------------------------------------------------------
// Sirve para dos cosas: que la web se pueda INSTALAR y que abra SIN CONEXIÓN.
//
// IMPORTANTE: este archivo solo maneja la caché de archivos de la página (HTML, CSS,
// JS, imágenes). NUNCA toca localStorage ni IndexedDB: la colección, los audios y las
// configuraciones guardadas siguen intactas al instalar, actualizar o desinstalar.
// -----------------------------------------------------------------------------

// Sube este número cuando agregues archivos nuevos a la lista de abajo.
const VERSION = "v1";
const CACHE = "louan-" + VERSION;

// Archivos de la página (se guardan al instalar para que funcione sin internet)
const CORE = [
    "./",
    "index.html",
    "mStyle.css",
    "displey.js",
    "settings.js",
    "recordplayer.js",
    "pwa.js",
    "manifest.json",
    "icon.png",
    "icon-192.png",
    "icon-512.png",
    "icon-maskable-512.png",
    "apple-touch-icon.png"
];

const IMAGES = [
    "images/text_1.png",
    "images/txt_10.png",
    "images/txt_11.png",
    "images/txt_12.png",
    "images/txt_13.png",
    "images/txt_14.png",
    "images/txt_15.png",
    "images/txt_16.png",
    "images/txt_17.png",
    "images/txt_18.png",
    "images/txt_19.png",
    "images/txt_2.5.png",
    "images/txt_2.gif",
    "images/txt_2.png",
    "images/txt_20.png",
    "images/txt_21.png",
    "images/txt_22.png",
    "images/txt_23.png",
    "images/txt_24.png",
    "images/txt_25.png",
    "images/txt_26.png",
    "images/txt_27.png",
    "images/txt_28.png",
    "images/txt_29.png",
    "images/txt_3.png",
    "images/txt_30.png",
    "images/txt_31.png",
    "images/txt_32.png",
    "images/txt_33.png",
    "images/txt_34.png",
    "images/txt_35.png",
    "images/txt_36.png",
    "images/txt_37.png",
    "images/txt_38.png",
    "images/txt_4.png",
    "images/txt_5.png",
    "images/txt_6.png",
    "images/txt_7.png",
    "images/txt_8.png",
    "images/txt_9.png"
];

// Recursos externos que usa la página (letra y alertas)
const EXTERNAL = [
    "https://cdn.jsdelivr.net/npm/sweetalert2@11",
    "https://fonts.googleapis.com/css2?family=Caveat+Brush&display=swap"
];

self.addEventListener("install", (event) => {
    event.waitUntil((async () => {
        const cache = await caches.open(CACHE);

        // Si un archivo falla (por ejemplo, un recurso externo sin internet) no se cancela la instalación
        await Promise.allSettled([
            ...CORE.map((url) => cache.add(new Request(url, { cache: "reload" }))),
            ...IMAGES.map((url) => cache.add(new Request(url, { cache: "reload" }))),
            ...EXTERNAL.map(async (url) => {
                const response = await fetch(new Request(url, { mode: "no-cors" }));
                await cache.put(url, response);
            })
        ]);

        await self.skipWaiting();
    })());
});

self.addEventListener("activate", (event) => {
    event.waitUntil((async () => {
        // Solo se borran cachés viejas de ESTA app (nunca datos del usuario)
        const names = await caches.keys();
        await Promise.all(
            names.filter((name) => name.startsWith("louan-") && name !== CACHE)
                 .map((name) => caches.delete(name))
        );
        await self.clients.claim();
    })());
});

self.addEventListener("fetch", (event) => {
    const request = event.request;

    if (request.method !== "GET") return;
    if (request.headers.has("range")) return;

    const url = new URL(request.url);
    if (url.protocol !== "http:" && url.protocol !== "https:") return;

    const sameOrigin = url.origin === self.location.origin;
    const isCode = request.mode === "navigate" || url.pathname.endsWith("/") || /\.(html|js|css|json)$/i.test(url.pathname);

    if (sameOrigin && isCode) {
        event.respondWith(networkFirst(request));
    } else {
        event.respondWith(staleWhileRevalidate(event, request));
    }
});

// Código de la página: siempre la versión más nueva si hay internet; si no, la guardada
async function networkFirst(request) {
    const cache = await caches.open(CACHE);

    try {
        const response = await fetch(request.url, { cache: "no-cache" });
        if (response && response.ok) cache.put(request, response.clone());
        return response;
    } catch (error) {
        const cached = await cache.match(request, { ignoreSearch: true });
        if (cached) return cached;

        if (request.mode === "navigate") {
            const page = (await cache.match("index.html")) || (await cache.match("./"));
            if (page) return page;
        }
        throw error;
    }
}

// Imágenes, letra y librerías: se sirve lo guardado al instante y se actualiza en segundo plano
async function staleWhileRevalidate(event, request) {
    const cache = await caches.open(CACHE);
    const cached = await cache.match(request);

    const update = fetch(request)
        .then((response) => {
            if (response && (response.ok || response.type === "opaque")) {
                cache.put(request, response.clone());
            }
            return response;
        })
        .catch(() => null);

    if (cached) {
        event.waitUntil(update);
        return cached;
    }

    return (await update) || Response.error();
}
