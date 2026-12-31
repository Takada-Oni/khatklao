"use strict";
// ---------- small helpers ----------
const WEB = typeof klao === "undefined" ? null : klao;  // the phone version, where web.js does the work of the server
const TOUCH = matchMedia("(pointer: coarse)").matches;
const main = document.getElementById("main");

function h(tag, props = {}, ...kids) {
  const el = document.createElement(tag);
  for (const [k, v] of Object.entries(props)) {
    if (v === null || v === undefined || v === false) continue;
    if (k.startsWith("on")) el.addEventListener(k.slice(2), v);
    else if (k === "style") el.style.cssText = v;
    else if (k in el && !k.includes("-") && k !== "list") el[k] = v;
    else el.setAttribute(k, v);
  }
  el.append(...kids.flat().filter(x => x !== null && x !== undefined && x !== false));
  return el;
}

async function api(name, body = {}) {
  if (WEB) return WEB.api(name, body);
  const token = document.querySelector("meta[name=token]").content;
  let res;
  try {
    res = await fetch("/api/" + name, { method: "POST", headers: { "Content-Type": "application/json", "X-Token": token }, body: JSON.stringify(body) });
  } catch {
    throw new Error("ติดต่อโปรแกรมไม่ได้ เปิด start.bat แล้วลองอีกครั้ง");
  }
  const data = await res.json();
  if (!res.ok) throw new Error(data.error);
  return data;
}

let toastTimer;
function toast(text) {
  const t = document.getElementById("toast");
  t.textContent = text;
  t.classList.add("on");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("on"), 3500);
}

function toastButton(text, label, act) {
  toast(text + " ");
  clearTimeout(toastTimer);  // stays until it is used
  document.getElementById("toast").append(h("button", { type: "button", onclick: act }, label));
}

async function busy(button, work, during) {
  const label = button.textContent;
  button.disabled = true;
  if (during) button.textContent = during;
  try { return await work(); } catch (e) { toast(e.message); } finally {
    button.disabled = false;
    if (during) button.textContent = label;
  }
}

async function copy(text, said) {
  try { await navigator.clipboard.writeText(text); toast(said); } catch { toast("คัดลอกไม่ได้ เบราว์เซอร์ไม่อนุญาต"); }
}

function keep(key, value) { return api("save", { key, value }).catch(e => toast(e.message)); }

// ---------- names and colours ----------
const LANGS = { py: "Python", js: "JavaScript", cs: "C#", lua: "Luau" };
const MODES = { predict: "ทายผล", write: "เขียนเอง", fix: "แก้บั๊ก", break: "จับผิด" };
const SAY = {
  predict: "ไล่ code ทีละบรรทัดในหัวหรือบนกระดาษ แล้วพิมพ์สิ่งที่จะออกทางหน้าจอ",
  write: "เติมฟังก์ชันให้ทำตามกติกา",
  fix: "ฟังก์ชันนี้มีบั๊กหนึ่งจุด หาให้เจอแล้วแก้ให้ถูกทุกกรณี",
  break: "ฟังก์ชันนี้มีบั๊กหนึ่งจุด ไม่ต้องแก้ แค่หาค่าที่ใส่แล้วมันตอบผิด",
};
const COLOURS = { 80: "#8a3427", 120: "#7d5310", 240: "#2f6b3c", 400: "#13646a", 800: "#2b4e98", 1200: "#5c3d96", 2000: "#30383a" };
const TYPES = { int: "จำนวนเต็ม เช่น 12", "int[]": "ตัวเลขคั่นด้วยจุลภาค เช่น 3, 1, 4 เว้นว่างได้ถ้าต้องการรายการว่าง", str: "ข้อความ ไม่ต้องใส่เครื่องหมายคำพูด", "str[]": "ข้อความคั่นด้วยจุลภาค เช่น cat, dog", bool: "true หรือ false" };

let S;            // everything the server told us
let lang = "py";
const at = {};    // "grit.mode" -> the exercise open there
const modeOf = {}; // grit -> last mode used
const drafts = {};
let leave = null; // stops timers when changing page

// ---------- code colouring and editor ----------
const WORDS = {
  py: "def return if elif else for while in not and or break continue True False None import from class pass lambda try except",
  js: "function return if else for while of in let const var break continue true false null undefined new class",
  cs: "public private static int string bool double char void return if else for foreach while in new break continue true false null var using class",
  lua: "local function return if then elseif else end for while do in not and or break continue true false nil repeat until",
};
const PATTERN = {};
for (const l in WORDS) {
  const comment = l === "py" ? "#.*" : l === "lua" ? "--.*" : "\\/\\/.*";
  PATTERN[l] = new RegExp(`(${comment})|("(?:\\\\.|[^"\\\\\\n])*"?|'(?:\\\\.|[^'\\\\\\n])*'?)|\\b(\\d+(?:\\.\\d+)?)\\b|\\b(${WORDS[l].split(" ").join("|")})\\b`, "g");
}

function paint(box, code, l, end = "\n") {
  box.textContent = "";
  let last = 0;
  for (const m of code.matchAll(PATTERN[l])) {
    box.append(code.slice(last, m.index));
    box.append(h("span", { className: m[1] ? "t-c" : m[2] ? "t-s" : m[3] ? "t-n" : "t-k" }, m[0]));
    last = m.index + m[0].length;
  }
  box.append(code.slice(last) + end);
}

function numbers(box, code, hit) {
  box.textContent = "";
  code.split("\n").forEach((_, i) => box.append(i ? "\n" : "", i + 1 === hit ? h("span", { className: "hit" }, String(i + 1)) : String(i + 1)));
}

function viewer(code, l) {
  const nums = h("div", { className: "nums", "aria-hidden": "true" }), pre = h("pre", { tabIndex: 0 });
  numbers(nums, code); paint(pre, code, l);
  return h("div", { className: "ed" }, nums, h("div", { className: "area" }, pre));
}

// Phone keyboards hide the signs that code is made of, so they get a row of their own above the keyboard.
const PAIRS = ["()", '""', "[]", "{}"];
const KEYS = { py: ": = , . _ + - * / % < > ! #", js: "; = , . > < + - * / % ! & | _ : `", cs: "; = , . > < + - * / % ! & | _ : '", lua: "= , . _ : + - * / % < > ~ # `" };
function keyBar(area, l, put) {
  const move = by => { const at = Math.max(0, Math.min(area.value.length, area.selectionStart + by)); area.setSelectionRange(at, at); };
  const key = (text, name, act) => h("button", { type: "button", "aria-label": name, onmousedown: e => e.preventDefault(), onclick: () => { area.focus({ preventScroll: true }); act(); } }, text);
  const pair = p => key(p[0] + " " + p[1], "ใส่ " + p, () => {
    const from = area.selectionStart, inside = area.value.slice(from, area.selectionEnd);
    put(p[0] + inside + p[1]);
    area.setSelectionRange(from + 1 + inside.length, from + 1 + inside.length);
  });
  const bar = h("div", { className: "keys", role: "toolbar", "aria-label": "เครื่องหมายสำหรับเขียน code" },
    key("⇥", "ย่อหน้า", () => put("    ")), key("←", "ไปซ้าย", () => move(-1)), key("→", "ไปขวา", () => move(1)), PAIRS.map(pair), KEYS[l].split(" ").map(k => key(k, k, () => put(k))));
  const view = window.visualViewport, place = () => { if (view) bar.style.bottom = Math.max(0, innerHeight - view.height - view.offsetTop) + "px"; };
  const hide = () => { bar.remove(); if (view) { view.removeEventListener("resize", place); view.removeEventListener("scroll", place); } };
  area.addEventListener("focus", () => {
    document.body.append(bar); place();
    if (view) { view.addEventListener("resize", place); view.addEventListener("scroll", place); }
    if (!watch) { watch = new MutationObserver(() => { if (!area.isConnected) { watch.disconnect(); watch = null; hide(); } }); watch.observe(main, { childList: true, subtree: true }); }
  });
  let watch = null;
  area.addEventListener("blur", hide);
}

