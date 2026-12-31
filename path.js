"use strict";
// ---------- the path from 0 to 100 ----------
// Loaded before app.js and uses its helpers (h, api, paint, editor, coachBox ...) once the page has started.

// Each unit is a sanding disc: [how fine the grain is, colour]. It starts rough and ends smooth.
const DISCS = [[60, "#8a3427"], [80, "#7d5310"], [110, "#5d5a14"], [150, "#2f6b3c"], [220, "#13646a"], [320, "#1d5784"], [500, "#2b4e98"], [800, "#5c3d96"], [1200, "#7b2f68"], [2000, "#30383a"]];
const YES = ["ทำถึง!", "จึ้งมาก", "โฮ่งมาก", "ชีเสิร์ฟ", "W เลย", "เริ่ดๆ", "no cap ถูกเป๊ะ", "ใช่เลย bro", "นั่นแหละ", "แม่นอยู่"];
const NO = ["วอดส์ ไม่ใช่อันนี้", "โดนตัวหลอกตีเก๊ซะแล้ว", "บ้งได้ ไม่เป็นไร", "พลาดได้ อย่าเพิ่งนอยด์", "เกือบแล้ว", "ใกล้แล้ว bro"];
const HOLD_ON = ["ใจเย็น อย่าเพิ่งสลิ้งแตก", "คอร์ติซอลพุ่งแล้ว ดื่มน้ำก่อน", "อย่าเพิ่ง crash out ค่อยๆ ไล่ดู"];
const any = list => list[Math.floor(Math.random() * list.length)];

const inline = text => text.split("`").map((t, i) => i % 2 ? h("code", {}, t) : t);
const allLessons = () => S.path.flatMap(u => u.lessons);
const knowledge = () => Math.round(S.progress.path.done.length / allLessons().length * 100);

const PIXELS = {
  check: [".......#", "......##", "#....##.", "##..##..", ".####...", "..##...."],
  prompt: ["#.......", ".#......", "..#.....", ".#......", "#...####"],
  flag: ["##......", "#####...", "#######.", "#####...", "##......", "#.......", "#.......", "#......."],
};
const pixel = name => {
  const el = h("span", { className: "pixel" });
  el.innerHTML = `<svg viewBox="0 0 8 ${PIXELS[name].length}" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${dots(0, 0, PIXELS[name], 1)}"/></svg>`;
  return el;
};
const HOLES = `<svg class="holes" viewBox="0 0 100 100" aria-hidden="true">${[...Array(8)].map((_, i) => `<circle cx="${50 + 36 * Math.cos(i * Math.PI / 4 + .39)}" cy="${50 + 36 * Math.sin(i * Math.PI / 4 + .39)}" r="5"/>`).join("")}</svg>`;

