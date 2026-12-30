// Makes the app installable. It keeps nothing: every request goes to the
// network, and only a page that can't be reached is answered from here.

const OFFLINE_PAGE = `<!doctype html>
<html lang="ja">
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>wynd</title>
<style>
  body { margin: 0; padding: 48px 20px; background: #efedec; color: #0a0909; font-family: sans-serif; }
  h1 { font-size: 20px; }
  a { display: inline-block; padding: 12px 0; color: inherit; }
</style>
<h1>通信できません</h1>
<p>通信環境を確認して、もう一度お試しください。</p>
<a href="">再読み込み</a>
</html>`;

self.addEventListener("install", () => self.skipWaiting());
self.addEventListener("activate", (event) =>
  event.waitUntil(self.clients.claim()),
);
self.addEventListener("fetch", (event) => {
  if (event.request.mode !== "navigate") return;
  event.respondWith(
    fetch(event.request).catch(
      () =>
        new Response(OFFLINE_PAGE, {
          status: 503,
          headers: { "Content-Type": "text/html; charset=utf-8" },
        }),
    ),
  );
});