// iPhones turn straight quotes into curly ones, and two hyphens into a dash.
if (TOUCH) document.addEventListener("input", e => {
  const f = e.target, plain = s => s.replace(/[“”„]/g, '"').replace(/[‘’‚]/g, "'").replace(/—/g, "--").replace(/…/g, "...");
  if (e.isComposing || !/^(TEXTAREA|INPUT)$/.test(f.tagName) || !/[“”„‘’‚—…]/.test(f.value)) return;
  const at = plain(f.value.slice(0, f.selectionStart)).length;
  f.value = plain(f.value);
  f.setSelectionRange(at, at);
}, true);

function editor(code, l, label, changed, submit) {
  const nums = h("div", { className: "nums", "aria-hidden": "true" }), pre = h("pre", { "aria-hidden": "true" });
  const area = h("textarea", { className: "code", value: code, spellcheck: false, autocapitalize: "off", autocomplete: "off", "aria-label": label, wrap: "off" });
  let hit = null, free = false;
  const draw = () => { numbers(nums, area.value, hit); paint(pre, area.value, l); };
  const put = text => { if (!document.execCommand("insertText", false, text)) area.setRangeText(text, area.selectionStart, area.selectionEnd, "end"); };
  area.setAttribute("autocorrect", "off");
  area.addEventListener("input", () => { hit = null; draw(); changed(area.value); });
  const newline = () => {
    const before = area.value.slice(area.value.lastIndexOf("\n", area.selectionStart - 1) + 1, area.selectionStart);
    const opens = l === "py" ? /:\s*$/ : l === "lua" ? /\b(then|do|else)\s*$|function\b.*\)\s*$/ : /\{\s*$/;
    put("\n" + before.match(/^ */)[0] + (opens.test(before) ? "    " : ""));
  };
  // Some phone keyboards do not say which key was pressed, only what it would do.
  area.addEventListener("beforeinput", e => { if (e.inputType === "insertLineBreak" && !e.isComposing) { e.preventDefault(); newline(); } });
  area.addEventListener("blur", () => { free = false; });
  area.addEventListener("keydown", e => {
    if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); return; }
    if (e.key === "Escape") { free = true; return; }  // Esc then Tab moves on, for keyboard users
    if (e.key === "Tab" && !free) {
      e.preventDefault();
      const v = area.value, from = v.lastIndexOf("\n", area.selectionStart - 1) + 1;
      if (e.shiftKey || area.selectionStart !== area.selectionEnd) {
        const caret = area.selectionStart, one = caret === area.selectionEnd, end = v.indexOf("\n", area.selectionEnd);
        const to = one ? (end < 0 ? v.length : end) : area.selectionEnd, lines = v.slice(from, to).split("\n");
        const out = lines.map(x => e.shiftKey ? x.replace(/^ {1,4}/, "") : "    " + x).join("\n");
        area.setSelectionRange(from, to);
        if (out) put(out); else document.execCommand("delete");
        // A lone cursor stays where it was, so typing on does not overwrite the line.
        if (one) { const back = Math.max(from, caret - (to - from - out.length)); area.setSelectionRange(back, back); } else area.setSelectionRange(from, from + out.length);
      } else put("    ");
    }
    if (e.key === "Enter") {
      e.preventDefault();
      newline();
    }
  });
  draw();
  if (TOUCH) keyBar(area, l, put);
  const el = h("div", { className: "ed" }, nums, h("div", { className: "area" }, pre, area));
  return { el, get value() { return area.value; }, set value(v) { area.value = v; hit = null; draw(); }, mark(n) { hit = n; draw(); }, focus: () => area.focus() };
}

// ---------- เกลา, the coach ----------
const BADGES = { "!!": ["best", "สุดยอด"], "!": ["great", "เยี่ยม"], ok: ["fine", "ผ่าน"], "?!": ["close", "เกือบ"], "?": ["miss", "พลาด"], "??": ["broken", "พัง"] };

const thaiVoice = () => "speechSynthesis" in window && speechSynthesis.getVoices().find(v => v.lang.toLowerCase().startsWith("th"));

const SAID = { "bro": "โบร", "NPC": "เอ็นพีซี", "cooked": "คุกด์", "crash out": "แครชเอาต์", "yap": "แย็ป", "mog ": "ม็อก ", "W ": "ดับเบิลยู ", "code": "โค้ด" };  // the Thai voice stumbles over these
function aloud(text) {
  if (!S.progress.voice || !thaiVoice()) return;
  speechSynthesis.cancel();
  const u = new SpeechSynthesisUtterance(Object.entries(SAID).reduce((t, [word, thai]) => t.replaceAll(word, thai), text));
  u.voice = thaiVoice(); u.lang = "th-TH"; u.rate = 1.05;
  speechSynthesis.speak(u);
}

function coachBox() {
  const face = h("div", { className: "klao" }), tag = h("span", { className: "tag", "aria-hidden": "true" }), bubble = h("div", { className: "bubble", "aria-live": "polite" }), acts = h("div", { className: "acts" });
  face.innerHTML = KLAO;
  const el = h("aside", { className: "coach", "aria-label": "เกลา โค้ชของคุณ" }, h("div", {}, face, tag), h("div", { className: "talk" }, bubble, acts));
  let quiet;
  // Pose, caption, a moment of movement and, unless silent, the sound that goes with it.
  function pose(mood, { caption = TAGS[mood] || "", ms = 1500, silent = false } = {}) {
    el.dataset.mood = mood; tag.textContent = caption;
    el.classList.remove("talking"); void el.offsetWidth; el.classList.add("talking");
    clearTimeout(quiet);
    quiet = setTimeout(() => el.classList.remove("talking"), ms);
    return silent ? Promise.resolve(0) : loud.play(mood);
  }
  return {
    el, acts, pose,
    // While code is being written: a change of clothes, and nothing that disturbs.
    cooking() { if (el.dataset.mood !== "cook") { el.dataset.mood = "cook"; tag.textContent = TAGS.cook; } },
    say(s, silent) {
      const badge = BADGES[s.badge], answer = s.ask && h("p", { className: "answer", hidden: true }, s.ask.a);
      const open = s.ask && h("button", { className: "btn small", type: "button", onclick: () => { answer.hidden = false; open.remove(); } }, "ดูแนวคำตอบ");
      bubble.replaceChildren(...[h("p", { className: "said" }, badge && h("span", { className: "badge " + badge[0], role: "img", "aria-label": badge[1] }, s.badge === "ok" ? "✓" : s.badge), h("b", {}, inline(s.head))), s.text && h("p", {}, inline(s.text))].filter(Boolean));
      if (s.ask) bubble.append(h("p", { className: "asked" }, s.ask.q), open, answer);
      pose(s.mood, { caption: s.caption, silent, ms: Math.max(1500, Math.min(3200, 500 + (s.text || "").length * 22)) })
        .then(wait => setTimeout(() => el.isConnected && aloud([s.head, s.text, s.ask && s.ask.q].filter(Boolean).join(" ").replaceAll("`", "")), wait * 800));
    },
  };
}

