// 极简 Service Worker：满足「可安装」条件 + 离线能打开
// 策略：
//   - 页面导航（HTML）走 network-first，保证更新能拿到新版，断网才回落缓存
//   - 图标/manifest 等静态资源走 cache-first（这些几乎不变）
//   - 跨域接口请求完全不拦截（余额必须实时）
const CACHE = "quota-hub-v11";
const SHELL = ["./", "./index.html", "./manifest.webmanifest", "./icon.svg", "./icon-192.png", "./icon-512.png"];

self.addEventListener("install", (e) => {
  e.waitUntil(
    caches.open(CACHE)
      .then((c) => c.addAll(SHELL))
      .catch(() => {})
      .then(() => self.skipWaiting())
  );
});

self.addEventListener("activate", (e) => {
  e.waitUntil(
    caches.keys()
      .then((keys) => Promise.all(keys.filter((k) => k !== CACHE).map((k) => caches.delete(k))))
      .then(() => self.clients.claim())
  );
});

// 让页面可以主动要求跳过等待
self.addEventListener("message", (e) => {
  if (e.data === "SKIP_WAITING") self.skipWaiting();
});

function isHTML(req) {
  if (req.mode === "navigate") return true;
  const accept = req.headers.get("accept") || "";
  return accept.includes("text/html");
}

self.addEventListener("fetch", (e) => {
  const url = new URL(e.request.url);
  // 跨域（各平台余额接口）一律交给浏览器，SW 不介入，避免缓存到余额
  if (url.origin !== self.location.origin) return;
  if (e.request.method !== "GET") return;

  // HTML：网络优先，拿到新的就更新缓存；断网/超时才用缓存
  if (isHTML(e.request)) {
    e.respondWith(
      fetch(e.request)
        .then((res) => {
          if (res && res.ok) {
            const copy = res.clone();
            caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
          }
          return res;
        })
        .catch(() => caches.match(e.request).then((hit) => hit || caches.match("./index.html")))
    );
    return;
  }

  // 静态资源：缓存优先，后台补更新
  e.respondWith(
    caches.match(e.request).then((hit) => {
      const net = fetch(e.request).then((res) => {
        if (res && res.ok) {
          const copy = res.clone();
          caches.open(CACHE).then((c) => c.put(e.request, copy)).catch(() => {});
        }
        return res;
      }).catch(() => hit);
      return hit || net;
    })
  );
});