// 서비스 워커 — 앱 파일을 휴대폰에 저장해 두고, 신호가 없을 때 대신 내준다.
// make_data.py가 앱 파일이 바뀔 때마다 VERSION을 바꾼다 → 설치된 휴대폰이 새 버전을 받는다.
const VERSION = "765dba5518";
const CACHE = "store-check-" + VERSION;
const FILES = [
  "./", "index.html", "style.css", "app.js", "score.js", "db.js", "data.js", "sample.js", "charts.js",
  "manifest.webmanifest", "icons/icon-192.png", "icons/icon-512.png", "icons/maskable-512.png", "icons/apple-touch-icon.png",
];

self.addEventListener("install", (e) => {
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(FILES.map((f) => new Request(f, { cache: "reload" })))).then(() => self.skipWaiting()));
});

self.addEventListener("activate", (e) => {
  e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith("store-check-") && k !== CACHE).map((k) => caches.delete(k)))).then(() => self.clients.claim()));
});

// 저장해 둔 파일을 먼저 내준다(신호 없는 창고에서도 바로 열림). 페이지 이동은 index.html로
self.addEventListener("fetch", (e) => {
  const req = e.request;
  if (req.method !== "GET" || new URL(req.url).origin !== location.origin) return;
  e.respondWith(
    caches.match(req, { ignoreSearch: true }).then((hit) => hit ||
      fetch(req).catch(() => (req.mode === "navigate" ? caches.match("index.html") : Response.error())))
  );
});