function voiceButton() {
  if (!thaiVoice()) return null;
  const b = h("button", { className: "btn quiet", type: "button", "aria-pressed": String(S.progress.voice), onclick: () => {
    S.progress.voice = !S.progress.voice; keep("voice", S.progress.voice);
    b.textContent = S.progress.voice ? "ปิดเสียงพูด" : "เปิดเสียงพูด"; b.setAttribute("aria-pressed", String(S.progress.voice));
    if (S.progress.voice) aloud("ได้ยินแล้วใช่ไหม"); else speechSynthesis.cancel();
  } }, S.progress.voice ? "ปิดเสียงพูด" : "เปิดเสียงพูด");
  return b;
}

// ---------- the sandpaper rail ----------
const done = grit => S.progress.solved[grit] || {};
const smooth = grit => S.modes.reduce((n, m) => n + Math.min(done(grit)[m] || 0, S.goal), 0);

const papers = {}; // drawing one takes a moment, so each is drawn once
function grain(grit, ratio, colour = COLOURS[grit]) {
  const key = `${grit} ${ratio} ${colour}`;
  return papers[key] = papers[key] || sand(grit, ratio, colour);
}

function sand(grit, ratio, colour) {
  // Coarse paper has few big grains, fine paper has many tiny ones. The part already done is polished flat.
  const W = 528, H = 124, c = document.createElement("canvas"), g = c.getContext("2d");
  c.width = W; c.height = H;
  g.fillStyle = colour; g.fillRect(0, 0, W, H);
  let seed = grit;
  const rnd = () => (seed = (seed * 16807) % 2147483647) / 2147483647;
  const size = 5.2 * Math.pow(80 / grit, .55), count = Math.min(9000, W * H / (size * size * 5));
  for (let i = 0; i < count; i++) {
    const x = rnd() * W, y = rnd() * H, r = size * (.35 + rnd() * .65), light = rnd() > .5;
    g.fillStyle = light ? `rgba(255,255,255,${.06 + rnd() * .2})` : `rgba(0,0,0,${.1 + rnd() * .28})`;
    g.beginPath();
    for (let k = 0; k < 5; k++) g.lineTo(x + Math.cos(k * 1.257 + rnd()) * r, y + Math.sin(k * 1.257 + rnd()) * r);
    g.fill();
  }
  if (ratio > 0) {
    const w = W * ratio;
    g.fillStyle = colour; g.fillRect(0, 0, w, H);
    const shine = g.createLinearGradient(0, 0, 0, H);
    shine.addColorStop(0, "rgba(255,255,255,.3)"); shine.addColorStop(.42, "rgba(255,255,255,.04)"); shine.addColorStop(1, "rgba(0,0,0,.16)");
    g.fillStyle = shine; g.fillRect(0, 0, w, H);
  }
  return `url(${c.toDataURL()})`;
}

function rail() {
  const here = location.hash.slice(1), box = document.getElementById("sheets"), all = S.goal * S.modes.length;
  box.replaceChildren(...S.levels.map(l => {
    const n = smooth(l.grit);
    return h("a", { className: "paper", href: "#" + l.grit, style: `--own:${COLOURS[l.grit]};background-image:${grain(l.grit, n / all)}`, "aria-current": here === String(l.grit) ? "page" : null },
      h("b", {}, String(l.grit)), h("span", {}, l.name, h("small", {}, n >= all ? "ขัดเรียบแล้ว" : `ขัดไป ${n} จาก ${all}`)));
  }));
  document.getElementById("know").textContent = knowledge();
  document.querySelectorAll("[data-place]").forEach(a => a.dataset.place === here ? a.setAttribute("aria-current", "page") : a.removeAttribute("aria-current"));
}

function langPicker(redraw) {
  return h("div", { className: "pick", role: "group", "aria-label": "ภาษา" }, Object.entries(LANGS).map(([k, name]) =>
    h("button", { type: "button", "aria-disabled": S.runtimes[k] ? null : "true", "aria-pressed": String(k === lang),
      onclick: () => {
        if (!S.runtimes[k]) return toast(WEB ? `${name} เล่นบนเว็บไม่ได้นะ มีเฉพาะในโปรแกรมบนคอม` : "ยังไม่มีตัวรันภาษานี้ในเครื่อง");
        lang = k; keep("lang", k); WEB && WEB.warm(k); redraw();
      } }, name)));
}

// ---------- practice ----------
function levelPage(grit) {
  const level = S.levels.find(l => l.grit === grit);
  document.documentElement.style.setProperty("--u", COLOURS[grit]);
  const saved = S.progress.open;
  if (saved && saved.startsWith(grit + ".") && !modeOf[grit]) modeOf[grit] = saved.split(".")[1];
  const mode = modeOf[grit] = modeOf[grit] || "predict";
  const example = level.example[lang], out = h("div");
  const runBtn = h("button", { className: "btn", type: "button", onclick: () => busy(runBtn, async () => {
    const r = await api("run", { lang, code: example });
    out.replaceChildren(h("pre", { className: "out" }, r.out.trimEnd() || r.err));
  }, "กำลังรัน…") }, "รันตัวอย่าง");
  const work = h("div", { className: "work" }, h("p", { className: "soft" }, "กำลังสุ่มโจทย์…"));

  main.replaceChildren(
    h("div", { className: "head" }, h("div", {}, h("h1", {}, level.name), h("p", { className: "soft" }, level.goal)), langPicker(() => levelPage(grit))),
    h("details", { className: "lesson", open: smooth(grit) === 0 }, h("summary", {}, "บทเรียนสั้นๆ ก่อนลงมือ"),
      h("div", { className: "teach" }, h("div", {}, level.teach.map(t => h("p", {}, t))), h("div", {}, viewer(example, lang), h("div", { className: "acts" }, runBtn), out))),
    h("div", { className: "modes", role: "group", "aria-label": "แบบฝึก" }, S.modes.map(m =>
      h("button", { type: "button", "aria-pressed": String(m === mode), onclick: () => { modeOf[grit] = m; levelPage(grit); } },
        MODES[m], " ", h("span", { className: "count" }, `${Math.min(done(grit)[m] || 0, S.goal)}/${S.goal}`)))),
    work);
  openExercise(grit, mode, work, false);
}

