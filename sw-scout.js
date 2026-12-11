const WOV_SHARE_CACHE = "wov-scout-share-v1";

self.addEventListener("install", () => {
  self.skipWaiting();
});

self.addEventListener("activate", (event) => {
  event.waitUntil(self.clients.claim());
});

self.addEventListener("fetch", (event) => {
  const req = event.request;
  if (req.method !== "POST") return;

  let reqUrl;
  try {
    reqUrl = new URL(req.url);
  } catch (e) {
    return;
  }
  if (reqUrl.searchParams.get("share-target") !== "1") return;

  event.respondWith((async () => {
    try {
      const formData = await req.formData();
      const title = String(formData.get("title") || "").trim();
      const text = String(formData.get("text") || "").trim();
      const url = String(formData.get("url") || "").trim();
      const rawFiles = formData.getAll("media").filter(f => f && typeof f === "object" && Number(f.size) > 0);

      const cache = await caches.open(WOV_SHARE_CACHE);
      const existingKeys = await cache.keys();
      await Promise.all(existingKeys.map(k => cache.delete(k)));

      const fileKeys = [];
      for (let i = 0; i < rawFiles.length && i < 3; i++) {
        const file = rawFiles[i];
        const keyPath = "./__wov_share_file_" + i;
        await cache.put(
          keyPath,
          new Response(file, {
            headers: {
              "Content-Type": file.type || "application/octet-stream",
              "X-Share-Name": encodeURIComponent(file.name || ("shared_" + i)),
              "X-Share-Size": String(file.size || 0)
            }
          })
        );
        fileKeys.push(keyPath);
      }

      await cache.put(
        "./__wov_share_meta.json",
        new Response(JSON.stringify({ title: title, text: text, url: url, fileKeys: fileKeys, sharedAt: Date.now() }), {
          headers: { "Content-Type": "application/json" }
        })
      );
    } catch (eShare) {}

    return Response.redirect("./scout-desk.html?shared=1", 303);
  })());
});
