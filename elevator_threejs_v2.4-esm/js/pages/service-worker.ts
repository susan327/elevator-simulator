/// <reference lib="webworker" />
const worker = self as unknown as ServiceWorkerGlobalScope;
const CACHE_NAME = "elevator-simulator-v54";
const CORE_ASSETS = [
  "./",
  "./index.html",
  "./app/",
  "./app/index.html",
  "./floor-directory.html",
  "./floor-directory.css",
  "./floor-directory-controls.css",
  "./app/pages/floor-directory.js",
  "./app/config/BuildingTemplateCatalog.js",
  "./app/config/FloorLayoutCatalog.js",
  "./app/pwa/PwaManager.js",
  "./manifest.webmanifest",
  "./pwa-icon.svg",
  "./motor-sound-generator.html",
  "./motor-sound-generator.js",
  "./motor-sound-preset.json",
];
worker.addEventListener("install", (event) =>
  event.waitUntil(
    caches
      .open(CACHE_NAME)
      .then((cache) => cache.addAll(CORE_ASSETS))
      .then(() => worker.skipWaiting()),
  ),
);
worker.addEventListener("activate", (event) =>
  event.waitUntil(
    caches
      .keys()
      .then((keys) =>
        Promise.all(
          keys
            .filter(
              (key) =>
                key.startsWith("elevator-simulator-") && key !== CACHE_NAME,
            )
            .map((key) => caches.delete(key)),
        ),
      )
      .then(() => worker.clients.claim()),
  ),
);
worker.addEventListener("fetch", (event) => {
  if (event.request.method !== "GET") return;
  const saveResponse = (response: Response) => {
    const copy = response.clone();
    event.waitUntil(
      caches
        .open(CACHE_NAME)
        .then((cache) => cache.put(event.request, copy))
        .catch((error) => console.warn("キャッシュ保存に失敗しました", error)),
    );
    return response;
  };
  const url = new URL(event.request.url),
    freshAsset =
      url.origin === worker.location.origin &&
      ["document", "script", "style", "manifest"].includes(
        event.request.destination,
      );
  if (freshAsset) {
    event.respondWith(
      fetch(event.request)
        .then((response) => {
          if (response && response.status === 200) saveResponse(response);
          return response;
        })
        .catch(() =>
          caches
            .match(event.request)
            .then(
              (cached) =>
                cached ||
                (event.request.mode === "navigate"
                  ? caches
                      .match("./index.html")
                      .then((r) => r ?? Response.error())
                  : Response.error()),
            ),
        ),
    );
    return;
  }
  event.respondWith(
    caches.match(event.request).then(
      (cached) =>
        cached ||
        fetch(event.request)
          .then((response) => {
            if (
              !response ||
              (response.status !== 200 && response.type !== "opaque")
            )
              return response;
            return saveResponse(response);
          })
          .catch(() =>
            event.request.mode === "navigate"
              ? caches.match("./index.html").then((r) => r ?? Response.error())
              : Response.error(),
          ),
    ),
  );
});
