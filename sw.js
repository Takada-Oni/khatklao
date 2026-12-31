// Keeps every file on the device, so the app opens without a connection.
// Files are kept under their content hash: an update downloads only what changed.
const FILES = JSON.parse('{"index.html": "d669a84a61ce0986", "manifest.webmanifest": "479d549550c486b5", "klao.zip": "400afd3076b65a01", "app.js": "a047c3aa3f279170", "path.js": "99b1b5bff463639a", "style.css": "8f9954c09237f770", "web.js": "943923b6bbb718f8", "brain-worker.js": "a8df546fbaf8548c", "run-py.js": "718bb3ce84bd8775", "run-js.js": "f07392974415b396", "run-lua.js": "88b9b506994e16e3", "icon-192.png": "befa98f0068e7580", "icon-512.png": "c896e289f72b2f13", "icon-mask.png": "1a334eff691b3694", "icon-apple.png": "0075fdc09108765f", "py/pyodide-lock.json": "5dc2fc119108bc14", "py/pyodide.asm.mjs": "22514b8be6980e28", "py/pyodide.asm.wasm": "e14d49ceca9b4a0e", "py/pyodide.mjs": "1bb8cc14f9405aaa", "py/python_stdlib.zip": "2bd3394a145bfbbe", "lua/index.js": "619598322a042f9d", "lua/lib/Luau.Web.Asyncify.js": "996155e15e63e033"}'), STORE = "khatklao-files";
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