async function openExercise(grit, mode, work, fresh) {
  const key = `${grit}.${mode}`;
  try {
    if (fresh) at[key] = await api("new", { grit, mode });
    else if (!at[key]) {
      const saved = S.progress.open;
      at[key] = saved && saved.startsWith(key + ".") ? await api("problem", { id: saved }) : await api("new", { grit, mode });
    }
  } catch (e) {
    if (work.isConnected) work.replaceChildren(h("div", {}, h("p", {}, e.message), h("div", { className: "acts" }, h("button", { className: "btn main", onclick: () => openExercise(grit, mode, work, true) }, "สุ่มโจทย์ใหม่"))));
    return;
  }
  if (work.isConnected) exercise(at[key], work);
}

function withName(text, name) {
  return text.split("{fn}").flatMap((t, i) => i ? [h("code", {}, name), t] : [t]);
}

function exercise(p, work) {
  const fn = p.fn[lang], slot = `${p.id}/${lang}`;
  const result = h("div"), klao = coachBox();
  let shown = 0, field, attempts = [], passed = false;

  const next = () => openExercise(p.grit, p.mode, work, true);
  const submit = () => check.disabled || check.click();
  const saveDraft = debounce((id, l, text) => { S.progress.drafts[`${id}/${l}`] = text; keep("draft", { id, lang: l, text }); }, 700);
  const typed = text => { drafts[slot] = text; saveDraft(p.id, lang, text); if (!passed) klao.cooking(); };

  // The working side: one input per kind of exercise.
  if (p.mode === "write" || p.mode === "fix") {
    field = editor(drafts[slot] ?? S.progress.drafts[slot] ?? p.start[lang], lang, "ช่องเขียน code", typed, submit);
  } else if (p.mode === "predict") {
    const box = h("textarea", { className: "note mono", id: "guess", value: drafts[p.id] ?? "", spellcheck: false, oninput: () => { drafts[p.id] = box.value; },
      onkeydown: e => { if (e.key === "Enter" && (e.ctrlKey || e.metaKey)) { e.preventDefault(); submit(); } } });
    field = { el: h("div", { className: "fields" }, viewer(p.code[lang], lang), h("div", {}, h("label", { htmlFor: "guess" }, "จะออกทางหน้าจอว่าอะไร", h("span", { className: "soft small" }, "หนึ่งคำสั่งพิมพ์ต่อหนึ่งบรรทัด")), box)), focus: () => box.focus() };
  } else {
    const boxes = p.args.map(([name, kind], i) => h("input", { type: "text", className: "mono", id: "in" + i, autocomplete: "off", spellcheck: false, onkeydown: e => { if (e.key === "Enter") submit(); } }));
    field = { el: h("div", { className: "fields" }, viewer(p.code[lang], lang), p.args.map(([name, kind], i) =>
      h("div", {}, h("label", { htmlFor: "in" + i }, name, h("span", { className: "soft small" }, TYPES[kind])), boxes[i]))), boxes, focus: () => boxes[0].focus() };
  }

  const check = h("button", { className: "btn main", type: "button", onclick: () => busy(check, async () => {
    const body = { id: p.id, lang, tries: attempts.length + 1, hints: shown };
    if (p.mode === "predict") body.answer = drafts[p.id] ?? "";
    else if (p.mode === "break") body.inputs = field.boxes.map(b => b.value);
    else body.code = field.value;
    const r = await api("check", body);
    attempts.push({ ...r, inputs: body.inputs });
    show(r);
    if (matchMedia("(max-width: 760px)").matches) { result.before(klao.el); klao.el.scrollIntoView({ block: "start" }); }  // on a phone เกลา comes down to where the answer is
    klao.say(r.coach);
  }, "กำลังรัน…") }, p.mode === "predict" ? "ตรวจคำตอบ" : p.mode === "break" ? "ลองค่านี้" : "ตรวจ code");

  function show(r) {
    const parts = [];
    if (r.load) {
      field.mark(r.load.line);
      parts.push(h("div", { className: "verdict no" }, "code ยังรันไม่ได้" + (r.load.line ? ` ดูบรรทัดที่ ${r.load.line}` : ""), h("pre", {}, r.load.err)));
    } else if (r.cases) {
      const good = r.cases.filter(c => c.ok).length, bad = r.cases.find(c => !c.ok);
      field.mark(bad ? bad.line : null);
      parts.push(h("p", { className: "tally " + (r.ok ? "yes" : "no") }, r.ok ? `ผ่านครบทั้ง ${good} กรณี` : `ผ่าน ${good} จาก ${r.cases.length} กรณี`));
      parts.push(h("div", { className: "rows scroll" }, h("table", {}, h("thead", {}, h("tr", {}, ["ผล", "ใส่", "ต้องได้", "ได้"].map(t => h("th", { scope: "col" }, t)))),
        h("tbody", {}, r.cases.map(c => h("tr", { className: c.ok ? "ok" : "bad" }, h("td", {}, c.ok ? "ผ่าน" : "ไม่ผ่าน"), h("td", {}, c.args || "ไม่มีค่า"), h("td", {}, c.want),
          h("td", {}, c.got, c.line && h("span", { className: "say soft" }, `บรรทัดที่ ${c.line}`), !c.ok && c.explain && h("span", { className: "say" }, c.explain), c.printed && c.printed.trim() && h("span", { className: "say soft" }, "พิมพ์ออกมา: " + c.printed.trim()))))))));
    } else if (p.mode === "predict") {
      if (r.ok) parts.push(h("p", { className: "tally yes" }, "รันจริงแล้วได้ตามนี้"), h("pre", { className: "out" }, r.ran));
    } else {
      const used = attempts.filter(a => a.want !== undefined);
      if (used.length) parts.push(h("div", { className: "rows scroll" }, h("table", {}, h("thead", {}, h("tr", {}, ["ที่ลองไป", "ต้องได้", "code นี้ได้"].map(t => h("th", { scope: "col" }, t)))),
        h("tbody", {}, used.map(a => h("tr", { className: a.ok ? "bad" : "" }, h("td", {}, a.args || "ค่าว่าง"), h("td", {}, a.want), h("td", {}, a.got)))))));
    }
    if (r.ok) {
      passed = true;
      again.classList.add("main");
      if (r.solved) { S.progress.solved = r.solved; rail(); refreshCounts(p.grit); }
      parts.push(after(r.after, r.counted === false));
    }
    result.replaceChildren(...parts);
    result.scrollIntoView({ block: "nearest", behavior: matchMedia("(prefers-reduced-motion: reduce)").matches ? "auto" : "smooth" });
  }

  function after(a, notCounted) {
    return h("div", { className: "after" },
      notCounted && h("p", { className: "soft" }, "ข้อนี้ไม่นับเพิ่ม เพราะเคยผ่านหรือเคยเปิดเฉลยแล้ว"),
      a.bug && h("div", {}, h("h3", {}, "บั๊กคือ"), h("p", {}, a.bug), a.trap && h("p", { className: "soft" }, `ตัวอย่างค่าที่จับได้: ${a.trap.args} ต้องได้ ${a.trap.want}`)),
      a.story && h("div", {}, h("h3", {}, "ฟังก์ชันนี้ทำอะไร"), h("p", {}, withName(a.story, fn))),
      h("div", {}, h("h3", {}, "วิธีคิด"), h("p", {}, a.think)),
      h("div", {}, h("h3", {}, "คำถามต่อที่กรรมการอาจถาม"), a.follow.map(([q, x]) => h("details", {}, h("summary", {}, q), h("p", {}, x)))),
      h("details", {}, h("summary", {}, p.mode === "predict" ? "ฟังก์ชันเต็ม" : "เฉลยหนึ่งแบบ (มีได้หลายแบบ)"), h("div", { style: "margin-top:10px" }, viewer(a.solution[lang], lang))));
  }

  // Hints, giving up, and handing the work over for review.
  const hintBtn = h("button", { className: "btn", type: "button", onclick: () => {
    // Hints already given can be read again: after the last one the button goes back to the first.
    const i = turn++ % p.hints.length;
    shown = Math.max(shown, i + 1);
    klao.say({ mood: "think", head: `ใบ้ที่ ${i + 1} จาก ${p.hints.length}`, text: p.hints[i] }, true);
    hintBtn.textContent = shown < p.hints.length ? "ใบ้อีก" : "ดูคำใบ้อีกรอบ";
  } }, "ขอใบ้หน่อย");
  let turn = 0;
  const again = h("button", { className: "btn", type: "button", onclick: next }, "โจทย์ใหม่");
  klao.acts.append(hintBtn, again, ...[voiceButton()].filter(Boolean), soundButton());
  let sure = false;
  const giveUp = h("button", { className: "btn quiet", type: "button", onclick: () => {
    if (!sure) { sure = true; giveUp.textContent = "ดูเฉลยแล้วข้อนี้จะไม่นับ กดอีกครั้งเพื่อดู"; return; }
    busy(giveUp, async () => {
      const a = await api("reveal", { id: p.id });
      passed = true;
      again.classList.add("main");
      klao.say({ mood: "idle", caption: "แพ้เสียงในหัว", head: "แพ้เสียงในหัวจนได้ ไม่เป็นไร", text: "อ่านวิธีคิดให้เข้าใจก่อน แล้วกดโจทย์ใหม่ลองข้อแนวเดียวกันด้วยตัวเองอีกที" });
      result.replaceChildren(...[p.mode === "predict" && h("pre", { className: "out" }, a.answer), after(a, false)].filter(Boolean));
      giveUp.remove();
    });
  } }, "ดูเฉลย");
  const review = h("button", { className: "btn quiet", type: "button", onclick: () => {
    const last = attempts.at(-1);
    const state = !last ? "ยังไม่ได้ตรวจ" : last.load ? "รันไม่ได้: " + last.load.err : last.cases ? `ผ่าน ${last.cases.filter(c => c.ok).length} จาก ${last.cases.length} กรณี` : last.ok ? "ตอบถูก" : last.say;
    const work = p.mode === "predict" ? "คำตอบของฉัน:\n" + (drafts[p.id] ?? "") : p.mode === "break" ? "ค่าที่ลอง: " + field.boxes.map(b => b.value).join(" | ") : "code ของฉัน:\n" + field.value;
    copy(`ช่วยรีวิวข้อนี้หน่อย ใบ้ก่อน อย่าเพิ่งเฉลย\nโจทย์: ${p.title} (${MODES[p.mode]}, ${LANGS[lang]})\nรหัสโจทย์: ${p.id}\n${p.story.replace("{fn}", fn)}\n${p.rules.map(x => "- " + x).join("\n")}\n\n${work}\n\nผลตรวจ: ${state}`, "คัดลอกแล้ว ไปวางในแชตกับเกลาได้เลย");
  } }, "คัดลอกให้เกลารีวิว");
  const reset = field.mark && h("button", { className: "btn quiet", type: "button", onclick: () => { field.value = p.start[lang]; typed(p.start[lang]); } }, "เริ่มใหม่");

  work.replaceChildren(
    h("div", { className: "ask" }, h("h2", {}, p.title), h("p", { className: "soft" }, SAY[p.mode]), p.story && h("p", {}, withName(p.story, fn)),
      p.rules.length > 0 && h("ul", {}, p.rules.map(x => h("li", {}, x))),
      p.examples && h("div", { className: "eg scroll" }, h("table", {}, h("thead", {}, h("tr", {}, h("th", { scope: "col" }, "เรียก"), h("th", { scope: "col" }, "ต้องได้"))),
        h("tbody", {}, p.examples.map(e => h("tr", {}, h("td", {}, `${fn}(${e.args})`), h("td", {}, e.want))))))),
    h("div", {}, field.el, h("div", { className: "acts" }, check, reset, review, giveUp), result));
  work.prepend(klao.el);
  klao.say(p.coach, true);
  // One gentle nudge if nothing has been checked for a while.
  clearTimeout(nudge);
  nudge = setTimeout(() => {
    if (work.isConnected && !passed && !attempts.length && !document.hidden) klao.say({ mood: "stare", head: "ยังอยู่ไหม bro", text: "ติดตรงไหนกดขอใบ้ได้นะ หรือเขียนเท่าที่คิดออกแล้วกดตรวจดูก่อนก็ได้ ผิดไม่เสียอะไร" });
  }, 150000);
}
let nudge;