function pathPage() {
  const lessons = allLessons(), done = new Set(S.progress.path.done), next = lessons.find(l => !done.has(l.id));
  const now = next ? S.path.findIndex(u => u.lessons.includes(next)) : S.path.length;
  document.documentElement.style.setProperty("--u", DISCS[Math.min(now, 9)][1]);
  const round = S.interview.rounds.find(r => r.id === S.progress.round), days = round ? daysTo(round.date) : 0, left = lessons.length - done.size;
  const know = knowledge(), pace = Math.ceil(left / days);
  let k = 0;
  const x = at => Math.round(48 * (1 - Math.cos(at * Math.PI / 3)));  // the trail winds from side to side
  const built = S.progress.path.built, made = S.path.filter((u, n) => (built[n + 1] || 0) >= u.project.steps).length;

  // The last stop of a unit is a screen, not a disc: a whole program that answers back.
  function toolStop(u, unit) {
    const open = done.has(u.lessons.at(-1).id), step = built[unit] || 0, full = step >= u.project.steps;
    const inside = [h("span", { className: "disc monitor" }, pixel(full ? "check" : "prompt")), h("span", { className: "name" }, h("b", {}, `สร้าง${u.project.name}`),
      h("small", {}, !open ? "ผ่านด่านท้ายบทก่อน" : full ? "เสร็จแล้ว เข้าไปเล่นหรือแก้ต่อได้" : step ? `ทำไป ${step} จาก ${u.project.steps} ขั้น` : u.project.goal))];
    return h("li", { className: `stop tool ${!open ? "locked" : full ? "done" : "open"}`, style: `--x:${x(k++)}px` },
      open ? h("a", { className: "step", href: "#build/" + unit }, inside) : h("span", { className: "step" }, inside));
  }

  main.replaceChildren(h("div", { className: "way-page" },
    h("header", { className: "know" },
      h("div", { className: "head" }, h("div", {}, h("h1", {}, "ความรู้ ", h("span", { className: "big" }, String(know)), " จาก 100"),
        h("p", { className: "soft" }, S.streak > 1 ? `เล่นติดกันมา ${S.streak} วันแล้ว` : S.streak ? "นับเป็นวันแรกแล้ว มาทุกวันให้ติดกันนะ" : "เริ่มจากไม่รู้อะไรเลยได้ ไม่ต้องเตรียมอะไรมา"),
        made > 0 && h("p", { className: "soft" }, `สร้างโปรแกรมเสร็จแล้ว ${made} จาก ${S.path.length} ตัว`)), langPicker(pathPage)),
      WEB && !WEB.installed && h("p", { className: "tip" }, WEB.apple ? "ลงเป็นแอปก่อนเริ่มเล่น จะได้ไม่ต้องย้ายความคืบหน้าทีหลัง " : "ลงเป็นแอปได้นะ เล่นได้ตอนไม่มีเน็ตด้วย ", h("a", { href: "#devices" }, "ดูวิธีติดตั้ง")),
      sandbar(know / 100, now),
      days > 0 && left > 0 && h("p", {}, `เหลือ ${left} ด่าน กับอีก ${days} วันก่อนสัมภาษณ์ วันละ ${pace} ด่าน${pace <= 7 ? "ก็ทันสบาย" : "ถึงจะครบ"}`),
      h("div", { className: "acts" }, h("a", { className: "btn main", href: next ? "#go/" + next.id : "#go/review" }, next ? (done.size ? `เล่นต่อ: ${next.title}` : "เริ่มด่านแรก") : "ทบทวนกันหน่อย"),
        next && done.size > 0 && h("a", { className: "btn", href: "#go/review" }, S.progress.path.missed.length ? `ทบทวนที่เคยพลาด ${S.progress.path.missed.length} ข้อ` : "ทบทวน"))),
    S.path.map((u, n) => {
      const [grit, colour] = DISCS[n], cleared = u.lessons.every(l => done.has(l.id)), paper = n === now ? grain(grit, 0, colour) : "none";
      return h("section", { className: "unit" + (n > now ? " far" : ""), style: `--u:${colour};--grain:${paper}`, "aria-label": `บทที่ ${n + 1}` },
        h("div", { className: "sign" }, h("div", {}, h("h2", {}, `บทที่ ${n + 1} ${u.name}`), h("p", {}, u.goal)),
          cleared && u.practice.map(g => h("a", { className: "btn", href: "#" + g }, `ลองโจทย์เบอร์ ${g}`)),
          n > now && h("a", { className: "btn", href: "#jump/" + S.path[n - 1].lessons.at(-1).id }, "สอบข้ามมาบทนี้")),
        h("ol", { className: "trail" }, u.lessons.map((l, i) => {
          const here = x(k), there = x(k + 1);
          k++;
          const state = done.has(l.id) ? "done" : l === next ? "now" : "locked";
          const inside = [h("span", { className: "disc" }, state === "done" ? pixel("check") : l.boss ? pixel("flag") : h("b", {}, String(i + 1))),
            h("span", { className: "name" }, h("b", {}, l.title), state === "now" && h("small", {}, "ต่อตรงนี้เลย"))];
          inside[0].insertAdjacentHTML("afterbegin", HOLES);
          const row = h("li", { className: `stop ${state}${l.boss ? " boss" : ""}`, style: `--x:${here}px` },
            state === "locked" ? h("span", { className: "step", title: "ผ่านด่านก่อนหน้าก่อนนะ" }, inside) : h("a", { className: "step", href: "#go/" + l.id, "aria-label": `${l.title}${state === "done" ? " ผ่านแล้ว เล่นซ้ำได้" : ""}` }, inside));
          row.insertAdjacentHTML("afterbegin", `<svg class="rope" width="220" height="124" aria-hidden="true"><path d="M${50 + here} 50C${50 + here} 100 ${50 + there} 100 ${50 + there} 170" fill="none"/></svg>`);
          if (state === "now") {
            const me = h("span", { className: "klao" });
            me.innerHTML = KLAO; row.dataset.mood = done.size ? "happy" : "idle";
            row.append(me);
          }
          return row;
        }), toolStop(u, n + 1)));
    })));
  const spot = document.querySelector(".stop.now");
  if (spot && done.size > 2) setTimeout(() => spot.scrollIntoView({ block: "center" }));
}

// Sandpaper being rubbed smooth from the left.
function sandbar(ratio, unit) {
  const [grit, colour] = DISCS[Math.min(unit ?? 0, 9)], fill = h("i", { style: `width:${ratio * 100}%` });
  const el = h("div", { className: "sandbar", role: "progressbar", "aria-valuemin": 0, "aria-valuemax": 100, "aria-valuenow": Math.round(ratio * 100), "aria-label": "ความคืบหน้า", style: `--u:${colour};background-image:${grain(grit, 0, colour)}` }, fill);
  el.move = r => { fill.style.width = `${r * 100}%`; el.setAttribute("aria-valuenow", Math.round(r * 100)); };
  return el;
}

// ---------- playing one lesson ----------
const tidy = t => t.trim().split("\n").map(l => /^(true|false)$/i.test(l.trim()) ? l.trim().toLowerCase() : l.trim()).join("\n");
const codeText = (code, tag = "span") => { const el = h(tag, { className: "bitcode" }); paint(el, code, lang, ""); return el; };

