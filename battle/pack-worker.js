// 只提供 load.js 下載並核對過的特效、音效和場景圖，其他檔案照常連網
importScripts("./pack-list.js");
const CACHE = "ff14-battle-pack-v1", base = new URL("./", self.location.href);
const entries = new Map(self.BT_PACK.map(([file, , hash]) => { const u = new URL(file, base); return [decodeURIComponent(u.pathname), `${u.href}?btpack=${hash}`]; }));
self.oninstall = () => self.skipWaiting();
self.onactivate = (e) => e.waitUntil(self.clients.claim());
self.onmessage = (e) => { if (e.data === "claim") e.waitUntil(self.clients.claim()); };
self.onfetch = (e) => {
  const req = e.request, url = new URL(req.url);
  if (req.method !== "GET" || url.origin !== location.origin || url.searchParams.has("btpack")) return;
  let key; try { key = entries.get(decodeURIComponent(url.pathname)); } catch { return; }
  if (key) e.respondWith(media(req, key).catch(() => fetch(req)));
};
async function media(req, key) {
  const hit = await caches.match(key, { cacheName: CACHE }); if (!hit) return fetch(req);
  const range = req.headers.get("Range"); if (!range) return hit;
  const m = /^bytes=(\d+)-(\d*)$/.exec(range); if (!m) return fetch(req);
  const data = await hit.blob(), start = +m[1], end = m[2] ? Math.min(+m[2], data.size - 1) : data.size - 1;
  if (start > end) return new Response(null, { status: 416, headers: { "Content-Range": `bytes */${data.size}` } });
  return new Response(data.slice(start, end + 1), { status: 206, headers: { "Content-Type": data.type, "Accept-Ranges": "bytes", "Content-Length": String(end - start + 1), "Content-Range": `bytes ${start}-${end}/${data.size}` } });
}