function refreshCounts(grit) {
  document.querySelectorAll(".modes .count").forEach((el, i) => { el.textContent = `${Math.min(done(grit)[S.modes[i]] || 0, S.goal)}/${S.goal}`; });
}

function debounce(f, ms) {
  let t;
  return (...a) => { clearTimeout(t); t = setTimeout(() => f(...a), ms); };
}

// ---------- interview ----------
const clock = s => `${Math.floor(s / 60)}:${String(s % 60).padStart(2, "0")}`;

function daysTo(date) {
  const [y, m, d] = date.split("-").map(Number), now = new Date();
  return Math.round((Date.UTC(y, m - 1, d) - Date.UTC(now.getFullYear(), now.getMonth(), now.getDate())) / 864e5);
}

function interviewPage() {
  document.documentElement.style.setProperty("--u", COLOURS[800]);
  const I = S.interview, round = I.rounds.find(r => r.id === S.progress.round), days = round && daysTo(round.date);
  main.replaceChildren(h("div", { className: "plain" },
    h("section", {}, h("h1", {}, "ห้องสัมภาษณ์ IT ลาดกระบัง"),
      h("p", {}, round ? "รอบที่สมัคร" : "สมัครรอบไหนไว้ เลือกก่อน แล้วจะนับวันให้"),
      h("div", { className: "rounds" }, I.rounds.map(r => h("button", { className: "btn", type: "button", "aria-pressed": String(r === round), onclick: () => { S.progress.round = r.id; keep("round", r.id); interviewPage(); } }, `${r.name} สัมภาษณ์ ${r.thai}`))),
      round && h("p", { className: "left" }, days > 0 ? `อีก ${days} วัน` : days === 0 ? "วันนี้แล้ว" : "ผ่านไปแล้ว"),
      round && h("p", {}, round.note)),
    h("section", {}, h("h2", {}, "กรรมการดูอะไร"),
      h("ul", {}, Object.values(I.criteria).map(c => h("li", {}, c))),
      h("p", { className: "small soft" }, "เกณฑ์สี่ข้อนี้มาจาก", I.sources.flatMap((s, i) => [i ? " และ " : "", h("a", { href: s.url, target: "_blank", rel: "noopener noreferrer" }, s.name)]), " ในประกาศไม่ได้พูดถึงการสอบเขียน code สด คำถามในหน้านี้แต่งขึ้นตามเกณฑ์ ไม่ใช่ข้อสอบเก่า วันและเวลาให้เช็กกับเว็บคณะอีกครั้งก่อนไป"),
      h("div", { className: "acts" }, h("button", { className: "btn main", type: "button", onclick: () => mock() }, "เริ่มซ้อม 6 คำถาม"),
        S.progress.mocks > 0 && h("span", { className: "soft" }, `ซ้อมครบไปแล้ว ${S.progress.mocks} รอบ`))),
    highlightSheet(),
    h("section", { className: "bank" }, h("h2", {}, "ซ้อมทีละคำถาม"), Object.entries(I.criteria).map(([k, name]) => [h("h3", {}, name),
      [...(k === "self" ? [I.intro] : []), ...I.questions.filter(q => q.area === k)].map(q => h("button", { type: "button", onclick: () => mock([q]) }, q.q))]))));
}