async function lessonPage(id, jump) {
  document.body.classList.add("playing");
  main.replaceChildren(h("p", { className: "soft" }, "กำลังเปิดด่าน…"));
  const mine = visit;
  let L;
  try { L = await api(id === "review" ? "review" : "lesson", { id, lang, jump }); } catch (e) {
    if (mine !== visit) return;
    main.replaceChildren(h("div", { className: "play" }, h("p", {}, e.message), h("a", { className: "btn main", href: "#path" }, "กลับไปแผนที่")));
    return;
  }
  if (mine !== visit) return;
  const unit = L.unit ? L.unit - 1 : 0, asked = L.items.filter(i => i.kind !== "say").length, queue = [...L.items];
  document.documentElement.style.setProperty("--u", DISCS[unit][1]);
  const missed = new Set(), cleared = new Set(), bar = sandbar(0, unit);
  let passed = 0, run = 0, slips = 0, mistakes = 0, now = null, phase = "ask", opened = false;

  const box = h("div", { className: "card" }), said = h("div", { className: "said-back", "aria-live": "polite" });
  const go = h("button", { className: "btn main", type: "button", onclick: () => press() }), extra = h("div", { className: "extra" });
  const foot = h("footer", { className: "foot" }, h("div", { className: "foot-in" }, said, h("div", { className: "acts" }, extra, go)));
  main.replaceChildren(h("div", { className: "play" },
    h("header", { className: "play-top" }, h("a", { className: "btn quiet", href: "#path" }, "ออก"), bar, h("span", { className: "soft small" }, LANGS[lang]), soundButton()), box), foot);

  const keys = e => {
    if (e.key === "Enter" && !e.ctrlKey && !e.metaKey && e.target.tagName !== "TEXTAREA" && e.target !== go && e.target.tagName !== "A") {
      if (e.target.tagName === "BUTTON" && e.target.getAttribute("aria-pressed") !== "true") return;
      e.preventDefault();
      if (!go.disabled) go.click();
    }
    if (/^[1-9]$/.test(e.key) && phase === "ask" && !/TEXTAREA|INPUT/.test(e.target.tagName)) box.querySelectorAll(".option")[e.key - 1]?.click();
  };
  addEventListener("keydown", keys);
  leave = () => { removeEventListener("keydown", keys); document.body.classList.remove("playing"); leave = null; };

  const ready = yes => { go.disabled = !yes; };

  function show() {
    now = queue[0];
    if (!now) return finish();
    phase = "ask";
    foot.className = "foot";
    said.replaceChildren(); extra.replaceChildren();
    const klao = coachBox(), again = missed.has(now.id), big = !opened && (jump || L.boss);
    opened = true;
    now.ui = KINDS[now.kind](now, { ready, klao, extra, press: () => press() });
    box.replaceChildren(klao.el, now.ui.el);
    klao.say({ mood: big ? "lockin" : again ? "think" : "idle", head: now.kind === "say" ? now.head : now.q,
      text: [big && (jump ? "สอบข้ามบท เช็คเกลียวกันหน่อย ล็อกอินได้" : "ด่านท้ายบท เช็คเกลียวกันหน่อย ล็อกอินได้"), now.kind === "say" ? now.text : again && "ข้อนี้มาแก้มือกัน"].filter(Boolean).join("\n") }, !big);
    now.klao = klao;
    go.textContent = { say: "เข้าใจแล้ว ไปต่อ", match: "จับให้ครบทุกคู่" }[now.kind] || "ตรวจ";
    ready(now.kind === "say" || now.ui.open);
    scrollTo(0, 0);
    if (now.ui.focus && matchMedia("(pointer: fine)").matches) now.ui.focus();
  }

  async function press() {
    if (go.disabled) return;
    if (phase === "next" || now.kind === "say") { queue.shift(); return show(); }
    let r;
    const item = now;
    if (item.ui.ask) {
      const label = go.textContent;
      go.disabled = true; go.textContent = "กำลังรัน…";
      try { r = await item.ui.ask(); } catch (e) { toast(e.message); return; } finally { go.disabled = false; go.textContent = label; }
      if (now !== item || !box.isConnected) return;
    } else r = item.ui.check();
    if (r.ok) right(r); else wrong(r);
  }

  function answer(kind, [mood, head, caption], ...body) {
    foot.className = "foot " + kind;
    said.replaceChildren(h("b", {}, head), ...body.filter(Boolean));
    now.klao.pose(mood, { caption });
  }
  const why = text => text && h("p", {}, inline(text));

  function right(r) {
    const first = !missed.has(now.id) && !r.slips, back = missed.has(now.id);
    slips = 0;
    run = first ? run + 1 : 0;
    if (first) cleared.add(now.id);
    passed++;
    bar.move(passed / asked);
    now.ui.lock && now.ui.lock(true);
    answer("yes", run === 7 ? ["sixseven", "ถูกรวด 7 ข้อ หก เจ็ดดด"] : run && run % 5 === 0 ? ["aura", `ถูกรวด ${run} ข้อ ออร่า +${run * 1000}`, `aura +${run * 1000}`]
      : back ? ["calm", "แก้มือสำเร็จ คอร์ติซอลลงได้"] : [run >= 3 ? "wow" : "happy", any(YES)], why(now.why));
    phase = "next"; extra.replaceChildren(); go.textContent = "ไปต่อ"; ready(true);
    go.focus({ preventScroll: true });
  }

  function wrong(r) {
    run = 0; mistakes++; slips++;
    missed.add(now.id); cleared.delete(now.id);
    if (jump && mistakes > 2) return failed();
    const tense = slips >= 3 && "stress";
    if (r.stay) return answer("no", [tense || r.mood || "oops", r.head], ...r.body, tense && h("p", { className: "small" }, any(HOLD_ON)));  // written code can be corrected on the spot
    now.ui.lock && now.ui.lock(false);
    queue.push({ ...now });
    answer("no", [tense || "oops", r.head || any(tense ? HOLD_ON : NO)], r.shows, why(now.why), h("p", { className: "small" }, "เดี๋ยวข้อนี้วนกลับมาให้แก้มือ"));
    phase = "next"; extra.replaceChildren(); go.textContent = "ไปต่อ"; ready(true);
    go.focus({ preventScroll: true });
  }

  function ending(mood, badge, head, text, ...buttons) {
    const klao = coachBox();
    leave && leave();
    document.body.classList.add("playing");
    foot.remove();
    main.replaceChildren(h("div", { className: "play end" }, klao.el, sandbar(knowledge() / 100, unit), h("p", { className: "score" }, `ความรู้ ${knowledge()} จาก 100`), h("div", { className: "acts" }, buttons)));
    klao.say({ mood, badge, head, text });
    klao.el.querySelector(".bubble").tabIndex = -1;
    scrollTo(0, 0);
    main.querySelector(".btn.main").focus({ preventScroll: true });
  }

  const link = (label, href, isMain) => h("a", { className: "btn" + (isMain ? " main" : ""), href, onclick: e => { if (location.hash === href) { e.preventDefault(); route(); } } }, label);

  function failed() {
    ending("cooked", "?!", "รอบนี้ cooked ไปก่อน", "พลาดเกินสองข้อแล้ว ไม่เป็นไรเลย เรียนไล่จากที่ค้างไว้ดีกว่า แน่นกว่าด้วย หรือจะลองสอบอีกทีก็ได้", link("กลับไปแผนที่", "#path", true), link("ลองสอบอีกที", "#jump/" + id));
  }

  async function finish() {
    const before = knowledge();
    let r;
    try { r = await api("finish", { id, jump, missed: [...missed], cleared: [...cleared] }); } catch (e) {
      toast(e.message); // the answers stay in memory, so pressing again is enough
      foot.className = "foot"; go.textContent = "บันทึกอีกครั้ง"; phase = "next"; ready(true);
      return;
    }
    S.progress.path = r.path; S.streak = r.streak;
    const lessons = allLessons(), next = lessons.find(l => !r.path.done.includes(l.id)), gained = knowledge() - before, clean = missed.size === 0;
    const count = asked - missed.size, tail = `ถูกตั้งแต่ครั้งแรก ${count} จาก ${asked} ข้อ` + (r.streak > 1 ? `\nเล่นติดกัน ${r.streak} วันแล้วนะ` : "");
    const u = L.unit && S.path[L.unit - 1], practice = L.boss && u.practice[0], tool = L.boss && id !== "review" && (r.path.built[L.unit] || 0) < u.project.steps;
    const head = !next && gained ? "ครบ 100 แล้ววว bro" : jump ? "ข้ามได้ mog ข้อสอบไปแล้ว" : id === "review" ? "ทบทวนเสร็จ แน่นขึ้นอีกหน่อย" : L.boss ? `จบบท ${u.name} แล้ว ทีมชาติโทรตาม` : clean ? any(["ไม่พลาดเลยสักข้อ คนไทยคนแรก", "ไม่พลาดเลยสักข้อ ทำถึงมาก"]) : any(["ผ่านด่านแล้ว ปรบมือให้", "ผ่านแล้ว ด่านนี้ให้สองเต็มสิบ อย่าบอกใครว่าดี"]);
    const more = tool ? (clean ? "" : "ข้อที่พลาดเก็บไว้ให้แล้ว กดทบทวนเมื่อไหร่ก็เจอกัน\n") + "เอาของในบทนี้มาสร้างโปรแกรมจริงกันไหม พิมพ์คุยกับมันได้ด้วย\n" : !next && gained ? "ตอนนี้นายอ่าน code ออก เขียนเองได้ แล้วก็เล่าให้คนอื่นฟังเป็น ต่อไปลุยโจทย์ฝึกกับห้องสัมภาษณ์ได้เลย\n"
      : clean ? "" : "ข้อที่พลาดเก็บไว้ให้แล้ว กดทบทวนเมื่อไหร่ก็เจอกัน\n";
    ending(L.boss && id !== "review" && !jump || !next && gained ? "call" : clean || jump ? "aura" : "clap", clean ? "!!" : "!", head, more + tail,
      tool && link(`สร้าง${u.project.name}`, "#build/" + L.unit, true),
      next ? link(`ด่านต่อไป: ${next.title}`, "#go/" + next.id, !tool) : link("ไปห้องสัมภาษณ์", "#interview", !tool),
      practice && link(`ลองโจทย์เบอร์ ${practice}`, "#" + practice), link("กลับไปแผนที่", "#path"));
  }

  show();
}

