// Runs learner JavaScript once. The page starts a new worker for every program.
"use strict";
{
  const later = self.setTimeout.bind(self), stopLater = self.clearTimeout.bind(self), post = self.postMessage.bind(self);
  let waiting = 0, over = false, url = "";
  const tell = out => { if (!over) post({ out }); };
  const finish = err => { if (!over) { over = true; post({ done: err }); } };

  // ---- the way Node.js writes values, so that both devices show the same ----
  const WIDE = 80, name = k => /^[A-Za-z_$][\w$]*$/.test(k) ? k : quote(k);
  const quote = s => {
    const q = !s.includes("'") ? "'" : !s.includes('"') ? '"' : !s.includes("`") && !s.includes("${") ? "`" : "'";
    return q + s.replace(/[\\\n\r\t\b\f\v\0]/g, c => ({ "\\": "\\\\", "\n": "\\n", "\r": "\\r", "\t": "\\t", "\b": "\\b", "\f": "\\f", "\v": "\\v", "\0": "\\x00" })[c]).replaceAll(q === "'" ? "'" : "\0", "\\'") + q;
  };
  const width = s => [...s.normalize("NFC")].filter(c => !/\p{M}/u.test(c)).length;
  function columns(rows, value, indent) {
    const size = rows.map(width), most = Math.max(...size) + 2, total = size.reduce((a, b) => a + b + 2, 0);
    if (!(most * 3 + indent < WIDE && (total / most > 5 || most <= 8))) return rows;
    const bias = Math.max(most - 3 - Math.sqrt(most - total / rows.length), 1);
    const n = Math.min(Math.round(Math.sqrt(2.5 * bias * rows.length) / bias), Math.floor((WIDE - indent) / most), 12, 15);
    if (n <= 1) return rows;
    const line = [...Array(n)].map((_, i) => Math.max(0, ...size.filter((_, j) => j % n === i)) + 2);
    const right = value.every(v => typeof v === "number" || typeof v === "bigint"), out = [];
    for (let i = 0; i < rows.length; i += n) {
      out.push(rows.slice(i, i + n).map((r, j, all) => {
        const last = j === all.length - 1, gap = " ".repeat(Math.max(0, line[j] - 2 - size[i + j]));
        return right ? gap + r + (last ? "" : ", ") : last ? r : r + ", " + gap;
      }).join(""));
    }
    return out;
  }
  let reached = 0;  // how deep the last object was: Node keeps three levels on one line
  function show(v, depth = 0, indent = 0, above = []) {
    if (typeof v === "string") return depth || above.length ? quote(v) : v;
    if (typeof v === "bigint") return v + "n";
    if (Object.is(v, -0)) return "-0";
    if (typeof v === "function") return /^class\b/.test(Function.prototype.toString.call(v)) ? `[class ${v.name || "(anonymous)"}]` : v.name ? `[${v.constructor.name}: ${v.name}]` : `[${v.constructor.name} (anonymous)]`;
    if (typeof v === "symbol") return v.toString();
    if (v === null || typeof v !== "object") return String(v);
    if (v instanceof Error) return depth ? `[${v.stack && v.stack.split("\n")[0] || v}]` : `${v.name}: ${v.message}`;
    if (v instanceof Date) return isNaN(v) ? "Invalid Date" : v.toISOString();
    if (v instanceof RegExp) return String(v);
    if (above.includes(v)) return "[Circular *1]";
    const kind = v.constructor && v.constructor.name, list = Array.isArray(v);
    const bare = v instanceof Map || v instanceof Set ? !v.size : list ? !v.length : !Object.keys(v).length;
    if (depth > 2 && !bare) return list ? "[Array]" : `[${kind || "Object: null prototype"}]`;
    if (!bare) reached = depth;
    const inside = x => show(x, depth + 1, indent + 2, [...above, v]);
    let rows, head = kind === "Object" || list && kind === "Array" ? "" : kind ? kind + " " : "[Object: null prototype] ", ends = "{}";
    if (list) {
      ends = "[]"; rows = [];
      if (kind !== "Array") head = `${kind}(${v.length}) `;
      for (let i = 0, gap = 0; i < Math.min(v.length, 100); i++) {
        if (i in v) rows.push(inside(v[i]));
        else { gap = 1; while (i + 1 < v.length && !(i + 1 in v)) { i++; gap++; } rows.push(`<${gap} empty item${gap > 1 ? "s" : ""}>`); }
      }
      if (v.length > 100) rows.push(`... ${v.length - 100} more item${v.length > 101 ? "s" : ""}`);
      rows.push(...Object.keys(v).filter(k => !/^\d+$/.test(k)).map(k => `${name(k)}: ${inside(v[k])}`));
    } else if (v instanceof Map) { head = `Map(${v.size}) `; rows = [...v].map(([a, b]) => `${inside(a)} => ${inside(b)}`); }
    else if (v instanceof Set) { head = `Set(${v.size}) `; rows = [...v].map(inside); }
    else rows = Object.keys(v).map(k => {
      const d = Object.getOwnPropertyDescriptor(v, k);
      return `${name(k)}: ${d.get ? d.set ? "[Getter/Setter]" : "[Getter]" : inside(v[k])}`;
    });
    if (!rows.length) return head + ends;
    const before = rows.length;
    if (list && before > 6) rows = columns(rows, v, indent);
    const flat = rows.join(", ");
    if (rows.length === before && !flat.includes("\n") && reached - depth < 3 && rows.reduce((a, r) => a + r.length, 0) + rows.length * 2 + indent + head.length + 11 <= WIDE) return `${head}${ends[0]} ${flat} ${ends[1]}`;
    const pad = "\n" + " ".repeat(indent + 2);
    return `${head}${ends[0]}${pad}${rows.join("," + pad)}\n${" ".repeat(indent)}${ends[1]}`;
  }
  function format(...a) {
    if (typeof a[0] === "string" && a.length > 1 && a[0].includes("%")) {
      const rest = a.slice(1);
      const text = a[0].replace(/%([sdifjoOc%])/g, (all, k) => {
        if (k === "%") return "%";
        if (!rest.length) return all;
        const v = rest.shift();
        return k === "s" ? (typeof v === "object" && v ? show(v, 1) : String(v)) : k === "d" ? String(typeof v === "object" ? NaN : Number(v)) : k === "i" ? String(parseInt(v)) : k === "f" ? String(parseFloat(v)) : k === "j" ? JSON.stringify(v) : k === "c" ? "" : show(v, 0, 0, [null]);
      });
      return [text, ...rest.map(v => show(v))].join(" ");
    }
    return a.map(v => show(v)).join(" ");
  }

  // ---- errors, with the line of the learner's code ----
  const where = e => { const m = url && new RegExp(url.replace(/[.*+?^${}()|[\]\\]/g, "\\$&") + ":(\\d+)").exec(e && e.stack || ""); return m ? Number(m[1]) : null; };
  const text = e => e instanceof Error || e && e.name && e.message !== undefined ? e.name + ": " + e.message : "throw " + show(e, 0, 0, [null]);
  const load = code => { url = URL.createObjectURL(new Blob([code], { type: "text/javascript" })); importScripts(url); };
  const STOP = {};
  // A browser tells the line of a mistake in the writing only when nobody catches it.
  const lineOf = () => new Promise(tell => {
    self.onerror = (_, src, line) => { tell(src === url ? line : null); return true; };
    later(() => importScripts(url));
    later(() => tell(null), 400);
  });

  self.onunhandledrejection = e => { e.preventDefault(); if (e.reason !== STOP) finish(`solution.js:${where(e.reason) || ""}\n${text(e.reason).replace(/^throw /, "Uncaught ")}`); };
  for (const k of ["log", "info", "debug"]) console[k] = (...a) => tell(format(...a) + "\n");

  async function program({ kind, code, answers, seed }) {
    if (kind === "asking") {
      const left = [...answers];
      Math.random = () => {
        seed = (seed + 0x6D2B79F5) | 0;
        let t = Math.imul(seed ^ (seed >>> 15), 1 | seed);
        t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
        return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
      };
      self.prompt = (question = "") => {
        tell(String(question));
        if (!left.length) { tell("\x05"); finish(""); throw STOP; }
        const line = left.shift();
        tell("\x02" + line + "\x03");
        return line;
      };
    }
    let errors = "";
    for (const k of ["warn", "error"]) console[k] = (...a) => { errors += format(...a) + "\n"; };
    const timers = new Map();
    const crash = e => { if (e !== STOP) finish(`solution.js:${where(e) || ""}\n${text(e).replace(/^throw /, "Uncaught ")}`); };
    const check = () => later(() => { if (!timers.size) finish(errors); });
    const timer = again => (f, ms = 0, ...a) => {
      const id = later(function tick() {
        if (!again) timers.delete(id);
        try { f(...a); } catch (e) { return crash(e); }
        if (again && timers.has(id)) timers.set(id, later(tick, ms)); else check();
      }, ms);
      timers.set(id, id);
      return id;
    };
    self.setTimeout = timer(false); self.setInterval = timer(true);
    self.clearTimeout = self.clearInterval = id => { stopLater(timers.get(id)); timers.delete(id); };
    try { load(code); } catch (e) {
      if (e === STOP) return;
      const line = where(e) || (e instanceof SyntaxError ? await lineOf() : null);
      return finish(`solution.js:${line || ""}\n${text(e).replace(/^throw /, "Uncaught ")}`);
    }
    check();
  }

  async function harness({ token, jobs: [[code, fn, cases]] }) {
    const send = d => tell("\n@@" + token + " " + JSON.stringify({ k: 0, ...d }) + "\n");
    for (const k of ["warn", "error"]) console[k] = console.log;
    try { load(code); } catch (e) { send({ load: text(e), line: where(e) || (e instanceof SyntaxError ? await lineOf() : null) }); return finish(""); }
    const mine = url;
    self.__found = null;
    load(`__found = typeof ${fn} === "function" ? ${fn} : null`);
    url = mine;
    const f = self.__found;
    if (!f) { send({ missing: true }); return finish(""); }
    send({ ready: true });
    cases.forEach((args, i) => {
      try {
        const v = f(...args);
        const plain = v !== undefined && v !== null && !(typeof v === "number" && !Number.isFinite(v)) && JSON.stringify(v) !== undefined;
        send(plain ? { i, v } : { i, odd: show(v, 0, 0, [null]) });
      } catch (e) { send({ i, err: text(e), line: where(e) }); }
    });
    finish("");
  }

  self.onmessage = ({ data }) => { self.onmessage = null; post({ began: true }); (data.kind === "harness" ? harness : program)(data); };
  self.klaoShow = show;
  post({ ready: true });
}