function highlightSheet() {
  const box = h("section"), names = ["ชิ้นที่หนึ่ง", "ชิ้นที่สอง", "ชิ้นที่สาม"];
  const save = debounce(() => keep("highlights", S.progress.highlights), 700);
  let which = 0;
  const draw = () => {
    const mine = S.progress.highlights[which];
    box.replaceChildren(h("h2", {}, "ผลงานเด่นสามชิ้น"),
      h("p", {}, "ประกาศให้เลือกผลงานเด่นสามรายการ และให้คะแนนจากว่าเข้าใจงานและมีส่วนร่วมแค่ไหน เขียนสั้นๆ ด้วยคำของตัวเอง เขียนไม่ออกตรงไหนคือตรงที่ต้องกลับไปดู"),
      h("div", { className: "pick", role: "group", "aria-label": "ผลงาน", style: "width:fit-content" }, names.map((n, i) => h("button", { type: "button", "aria-pressed": String(i === which), onclick: () => { which = i; draw(); } }, mine && S.progress.highlights[i].name || n))),
      h("div", { className: "fields" }, S.interview.fields.map(([key, name, tip]) => {
        const id = "f-" + key, change = e => { mine[key] = e.target.value; save(); };
        return h("div", {}, h("label", { htmlFor: id }, name, h("span", { className: "soft small" }, tip)),
          key === "name" ? h("input", { type: "text", id, value: mine[key] || "", oninput: change }) : h("textarea", { className: "note", id, value: mine[key] || "", oninput: change }));
      })));
  };
  draw();
  return box;
}

const shuffle = a => a.map(x => [Math.random(), x]).sort((x, y) => x[0] - y[0]).map(x => x[1]);