// ---------- a program you can talk to ----------
// The server runs the program from the top with everything typed so far, so each answer sends the whole list.
function terminal(ed, l, label = "รันเล่น") {
  const hello = "กดรัน แล้วโปรแกรมจะขึ้นตรงนี้ ถ้ามันถาม ก็พิมพ์ตอบได้เลย";
  const screen = h("div", { className: "term-out", role: "log", "aria-label": "จอของโปรแกรม" }, h("span", { className: "faint" }, hello));
  const note = h("span", { className: "soft small", "aria-live": "polite" }), trouble = h("div", { "aria-live": "polite" });
  let given = [], code = "", seed = 0, turn = 0;
  const go = h("button", { className: "btn", type: "button", onclick: () => start() }, label);

  function draw(r, ask) {
    screen.replaceChildren(...r.turns.flatMap(t => [t.answer !== null && h("span", { className: "typed" }, t.answer + "\n"), t.out]).filter(Boolean));
    if (ask) screen.append(ask);
    else if (!r.waiting && !r.err) screen.append(h("span", { className: "faint" }, r.turns.some(t => t.out) ? "จบโปรแกรม" : "จบโปรแกรม ไม่มีอะไรพิมพ์ออกมา"));
    screen.scrollTop = screen.scrollHeight;
    trouble.replaceChildren(...[r.err && h("div", { className: "verdict no" }, r.line ? `พังที่บรรทัด ${r.line}` : "รันไม่สำเร็จ", h("pre", {}, r.err), r.explain && h("p", {}, r.explain))].filter(Boolean));
    ed.mark(r.err ? r.line : null);
  }

  async function step() {
    const mine = ++turn, r = await api("talk", { lang: l, code, answers: given, seed });
    if (mine !== turn || !screen.isConnected) return;
    if (!r.waiting || r.err) { draw(r); go.focus({ preventScroll: true }); return; }
    const field = h("input", { type: "text", autocomplete: "off", spellcheck: false, maxLength: 500, "aria-label": "พิมพ์ตอบโปรแกรม", placeholder: "พิมพ์ตอบตรงนี้" });
    const send = h("button", { type: "button", onclick: async () => {
      field.disabled = send.disabled = true;
      given.push(field.value);
      try { await step(); } catch (e) { given.pop(); field.disabled = send.disabled = false; toast(e.message); }
    } }, "ส่ง");
    field.addEventListener("keydown", e => { if (e.key === "Enter" && !e.isComposing) { e.preventDefault(); e.stopPropagation(); send.click(); } });
    draw(r, h("span", { className: "asking" }, field, send));
    field.focus({ preventScroll: true });
  }

  const start = () => busy(go, async () => {
    given = []; code = ed.value; seed = Math.floor(Math.random() * 1e9);
    note.textContent = "";
    await step();
  }, "กำลังรัน…").then(() => { if (!screen.querySelector("input")) go.focus({ preventScroll: true }); });

  return {
    el: h("section", { className: "term", "aria-label": "จอของโปรแกรม" }, h("div", { className: "acts" }, go, note), screen, trouble), start,
    stale() { if (screen.querySelector("input, .typed")) note.textContent = "code เปลี่ยนแล้ว กดรันใหม่ถึงจะเห็นของใหม่"; },
    show(r, text) { turn++; draw({ ...r, err: "" }); if (r.err) ed.mark(r.line); note.textContent = text; },
  };
}

