// Keeps every file on the device, so the app opens without a connection.
// Files are kept under their content hash: an update downloads only what changed.
const FILES = JSON.parse('{"index.html": "64d8ab26bc9a596e", "manifest.webmanifest": "479d549550c486b5", "klao.zip": "e7224232a4cd7297", "app.js": "8dbfb7634729fd75", "meme.js": "0d2ac28df11f6328", "path.js": "a36be461c0624cc0", "style.css": "15b315edafe4aa3e", "web.js": "ee8e45ce9bbec29e", "brain-worker.js": "a8df546fbaf8548c", "run-py.js": "718bb3ce84bd8775", "run-js.js": "f07392974415b396", "run-lua.js": "88b9b506994e16e3", "icon-192.png": "befa98f0068e7580", "icon-512.png": "c896e289f72b2f13", "icon-mask.png": "1a334eff691b3694", "icon-apple.png": "0075fdc09108765f", "sounds/aura.mp3": "441d0cf015d76d94", "sounds/boom.mp3": "f63644cb4d78094a", "sounds/calm.mp3": "a0bf047496ab8461", "sounds/clap.mp3": "538ab3d5ff529d96", "sounds/close.mp3": "db048e096c80b57a", "sounds/cooked.mp3": "6797325f5a1a75e4", "sounds/crickets.mp3": "86b0722dd665973a", "sounds/lock.mp3": "b5dc7dbe0fa4c15c", "sounds/ring.mp3": "85fd9dce6a6e9394", "sounds/sixseven.mp3": "77778937859275b6", "sounds/stress.mp3": "8abb607a2a4dadd6", "sounds/yes.mp3": "1b5367191bfd9d8a", "py/pyodide-lock.json": "5dc2fc119108bc14", "py/pyodide.asm.mjs": "22514b8be6980e28", "py/pyodide.asm.wasm": "e14d49ceca9b4a0e", "py/pyodide.mjs": "1bb8cc14f9405aaa", "py/python_stdlib.zip": "2bd3394a145bfbbe", "lua/index.js": "619598322a042f9d", "lua/lib/Luau.Web.Asyncify.js": "996155e15e63e033"}'), STORE = "khatklao-files";
const at = path => new URL(path, registration.scope).href, key = path => `${at(path)}?${FILES[path]}`;

addEventListener("install", e => e.waitUntil((async () => {
  const store = await caches.open(STORE);
  await Promise.all(Object.keys(FILES).map(async path => {
    if (await store.match(key(path))) return;
    const r = await fetch(at(path), { cache: "no-cache" });
    if (!r.ok) throw Error(path + " " + r.status);
    await store.put(key(path), r);
  }));
})()));

addEventListener("activate", e => e.waitUntil((async () => {
  const store = await caches.open(STORE), want = new Set(Object.keys(FILES).map(key));
  await Promise.all((await store.keys()).filter(r => !want.has(r.url)).map(r => store.delete(r)));
  await clients.claim();
})()));

addEventListener("message", e => { if (e.data === "now") skipWaiting(); });

addEventListener("fetch", e => {
  const url = new URL(e.request.url), scope = registration.scope;
  if (e.request.method !== "GET" || !url.href.startsWith(scope)) return;
  const path = url.pathname.slice(new URL(scope).pathname.length) || "index.html";
  if (FILES[path]) e.respondWith(caches.open(STORE).then(s => s.match(key(path))).then(r => r || fetch(e.request)));
});