async function mock(only) {
  const I = S.interview, one = area => shuffle(I.questions.filter(q => q.area === area))[0];
  const list = only || [I.intro, one("work"), one("role"), { code: true, area: "tech", secs: 120, q: "อ่าน code นี้แล้วอธิบายว่าทำอะไร ทีละบรรทัด", why: "ดูว่าอ่าน code ของคนอื่นออก และเรียบเรียงให้คนฟังตามทันได้",
    points: ["บอกภาพรวมก่อนลงรายละเอียด", "บอกว่าตัวแปรแต่ละตัวมีไว้ทำไม", "ยกตัวอย่างค่าเข้าและค่าออกหนึ่งคู่", "พูดถึงกรณีพิเศษ เช่น ข้อมูลว่าง"] }, one("tech"), one("self")];
  const log = [];
  let i = 0;

  const step = async () => {
    leave && leave();
    const q = list[i], start = Date.now(), notes = h("textarea", { className: "note", id: "notes", placeholder: "จดประเด็นที่พูดไป ไม่ต้องเต็มประโยค" });
    let given = null;
    if (q.code) {
      try { given = await api("explain"); } catch (e) { toast(e.message); return; }
    }
    const time = h("p", { className: "clock", role: "timer" }), below = h("div", { className: "stage" });
    const secs = () => Math.floor((Date.now() - start) / 1000);
    const tick = () => { time.textContent = `${clock(secs())} จาก ${clock(q.secs)}`; time.classList.toggle("over", secs() > q.secs); };
    const timer = setInterval(tick, 500);
    leave = () => { clearInterval(timer); leave = null; };
    tick();
    const spoke = h("button", { className: "btn main", type: "button", onclick: () => {
      const used = secs(), ticked = new Set();
      leave && leave();
      spoke.remove();
      const finish = () => {
        log.push({ q: q.q, area: I.criteria[q.area], used, secs: q.secs, notes: notes.value, hit: q.points.filter((_, k) => ticked.has(k)), miss: q.points.filter((_, k) => !ticked.has(k)), code: given && given.code[lang] });
        i++;
        i < list.length ? step() : summary();
      };
      below.replaceChildren(
        given && h("div", {}, h("h3", {}, "สิ่งที่ code นี้ทำ"), h("p", {}, given.title + ": " + given.story.replace("{fn}", given.fn[lang])), h("ul", {}, given.rules.map(r => h("li", {}, r))), h("p", { style: "margin-top:10px" }, given.think)),
        h("div", {}, h("h3", {}, "กรรมการถามเพราะอะไร"), h("p", {}, q.why)),
        h("div", {}, h("h3", {}, "ติ๊กเฉพาะข้อที่พูดออกไปจริง"), h("div", { className: "ticks" }, q.points.map((p, k) => h("label", {}, h("input", { type: "checkbox", onchange: e => e.target.checked ? ticked.add(k) : ticked.delete(k) }), p)))),
        h("div", { className: "acts" }, h("button", { className: "btn main", type: "button", onclick: finish }, i + 1 < list.length ? "คำถามถัดไป" : "ดูสรุป"),
          h("button", { className: "btn", type: "button", onclick: step }, "ตอบข้อนี้ใหม่")));
    } }, "พูดจบแล้ว");
    const klao = coachBox();
    main.replaceChildren(h("div", { className: "stage" },
      h("p", { className: "soft" }, list.length > 1 ? `คำถาม ${i + 1} จาก ${list.length}: ${I.criteria[q.area]}` : I.criteria[q.area]),
      klao.el, given && viewer(given.code[lang], lang), time, notes,
      h("div", { className: "acts" }, spoke, h("button", { className: "btn quiet", type: "button", onclick: () => { leave && leave(); interviewPage(); } }, "ออกจากการซ้อม")), below));
    klao.say({ mood: "idle", head: q.q, text: "พูดตอบออกเสียงเหมือนนั่งอยู่ต่อหน้ากรรมการจริงๆ จบแล้วค่อยกด" + (i ? "" : "\nห้องนี้เราเก็บมีมไว้ก่อน ฝึกพูดสุภาพแบบวันจริงกัน") }, true);
    scrollTo(0, 0);
  };

  const summary = () => {
    if (!only) { S.progress.mocks++; keep("mocks", 1); }
    const missed = log.flatMap(x => x.miss), long = log.filter(x => x.used > x.secs), klao = coachBox(), all = missed.length + log.flatMap(x => x.hit).length;
    const text = "ช่วยเป็นกรรมการสัมภาษณ์ IT ลาดกระบัง ถามต่อจากคำตอบของฉัน แล้วบอกตรงๆ ว่าตรงไหนยังอ่อน\n\n" + log.map((x, k) =>
      `${k + 1}. ${x.q}\n   ใช้เวลา ${clock(x.used)} (ควรราว ${clock(x.secs)})\n   ที่พูดไป: ${x.notes || "ไม่ได้จด"}\n   ยังไม่ได้พูด: ${x.miss.join(" / ") || "ครบ"}${x.code ? "\n   code ที่อธิบาย:\n" + x.code : ""}`).join("\n\n");
    main.replaceChildren(h("div", { className: "plain" },
      h("section", {}, h("h1", {}, `พูดถึงแล้ว ${all - missed.length} จาก ${all} ประเด็น`), klao.el),
      h("section", {}, log.map(x => h("div", { style: "margin-top:18px" }, h("h3", {}, x.q), h("p", { className: "soft small" }, `ใช้ ${clock(x.used)} จาก ${clock(x.secs)}`),
        x.miss.length ? h("ul", {}, x.miss.map(m => h("li", {}, m))) : h("p", {}, "ครบแล้ว")))),
      h("div", { className: "acts" }, h("button", { className: "btn main", type: "button", onclick: () => copy(text, "คัดลอกแล้ว ไปวางในแชตกับเกลาได้เลย") }, "คัดลอกให้เกลาถามต่อ"),
        h("button", { className: "btn", type: "button", onclick: () => mock(only) }, "ซ้อมอีกรอบ"), h("button", { className: "btn", type: "button", onclick: interviewPage }, "กลับห้องสัมภาษณ์"))));
    const slow = long.length ? `มี ${long.length} คำถามที่พูดเกินเวลา ลองเหลือเรื่องเดียวต่อหนึ่งคำตอบ` : "";
    klao.say(!missed.length ? { mood: "wow", badge: "!!", head: "ครบทุกประเด็นเลย bro", text: slow || "รอบหน้าลองพูดโดยไม่จดอะไรเลยดู" }
      : missed.length <= all / 2 ? { mood: "happy", badge: "!", head: "โครงดีแล้ว", text: "เก็บประเด็นที่ขาดข้างล่างไปเติม แล้วซ้อมคำถามเดิมอีกรอบ " + slow }
      : { mood: "think", badge: "?!", head: "ยังตอบสั้นไป", text: "ไม่ต้องจำคำตอบทั้งประโยค จำแค่สามประเด็นต่อคำถามก็พอ แล้วเล่าจากเรื่องจริงของตัวเอง " + slow }, true);
    scrollTo(0, 0);
  };
  step();
}

// ---------- free bench ----------
const BENCH = { py: 'name = "world"\nprint("hello " + name)\n', js: 'const name = "world";\nconsole.log("hello " + name);\n', cs: 'string name = "world";\nConsole.WriteLine("hello " + name);\n', lua: 'local name = "world"\nprint("hello " .. name)\n' };

function benchPage() {
  document.documentElement.style.setProperty("--u", COLOURS[400]);
  const slot = "bench/" + lang, l = lang;
  const save = debounce(text => { S.progress.drafts[slot] = text; keep("draft", { id: "bench", lang: l, text }); }, 700);
  const ed = editor(drafts[slot] ?? S.progress.drafts[slot] ?? BENCH[lang], lang, "ช่องเขียน code", t => { drafts[slot] = t; save(t); term.stale(); }, () => term.start());
  const term = terminal(ed, l, "รัน");
  main.replaceChildren(h("div", { className: "head" }, h("div", {}, h("h1", {}, "โต๊ะว่าง"), h("p", { className: "soft" }, "เขียนอะไรก็ได้แล้วรันดู ไม่มีโจทย์ ไม่มีคะแนน")), langPicker(benchPage)),
    h("p", { className: "soft small" }, "รับค่าที่คนพิมพ์ได้ด้วย ", h("code", {}, { py: "input()", js: "prompt()", cs: "Console.ReadLine()", lua: "ask()" }[l]), lang === "cs" && " (C# ในเครื่องนี้เป็นเวอร์ชัน 5)"),
    h("div", { className: "bench-two" }, h("div", { className: "fields" }, ed.el, !TOUCH && h("span", { className: "soft small" }, "กด Ctrl + Enter เพื่อรันได้เลย")), term.el));
}

// ---------- other devices ----------
const phone = (document.querySelector("meta[name=phone]") || {}).content || "";  // where the phone version lives
function installer() {
  if (!WEB || WEB.installed) return null;
  if (WEB.canInstall) return h("button", { className: "btn main", type: "button", onclick: () => WEB.install() }, "ติดตั้งขัดเกลาไว้ในเครื่อง");
  return h("p", {}, WEB.apple ? "เปิดหน้านี้ใน Safari กดปุ่มแชร์ แล้วเลือก “เพิ่มไปยังหน้าจอโฮม”" : TOUCH ? "เปิดเมนูของเบราว์เซอร์ แล้วเลือก “ติดตั้งแอป” หรือ “เพิ่มไปยังหน้าจอหลัก”"
    : "ใน Chrome หรือ Edge กดไอคอนติดตั้งท้ายช่องที่อยู่เว็บ ส่วนเบราว์เซอร์ที่ไม่มีไอคอนนี้ เปิดลิงก์เดิมตอนไม่มีเน็ตได้เหมือนกัน");
}