// ---------- building the program of a unit ----------
async function buildPage(unit) {
  document.body.classList.add("playing");
  main.replaceChildren(h("p", { className: "soft" }, "กำลังเปิดโปรเจกต์…"));
  const l = lang, mine = visit;
  let P;
  try { P = await api("project", { unit, lang: l }); } catch (e) {
    if (mine !== visit) return;
    main.replaceChildren(h("div", { className: "play" }, h("p", {}, e.message), h("a", { className: "btn main", href: "#path" }, "กลับไปแผนที่")));
    return;
  }
  if (mine !== visit) return;
  document.documentElement.style.setProperty("--u", DISCS[unit - 1][1]);
  let at = P.at, fails = 0, phase = "ask", unsaved = null, timer;
  const saveNow = () => { clearTimeout(timer); if (unsaved !== null) { keep("program", { unit, lang: l, text: unsaved }); unsaved = null; } };
  const changed = text => { unsaved = text; clearTimeout(timer); timer = setTimeout(saveNow, 700); term.stale(); if (phase === "ask" && P.steps[at]) klao.cooking(); };
  const ed = editor(P.code, l, "ช่องเขียน code", changed, () => term.start()), term = terminal(ed, l);
  const klao = coachBox(), bar = sandbar(at / P.steps.length, unit - 1), brief = h("div", { className: "fields" }), answer = h("div");
  const said = h("div", { className: "said-back", "aria-live": "polite" }), extra = h("div", { className: "extra" });
  const go = h("button", { className: "btn main", type: "button", onclick: () => press() }), foot = h("footer", { className: "foot wide" }, h("div", { className: "foot-in" }, said, h("div", { className: "acts" }, extra, go)));
  const count = h("span", { className: "soft small" }), peek = h("div", { className: "klao peek" });  // stands on the bar on phones, where the coach is out of sight
  peek.innerHTML = KLAO; foot.prepend(peek);
  main.replaceChildren(h("div", { className: "play maker" },
    h("header", { className: "play-top" }, h("a", { className: "btn quiet", href: "#path" }, "ออก"), bar, count, soundButton()),
    h("div", { className: "bench-two" }, h("div", { className: "fields" }, klao.el, brief, ed.el, answer), term.el)), foot);
  leave = () => { saveNow(); document.body.classList.remove("playing"); leave = null; };

  const quiet = (text, onclick) => h("button", { className: "btn quiet", type: "button", onclick }, text);
  const react = (kind, mood, head, ...body) => {
    klao.pose(mood);
    peek.dataset.mood = mood;
    foot.className = "foot wide " + kind;
    said.replaceChildren(h("b", {}, head), ...body.filter(Boolean));
  };

  function show(opening) {
    const s = P.steps[at];
    phase = "ask"; fails = 0;
    foot.className = "foot wide";
    said.replaceChildren(); answer.replaceChildren(); extra.replaceChildren();
    count.textContent = s ? `ขั้นที่ ${at + 1} จาก ${P.steps.length}` : LANGS[l];
    if (!s) {
      klao.say({ mood: opening ? "happy" : "call", badge: opening ? null : "!!", head: opening ? P.name : `${P.name} เสร็จแล้ว! ทีมชาติโทรตาม`, text: P.done }, opening);
      brief.replaceChildren(h("div", { className: "wants" }, h("b", {}, "อยากไปต่อ ลองเพิ่มเอง ไม่มีตรวจ"), h("ul", {}, P.more.map(m => h("li", {}, m)))));
      extra.append(quiet("คัดลอก code", () => copy(ed.value, "คัดลอกแล้ว")));
      go.textContent = "กลับไปแผนที่";
    } else {
      klao.say({ mood: "lockin", head: s.title, text: s.text }, true);
      brief.replaceChildren(...[h("div", { className: "wants" }, h("b", {}, "ขั้นนี้ต้องมี"), h("ul", {}, s.wants.map(w => h("li", {}, w)))),
        s.show && h("div", { className: "given" }, h("span", { className: "soft small" }, "หน้าตาประมาณนี้"), viewer(s.show, l)),
        opening && P.borrowed && h("p", { className: "soft small" }, `ขั้นก่อนหน้าทำไว้ในภาษาอื่น เลยใส่ code ${LANGS[l]} ให้เริ่มต่อได้เลย`)].filter(Boolean));
      extra.append(quiet("ใบ้หน่อย", () => klao.say({ mood: "think", head: s.title, text: s.hint }, true)));
      go.textContent = "ตรวจขั้นนี้";
    }
    scrollTo(0, 0);
  }

  function offerAnswer(s) {
    if (extra.childElementCount > 1) return;
    extra.append(quiet("ดูเฉลย", () => {
      let mine = null;
      const swap = h("button", { className: "btn", type: "button", onclick: () => {
        const back = mine;
        mine = back === null ? ed.value : null;
        ed.value = back ?? s.solution + "\n"; changed(ed.value);
        swap.textContent = back === null ? "เอา code ของฉันกลับมา" : "ใช้ code นี้แทนของฉัน";
      } }, "ใช้ code นี้แทนของฉัน");
      answer.replaceChildren(h("div", { className: "given" }, h("span", { className: "soft small" }, "เฉลยแบบหนึ่ง ของนายไม่ต้องเหมือนเป๊ะ"), viewer(s.solution, l), h("div", { className: "acts" }, swap)));
      answer.scrollIntoView({ block: "nearest" });
    }));
  }

  async function press() {
    const s = P.steps[at];
    if (!s) { location.hash = "#path"; return; }
    if (phase === "next") { at++; return show(false); }
    await busy(go, async () => {
      const r = await api("make", { unit, step: at, lang: l, code: ed.value });
      if (!go.isConnected) return;
      if (r.ok) {
        S.progress.path = r.path; S.streak = r.streak; unsaved = null; clearTimeout(timer);
        phase = "next"; bar.move((at + 1) / P.steps.length); ed.mark(null);
        extra.replaceChildren();
        react("yes", "happy", any(YES), h("p", {}, at + 1 < P.steps.length ? "ลองรันเล่นดูก่อนก็ได้ พร้อมแล้วค่อยไปต่อ" : "ครบทุกขั้นแล้ว!"));
        return;
      }
      if (r.turns) term.show(r, "อันนี้เราลองเล่นให้ดู"); else ed.mark(r.line);
      react("no", ++fails >= 3 ? "stress" : r.mood || "oops", r.head, r.err && h("pre", {}, r.err), r.why && h("p", {}, inline(r.why)));
      if (fails >= 2) offerAnswer(s);
    }, "กำลังลองเล่น…");
    if (phase === "next") { go.textContent = at + 1 < P.steps.length ? "ไปขั้นต่อไป" : "ดูผลงาน"; go.focus({ preventScroll: true }); }
  }

  show(true);
  if (matchMedia("(pointer: fine)").matches) ed.focus();
}

