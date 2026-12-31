// What the server does on the computer, done inside the browser: calls go to a worker
// with the whole app in it, programs run in workers of their own, progress stays on the device.
"use strict";
const klao = (() => {
  const BUILD = "3cff5ad94add6381", SIZES = JSON.parse('{"klao.zip": 108856, "py/pyodide.asm.mjs": 1250259, "py/pyodide.asm.wasm": 9597892, "py/python_stdlib.zip": 2545550, "lua/lib/Luau.Web.Asyncify.js": 1309517}'), LIMIT = 5000, MOST = 200000;

  // ---------- saved on this device ----------
  const base = new Promise((done, fail) => {
    const r = indexedDB.open("khatklao", 1);
    r.onupgradeneeded = () => r.result.createObjectStore("kept");
    r.onsuccess = () => done(r.result); r.onerror = () => fail(Error("เบราว์เซอร์นี้ไม่ให้เก็บความคืบหน้า ลองปิดโหมดไม่ระบุตัวตนแล้วเปิดใหม่"));
  });
  const get = async key => { const db = await base; return new Promise((done, fail) => { const r = db.transaction("kept").objectStore("kept").get(key); r.onsuccess = () => done(r.result); r.onerror = () => fail(r.error); }); };
  const put = async (key, value) => { const db = await base; return new Promise((done, fail) => { const t = db.transaction("kept", "readwrite"); t.objectStore("kept").put(value, key); t.oncomplete = () => done(); t.onerror = t.onabort = () => fail(Error("เก็บความคืบหน้าไม่ได้ พื้นที่ในเครื่องอาจเต็ม")); }); };

  // ---------- running programs ----------
  const pool = {};
  function start(lang) {
    const w = new Worker(`run-${lang}.js`, lang === "js" ? {} : { type: "module" }), job = { hear: null };
    pool[lang] = { w, job, ready: new Promise((done, fail) => {
      w.onmessage = ({ data }) => { if (data.ready) done(); else if (data.broke) fail(Error(data.broke)); else if (job.hear) job.hear(data); };
      w.onerror = e => { e.preventDefault(); fail(Error(e.message || "worker")); if (job.hear) job.hear({ done: e.message || "โปรแกรมหยุดกลางคัน", dead: true }); };
    }) };
    pool[lang].ready.catch(() => { });
    return pool[lang];
  }
  const warm = lang => { if (lang !== "cs" && !pool[lang]) start(lang); };
  const lines = {};  // one program at a time per language
  const run = request => lines[request.lang] = (lines[request.lang] || Promise.resolve()).catch(() => { }).then(() => runNow(request));
  async function runNow({ lang, ...request }) {
    const { w, job, ready } = pool[lang] || start(lang);
    const drop = () => { w.terminate(); delete pool[lang]; };
    try { await ready; } catch (e) { drop(); console.error(e); throw Error("เปิดตัวรันภาษานี้ไม่ขึ้น เช็กเน็ตแล้วลองอีกที"); }
    return new Promise(done => {
      let out = "", clock = 0;
      const end = (err, problem, dead) => {
        clearTimeout(clock); job.hear = null;
        if (dead || lang === "js") { drop(); start(lang); }
        done([out, err, problem]);
      };
      job.hear = m => {
        if (m.began) clock = setTimeout(() => end("", "timeout", true), LIMIT);
        if ("out" in m && (out += m.out).length > MOST) end("", "output", true);
        if ("done" in m) end(m.done, null, m.dead);
      };
      w.postMessage(request);
    });
  }

  // ---------- the app ----------
  let brain = null, count = 0;
  const waiting = new Map();
  const tell = (id, message) => new Promise((done, fail) => { waiting.set(id, { done, fail }); brain.postMessage({ id, ...message }); });
  const ask = async message => {
    const r = await tell(++count, message);
    if (r.broke) { console.error(r.broke); throw Error("โปรแกรมมีปัญหา ลองปิดแล้วเปิดใหม่นะ"); }
    return r;
  };
  let awake = null;
  const wake = () => awake ||= (async () => {
    await download();
    brain = new Worker("brain-worker.js", { type: "module" });
    brain.onmessage = ({ data }) => { const w = waiting.get(data.id); waiting.delete(data.id); if (w) w.done(data); };
    brain.onerror = e => { e.preventDefault(); for (const w of waiting.values()) w.fail(Error("เปิดแอปไม่ขึ้น เช็กเน็ตแล้วลองโหลดหน้าใหม่")); waiting.clear(); brain.terminate(); awake = null; };
    const kept = await get("progress");
    const r = await tell(++count, { load: kept || null });
    if (r.broke) { console.error(r.broke); throw Error("เปิดไม่ขึ้น เบราว์เซอร์อาจเก่าไป ต้องเป็น iOS 16.4 หรือ Chrome 112 ขึ้นไป"); }
    if (!r.ok) await put("progress-broken-" + Date.now(), kept);
    offline();
  })().catch(e => { awake = null; throw e; });

  async function call(name, body) {
    await wake();
    const given = [];
    for (let luck = null; ;) {
      const r = await ask({ name, body, given, luck });
      if (r.saved) await put("progress", r.saved);
      if (!r.need) { if (r.status !== 200) throw Error(r.reply.error); return r.reply; }
      luck = r.luck;
      given.push(await run(r.need));
    }
  }

  // The first screen is drawn from the last visit, while the rest is still waking up.
  const day = d => `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  function streak(days) {
    const d = new Date(), all = new Set(days);
    if (!all.has(day(d))) d.setDate(d.getDate() - 1);
    let n = 0;
    while (all.has(day(d))) { n++; d.setDate(d.getDate() - 1); }
    return n;
  }
  async function api(name, body = {}) {
    if (name !== "state") return call(name, body);
    const [last, kept] = await Promise.all([get("state"), get("progress")]);
    if (last && last.build === BUILD) {
      const { history, seen, ...progress } = { ...last.state.progress, ...JSON.parse(kept || "{}") };
      setTimeout(() => wake().then(() => warm(progress.lang)).catch(e => toast(e.message)), 50);
      return { ...last.state, progress, streak: streak(progress.path.days) };
    }
    const state = await call("state", {});
    await put("state", { build: BUILD, state });
    warm(state.progress.lang);
    return state;
  }

  // ---------- first visit ----------
  async function download() {
    if (navigator.serviceWorker && navigator.serviceWorker.controller) return;
    const all = Object.values(SIZES).reduce((a, b) => a + b, 0), box = document.getElementById("main").firstElementChild;
    let got = 0;
    const show = () => { if (box && box.isConnected) box.textContent = `กำลังเตรียมของครั้งแรก ${Math.min(99, Math.floor(got / all * 100))}% (ครั้งต่อไปเปิดได้เลย ไม่ต้องใช้เน็ต)`; };
    show();
    await Promise.all(Object.keys(SIZES).map(async file => {
      let r;
      try { r = await fetch(file); } catch { throw Error("โหลดไม่สำเร็จ เช็กเน็ตแล้วเปิดใหม่อีกที"); }
      if (!r.ok) throw Error(`โหลดไม่สำเร็จ (${r.status}) ลองเปิดใหม่อีกที`);
      for (const reader = r.body.getReader(); ;) { const { done, value } = await reader.read(); if (done) break; got += value.length; show(); }
    }));
    if (box) box.textContent = "โหลดครบแล้ว กำลังปลุกเกลา…";
  }

  let settle;
  const kept = new Promise(done => settle = done);  // whether everything is on the device, so that no connection is needed
  async function offline() {
    if (navigator.storage && navigator.storage.persist) navigator.storage.persist();
    if (!navigator.serviceWorker) return settle(false);
    try {
      const reg = await navigator.serviceWorker.register("sw.js");
      const offer = w => { if (w && navigator.serviceWorker.controller) toastButton("มีเวอร์ชันใหม่แล้ว", "อัปเดตเลย", () => w.postMessage("now")); };
      offer(reg.waiting);
      reg.addEventListener("updatefound", () => { const w = reg.installing; w.addEventListener("statechange", () => { if (w.state === "installed") offer(w); }); });
      let had = !!navigator.serviceWorker.controller;
      navigator.serviceWorker.addEventListener("controllerchange", () => { if (had) location.reload(); had = true; });
      const first = !had;
      await navigator.serviceWorker.ready;
      settle(true);
      if (first) toast("เก็บลงเครื่องครบแล้ว ปิดเน็ตเล่นได้เลย");
    } catch (e) { console.error(e); settle(false); }
  }

  // ---------- one window at a time, or the older one would save over the newer ----------
  if ("BroadcastChannel" in self) {
    const talk = new BroadcastChannel("khatklao"), me = Math.random();
    talk.onmessage = ({ data }) => {
      if (data === me || !brain && !awake) return;
      if (brain) brain.terminate();
      for (const k of Object.keys(pool)) pool[k].w.terminate();
      document.body.className = "asleep";
      const p = document.createElement("p"), b = document.createElement("button");
      p.textContent = "ขัดเกลาเปิดอยู่อีกหน้าต่างหนึ่งแล้ว"; b.textContent = "ใช้หน้าต่างนี้แทน"; b.className = "btn main"; b.onclick = () => location.reload();
      document.body.replaceChildren(p, b);
    };
    talk.postMessage(me);
  }

  // ---------- putting it on the home screen ----------
  let offerInstall = null;
  addEventListener("beforeinstallprompt", e => { e.preventDefault(); offerInstall = e; dispatchEvent(new Event("installable")); });
  addEventListener("appinstalled", () => { offerInstall = null; dispatchEvent(new Event("installable")); });
  const installed = matchMedia("(display-mode: standalone)").matches || navigator.standalone === true;
  const apple = /iPhone|iPad|iPod/.test(navigator.userAgent) || navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1;

  return { api, run, warm, installed, apple, kept, get canInstall() { return !!offerInstall; }, async install() { const e = offerInstall; if (e) { e.prompt(); await e.userChoice; offerInstall = null; dispatchEvent(new Event("installable")); } } };
})();