function devicesPage() {
  document.documentElement.style.setProperty("--u", "#1d5784");
  const box = h("textarea", { className: "note mono", rows: 4, spellcheck: false, "aria-label": "ข้อความความคืบหน้าจากอีกเครื่อง", placeholder: "วางข้อความที่ก๊อบมาตรงนี้" });
  const file = h("input", { type: "file", accept: ".txt,.json,text/plain", hidden: true, onchange: async () => { if (file.files[0]) await join(await file.files[0].text(), pick); file.value = ""; } });
  const named = () => new File([bundle], `khatklao-${new Date().toLocaleDateString("sv")}.txt`, { type: "text/plain" });
  let bundle = "";
  const join = (text, button) => busy(button, async () => {
    const got = await api("unpack", { text });
    S = await api("state");
    rail();
    box.value = "";
    const more = [got.lessons && `${got.lessons} ด่าน`, got.steps && `โปรเจกต์ ${got.steps} ขั้น`].filter(Boolean).join(" กับ");
    toast(more ? `รวมแล้ว ได้เพิ่ม ${more}` : "รวมแล้ว เครื่องนี้มีด่านครบอยู่แล้ว");
  });
  const send = h("button", { className: "btn main", type: "button", onclick: () => busy(send, async () => {
    const f = named();
    if (TOUCH && navigator.canShare && navigator.canShare({ files: [f] })) { try { await navigator.share({ files: [f] }); } catch (e) { if (e.name !== "AbortError") throw Error("แชร์ไม่ได้ ลองปุ่มคัดลอกแทนนะ"); } return; }
    const a = h("a", { href: URL.createObjectURL(f), download: f.name });
    a.click();
    setTimeout(() => URL.revokeObjectURL(a.href), 10000);
    toast("บันทึกไฟล์แล้ว ส่งไปอีกเครื่องได้เลย");
  }) }, TOUCH ? "ส่งไฟล์ไปอีกเครื่อง" : "บันทึกเป็นไฟล์");
  const copyIt = h("button", { className: "btn", type: "button", onclick: () => copy(bundle, "คัดลอกแล้ว ไปวางในอีกเครื่องได้เลย") }, "คัดลอกเป็นข้อความ");
  const pick = h("button", { className: "btn main", type: "button", onclick: () => file.click() }, "เลือกไฟล์");
  const paste = h("button", { className: "btn", type: "button", onclick: () => box.value.trim() ? join(box.value, paste) : toast("วางข้อความในช่องก่อนนะ") }, "รวมจากข้อความ");
  send.disabled = copyIt.disabled = true;  // the text is fetched first, because phones only share right after a tap
  api("pack").then(r => { bundle = r.text; send.disabled = copyIt.disabled = false; }).catch(e => toast(e.message));
  const spot = h("div", {}), fill = () => spot.replaceChildren(...[installer()].filter(Boolean));
  fill();
  WEB && addEventListener("installable", function again() { if (spot.isConnected) fill(); else removeEventListener("installable", again); });
  const ready = h("p", { className: "tip", "aria-live": "polite" }, "กำลังเก็บของลงเครื่องให้เล่นแบบไม่มีเน็ต…");
  WEB && WEB.kept.then(ok => { ready.textContent = ok ? "✓ เก็บลงเครื่องครบแล้ว ปิดเน็ตเล่นได้เลย" : "เบราว์เซอร์นี้เก็บไว้เล่นแบบไม่มีเน็ตไม่ได้ ลองเปิดใน Chrome, Edge หรือ Safari"; });
  main.replaceChildren(h("div", { className: "head" }, h("div", {}, h("h1", {}, "เล่นเครื่องอื่น"), h("p", { className: "soft" }, "ความคืบหน้าเก็บอยู่ในเครื่องใครเครื่องมัน ไม่มีบัญชีและไม่ส่งไปที่ไหน"))),
    h("div", { className: "devices" },
      !WEB && phone && h("section", {}, h("h2", {}, "เล่นบนมือถือหรือคอมเครื่องอื่น"),
        h("p", {}, "มือถือให้สแกน คอมให้เปิดลิงก์ แล้วติดตั้งไว้ในเครื่อง เปิดตอนมีเน็ตแค่ครั้งแรก หลังจากนั้นเล่นแบบไม่มีเน็ตได้เลย"),
        h("img", { className: "qr", src: "qr.svg", alt: "QR ไปหน้าเว็บของขัดเกลา" }),
        h("p", { className: "acts" }, h("a", { href: phone, target: "_blank", rel: "noopener" }, phone.replace("https://", "")), h("button", { className: "btn quiet", type: "button", onclick: () => copy(phone, "คัดลอกลิงก์แล้ว") }, "คัดลอกลิงก์")),
        h("p", { className: "soft small" }, "บนเว็บมี Python, JavaScript และ Luau ส่วน C# เล่นได้ในโปรแกรมบนคอมเครื่องนี้")),
      WEB && ready,
      WEB && !WEB.installed && h("section", {}, h("h2", {}, "ลงเป็นแอป"),
        h("p", {}, WEB.apple ? "ลงก่อนเริ่มเล่นนะ เพราะ iPhone เก็บความคืบหน้าใน Safari กับในแอปแยกกัน" : TOUCH ? "เปิดจากหน้าจอโฮมได้เลย เล่นได้ตอนไม่มีเน็ตด้วย" : "ได้ไอคอนกับหน้าต่างของตัวเอง เปิดเล่นได้เลยไม่ต้องพิมพ์ลิงก์"), spot),
      h("section", {}, h("h2", {}, "ส่งความคืบหน้าออกไป"), h("p", {}, "ด่านที่ผ่าน โปรเจกต์ และเรื่องเล่าผลงานจะอยู่ในไฟล์นี้ เก็บไว้เป็นตัวสำรองก็ได้"), h("div", { className: "acts" }, send, copyIt)),
      h("section", {}, h("h2", {}, "รับจากอีกเครื่อง"), h("p", {}, "ระบบจะรวมสองเครื่องเข้าด้วยกัน ด่านที่ผ่านในเครื่องนี้ไม่หาย"), h("div", { className: "acts" }, pick, file), box, h("div", { className: "acts" }, paste))));
}

// ---------- start ----------
let visit = 0;  // an answer that comes after the learner went somewhere else is thrown away
function route() {
  visit++;
  leave && leave();
  clearTimeout(nudge);
  if ("speechSynthesis" in window) speechSynthesis.cancel();
  const here = location.hash.slice(1);
  rail();
  document.body.classList.remove("playing");
  if (here === "path") pathPage();
  else if (/^(go|jump)\//.test(here)) lessonPage(here.split("/")[1], here.startsWith("jump"));
  else if (/^build\/\d+$/.test(here)) buildPage(Number(here.split("/")[1]));
  else if (here === "interview") interviewPage();
  else if (here === "bench") benchPage();
  else if (here === "devices") devicesPage();
  else if (S.levels.some(l => String(l.grit) === here)) levelPage(Number(here));
  else { location.replace("#path"); return; }
  scrollTo(0, 0);
}

(async () => {
  try { S = await api("state"); } catch (e) { main.replaceChildren(h("p", {}, e.message)); return; }
  thaiVoice(); // browsers load their voices only after the first time they are asked
  lang = S.runtimes[S.progress.lang] ? S.progress.lang : "py";
  addEventListener("hashchange", route);
  route();
})();