// ---------- one builder per kind of exercise ----------
// Each returns {el, check() or ask(), lock(ok)}. check gives {ok, shows}: shows is the right answer, for when it was wrong.

const outBox = text => h("pre", { className: "out" }, text || "ไม่มีอะไรขึ้นเลย");
const rightIs = node => h("div", { className: "right-is" }, h("span", {}, "ที่ถูกคือ"), node);

function chooser(options, render, tell) {
  let picked = null;
  const list = shuffle(options.map((o, i) => ({ o, i })));
  const buttons = list.map((x, n) => h("button", { type: "button", className: "option", "aria-pressed": "false", onclick: () => {
    if (buttons[0].disabled) return;
    picked = x.i;
    buttons.forEach((b, m) => b.setAttribute("aria-pressed", String(m === n)));
    tell(picked);
  } }, h("span", { className: "key", "aria-hidden": "true" }, String(n + 1)), render(x.o)));
  return { buttons, get picked() { return picked; }, lock() { buttons.forEach((b, n) => { b.disabled = true; if (list[n].i === 0) b.classList.add("right"); else if (list[n].i === picked) b.classList.add("wrong"); }); } };
}

function tiles(item, ui) {
  // Lines to put in order: tap to add, tap again to take back.
  const pool = shuffle(item.lines.map((_, i) => i)), chosen = [];
  if (pool.length > 1 && pool.every((v, i) => v === i)) pool.reverse();
  const top = h("ol", { className: "build", "aria-label": "ที่เรียงแล้ว" }), bank = h("div", { className: "bank-tiles" });
  let locked = false;
  const draw = () => {
    const tile = (i, tap) => h("button", { type: "button", className: "tile" + (item.plain ? " plain" : ""), disabled: locked, onclick: tap }, item.plain ? item.lines[i] : codeText(item.lines[i]));
    top.replaceChildren(...(chosen.length ? chosen.map((i, at) => h("li", {}, tile(i, () => { chosen.splice(at, 1); draw(); }))) : [h("li", { className: "soft small empty" }, "แตะบรรทัดข้างล่างมาวางตรงนี้ ตามลำดับ")]));
    bank.replaceChildren(...pool.filter(i => !chosen.includes(i)).map(i => tile(i, () => { chosen.push(i); draw(); })));
    ui.ready(chosen.length === item.lines.length);
  };
  draw();
  return { el: h("div", { className: "fields" }, top, bank, item.prints && h("p", { className: "soft small" }, "ผลที่อยากได้"), item.prints && outBox(item.prints)),
    check: () => ({ ok: item.accept.some(a => a.join() === chosen.join()), shows: rightIs(item.plain ? h("ol", {}, item.lines.map(l => h("li", {}, l))) : viewer(item.lines.join("\n"), lang)) }),
    lock: () => { locked = true; draw(); } };
}

const KINDS = {
  say(item) {
    if (!item.code) return { el: h("div") };
    const out = h("div", { "aria-live": "polite" });
    const ed = editor(item.code, lang, "ลองแก้ code ตรงนี้ได้", () => {}, () => runIt.click());
    const runIt = h("button", { className: "btn", type: "button", onclick: () => busy(runIt, async () => {
      const r = await api("run", { lang, code: ed.value });
      ed.mark(r.line);
      out.replaceChildren(...[(r.out || !r.err) && outBox(r.out.trimEnd()), r.err && h("div", { className: "verdict no" }, r.line ? `มันบ่นว่าบรรทัดที่ ${r.line} มีปัญหา` : "มันบ่นว่ามีปัญหา", h("pre", {}, r.err), r.explain && h("p", {}, r.explain))].filter(Boolean));
    }, "กำลังรัน…") }, "รันดู");
    return { el: h("div", { className: "fields" }, ed.el, h("div", { className: "acts" }, runIt, h("span", { className: "soft small" }, "แก้ในกล่องแล้วรันใหม่ได้เลย ไม่มีอะไรพัง")), out) };
  },

  pick(item, ui) {
    const c = chooser(item.options, o => h("span", {}, inline(o)), () => ui.ready(true));
    return { el: h("div", { className: "fields" }, item.code && viewer(item.code, lang), h("div", { className: "options" }, c.buttons)), check: () => ({ ok: c.picked === 0 }), lock: c.lock };
  },

  out(item, ui) {
    if (item.options) {
      const c = chooser(item.options, o => h("span", { className: "bitcode" }, o), () => ui.ready(true));
      return { el: h("div", { className: "fields" }, viewer(item.code, lang), h("div", { className: "options row" }, c.buttons)), check: () => ({ ok: c.picked === 0 }), lock: c.lock };
    }
    const area = h("textarea", { className: "note mono short", id: "typed", spellcheck: false, autocapitalize: "off", oninput: () => ui.ready(area.value.trim() !== ""),
      onkeydown: e => { if (e.key === "Enter" && !e.shiftKey && !item.answer.includes("\n")) { e.preventDefault(); ui.press(); } } });
    return { el: h("div", { className: "fields" }, viewer(item.code, lang), h("div", {}, h("label", { htmlFor: "typed" }, "พิมพ์คำตอบเอง"), area)),
      check: () => ({ ok: tidy(area.value) === tidy(item.answer), shows: rightIs(outBox(item.answer)) }), lock: () => { area.disabled = true; }, focus: () => area.focus() };
  },

  gap(item, ui) {
    const slot = h("span", { className: "slot" }, "?"), a = codeText(item.before), b = codeText(item.after);
    const c = chooser(item.options, o => h("span", { className: "bitcode" }, o), i => { slot.replaceChildren(codeText(item.options[i])); slot.classList.add("full"); ui.ready(true); });
    const pre = h("pre", { className: "gap" }, a, slot, b);
    return { el: h("div", { className: "fields" }, h("div", { className: "ed one" }, h("div", { className: "area" }, pre)), h("div", { className: "options row" }, c.buttons)), check: () => ({ ok: c.picked === 0 }), lock: c.lock };
  },

  order: tiles,
  steps: tiles,

  spot(item, ui) {
    let picked = null;
    const rows = item.lines.map((l, i) => h("button", { type: "button", className: "row", "aria-pressed": "false", onclick: () => {
      picked = i;
      rows.forEach((r, k) => r.setAttribute("aria-pressed", String(k === i)));
      ui.ready(true);
    } }, h("span", { className: "key", "aria-hidden": "true" }, String(i + 1)), codeText(l)));
    return { el: h("div", { className: "ed one rows-pick" }, rows), check: () => ({ ok: picked === item.answer }),
      lock: () => rows.forEach((r, i) => { r.disabled = true; if (i === item.answer) r.classList.add("right"); else if (i === picked) r.classList.add("wrong"); }) };
  },

  match(item, ui) {
    let held = null, slips = 0, left = item.pairs.length;
    const side = k => shuffle(item.pairs.map((p, i) => i)).map(i => {
      const b = h("button", { type: "button", className: "option", "aria-pressed": "false", onclick: () => tap(b, i, k) }, h("span", {}, inline(item.pairs[i][k])));
      return b;
    });
    const tap = (b, i, k) => {
      if (held && held.k !== k) {
        const other = held;
        held = null;
        other.b.setAttribute("aria-pressed", "false");
        if (other.i === i) {
          for (const x of [b, other.b]) { x.disabled = true; x.classList.add("right"); }
          if (!--left) { ui.ready(true); ui.press(); }
        } else {
          slips++;
          for (const x of [b, other.b]) { x.classList.remove("shake"); void x.offsetWidth; x.classList.add("shake"); }
        }
        return;
      }
      if (held) held.b.setAttribute("aria-pressed", "false");
      held = held && held.b === b ? null : { b, i, k };
      if (held) b.setAttribute("aria-pressed", "true");
    };
    return { el: h("div", { className: "pairs" }, h("div", { className: "options" }, side(0)), h("div", { className: "options" }, side(1))), check: () => ({ ok: true, slips }) };
  },

  write(item, ui) {
    let fails = 0;
    const given = (code, label) => code && h("div", { className: "given" }, h("span", { className: "soft small" }, label), viewer(code, lang));
    const ed = editor(item.start, lang, "ช่องเขียน code", () => { if (!document.querySelector(".foot.yes")) ui.klao.cooking(); }, ui.press);
    const hint = h("button", { className: "btn quiet", type: "button", onclick: () => ui.klao.say({ mood: "think", head: item.q, text: item.hint }, true) }, "ใบ้หน่อย");
    const give = h("button", { className: "btn quiet", type: "button", onclick: () => { ed.value = item.solution + "\n"; toast("ใส่เฉลยให้แล้ว อ่านให้เข้าใจก่อนกดตรวจนะ"); } }, "ดูเฉลย");
    ui.extra.append(hint);
    const block = (label, text) => h("div", {}, h("span", { className: "small" }, label), outBox(text));
    return { open: true, focus: () => ed.focus(), el: h("div", { className: "fields" }, given(item.head, "มีให้แล้ว"), h("div", { className: "mine" }, ed.el), given(item.foot, "ข้างล่างมีให้แล้ว"), h("div", {}, h("span", { className: "soft small" }, "รันแล้วต้องได้"), outBox(item.want))),
      async ask() {
        const r = await api("try", { id: item.id, lang, code: ed.value });
        if (r.ok) { ed.mark(null); return r; }
        if (++fails >= 2 && !give.isConnected) ui.extra.append(give);
        ed.mark(r.line || null);
        return { ok: false, stay: true, mood: r.mood, head: r.head, body: [r.err && h("pre", {}, r.err), r.why && h("p", {}, inline(r.why)), r.given && h("div", {}, h("span", { className: "small" }, "ตอนที่ให้แบบนี้"), viewer(r.given, lang)),
          r.want !== undefined && h("div", { className: "versus" }, block("ต้องได้", r.want), block("ของนายได้", r.got))] };
      } };
  },
};
