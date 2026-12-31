"use strict";
// ---------- เกลา: the drawing, the memes and their sounds ----------
// Claw'd, drawn on its own 12 x 8 grid. It has no mouth, so eyes, arms and small pixel props carry each mood.
// The memes are nods in our own pixels and our own sounds (make_sounds.py): no picture or clip of anyone else.
const dots = (x, y, rows, size = .5) => rows.flatMap((row, j) => [...row].map((c, i) => c === "#" ? `M${x + i * size} ${y + j * size}h${size}v${size}h${-size}z` : "")).join("");
const SPARK = [".#.", "###", ".#."];
const SMILE = `${dots(2.5, .75, [".##.", "####", "#..#"])}${dots(7.5, .75, [".##.", "####", "#..#"])}`;
const FLAME = ["...#....................#...", "...##....#...........#.##...", ".#.##...##.....#....##.##.#.", ".####.#.##..#.##..#.##.####.", "############################", "############################"];
const CORE = ["...#....................#...", "...#.....#.....#.....#.##...", "..###.#.##..#.##..#.##.###..", ".##########################."];

// The cortisol meter: calm on the left, trouble on the right.
const METER = `<path class="prop" d="M.5 -2h11v1.5h-11z"/>${["#4aa36b", "#9dbb4a", "#e8b83a", "#e07b39", "#cc3b2b"].map((c, i) => `<path fill="${c}" d="M${1 + i * 2} -1.75h2v1h-2z"/>`).join("")}`;
const needle = x => `<path class="prop needle" d="${dots(x, -3, ["#####", ".###.", "..#.."])}"/>`;

const KLAO = `<svg viewBox="-1 -3 14 11" shape-rendering="crispEdges" aria-hidden="true">
  <path class="on-aura glow" d="${dots(-1, -3, ["...#...#.....#", "#..##..##...##", "##.###.###.###", "##############", ...Array(6).fill("##############"), ".############."], 1)}"/>
  <g class="all">
  <path class="skin" d="M2 5h1v3h-1zM4 5h1v3h-1zM7 5h1v3h-1zM9 5h1v3h-1z"/>
  <g class="top">
    <path class="skin" d="M2 0h8v6h-8z"/>
    <path class="skin on-idle on-think on-aura on-cooked on-lockin on-calm on-stare" d="M0 2h2v2h-2zM10 2h2v2h-2z"/>
    <path class="skin on-happy on-wow" d="M0 -1h1v2h1v2h-2zM11 -1h1v4h-2v-2h1z"/>
    <path class="skin on-puzzled on-what on-call" d="M0 2h2v2h-2zM11 -1h1v4h-2v-2h1z"/>
    <path class="skin on-oops on-stress" d="M0 3h2v2h-1v1h-1zM10 3h2v3h-1v-1h-1z"/>
    <path class="skin on-cook" d="M0 2h2v2h-2zM10 3h1.5v1.5h-1.5z"/>
    <path class="on-idle on-cook on-call eyes" d="M3 1h1v1h-1zM8 1h1v1h-1z"/>
    <path class="on-think" d="M3.5 .5h1v1h-1zM8.5 .5h1v1h-1z"/>
    <path class="on-puzzled" d="M3 1h1v1h-1zM8 1.5h1v.5h-1z"/>
    <path class="on-happy on-clap on-sixseven on-calm" d="${SMILE}"/>
    <path class="on-oops" d="${dots(2.75, .75, ["##.", ".##", "##."])}${dots(7.75, .75, [".##", "##.", ".##"])}"/>
    <path class="on-cooked" d="M2.75 1.5h1.5v.5h-1.5zM7.75 1.5h1.5v.5h-1.5z"/>
    <path class="on-stare" d="M2.5 1h2v.5h-2zM3 1.5h1v.5h-1zM7.5 1h2v.5h-2zM8 1.5h1v.5h-1z"/>
    <path class="on-lockin" d="M2.5 1.25h1v.5h1v1h-1.5v-1h-.5zM9.5 1.25h-1v.5h-1v1h1.5v-1h.5z"/>
    <g class="on-wow on-stress on-what"><path d="M2.75 .75h1.5v1.5h-1.5zM7.75 .75h1.5v1.5h-1.5z"/><path d="M3.25 1h.5v.5h-.5zM8.25 1h.5v.5h-.5z" fill="#fff"/></g>
    <g class="on-aura shades"><path d="M1.5 .5h9v.5h-9zM2 1h3.5v1h-.5v.5h-2.5v-.5h-.5zM6.5 1h3.5v1h-.5v.5h-2.5v-.5h-.5z"/><path fill="#fff" d="${dots(2.5, 1, [".#", "#."])}${dots(7, 1, [".#", "#."])}"/></g>
    <g class="on-lockin"><path fill="#b3261e" d="M2 -.25h8v1h-8zM10 0h1v.5h1v1h-.5v-.5h-1v1h-.5z"/><path fill="#fff" d="M5.5 0h1v.5h-1z"/></g>
    <g class="on-cook"><path class="prop" d="M4.5 -3h3v.5h2v.5h.5v1.5h-.5v.5h-.5v.5h-6v-.5h-.5v-.5h-.5v-1.5h.5v-.5h2z"/><path fill="#fff" d="M4.5 -2.5h3v.5h2v1.5h-.5v.5h-6v-.5h-.5v-1.5h2z"/><path class="prop" d="M4.5 -1.5h.5v1h-.5zM7 -1.5h.5v1h-.5z"/></g>
    <g class="on-sixseven"><g class="see"><path class="skin" d="M0 2h2v2h-2z"/><path class="prop" d="${dots(0, -1, ["###", "#..", "###", "#.#", "###"])}"/></g><g class="saw"><path class="skin" d="M10 2h2v2h-2z"/><path class="prop" d="${dots(10.5, -1, ["###", "..#", "..#", ".#.", ".#."])}"/></g></g>
    <g class="on-clap"><g class="palm-a"><path class="hand" d="M.5 3.5h3.5v-1h1.5v2.5h-5z"/></g><g class="palm-b"><path class="hand" d="M11.5 3.5h-3.5v-1h-1.5v2.5h5z"/></g></g>
  </g></g>
  <g class="on-cooked"><path fill="#e4572e" d="${dots(-1, 5, FLAME)}"/><path fill="#ffc53d" d="${dots(-1, 6, CORE)}"/></g>
  <g class="on-cook"><path class="prop" d="M10.5 2.5h2.5v.5h-2.5zM11 3h1.5v.5h-1.5z"/><path class="toss" fill="#ffc53d" d="M11.25 1.5h1v.75h-1z"/></g>
  <g class="on-call buzz"><path class="prop" d="M10 -3h3v4h-3z"/><path fill="#8b5cf6" d="M10.5 -2.5h2v2.5h-2z"/><path fill="#fff" d="M11 -2h1v1h-1z"/><path fill="#4aa36b" d="M11.75 .25h.5v.5h-.5z"/><path fill="#cc3b2b" d="M10.75 .25h.5v.5h-.5z"/></g>
  <path class="prop on-call" d="${dots(8.5, -2.5, ["#.", ".#", "..", "##"])}"/>
  <path class="prop on-clap" d="${dots(4.75, 1, ["#.#.#", "..#..", "....."])}"/>
  <g class="on-stress">${METER}${needle(8.75)}</g><g class="on-calm">${METER}${needle(.75)}</g>
  <path class="prop on-think" d="M4.5 -1.5h.5v.5h-.5zM5.75 -1.5h.5v.5h-.5zM7 -1.5h.5v.5h-.5z"/>
  <path class="prop on-puzzled" d="${dots(5.25, -3, ["##.", "..#", ".#.", "...", ".#."])}"/>
  <path class="on-what big" fill="#cc3b2b" d="${dots(4, -3, ["####..##", "...##.##", "..##..##", "........", "..##..##"])}"/>
  <path class="on-oops on-stress" fill="#3d93c4" d="${dots(10.5, -.25, ["..#", ".##", "###", "##."])}"/>
  <path class="on-wow" fill="#d99a12" d="${dots(2, -2.5, SPARK)}${dots(5.25, -3, SPARK)}${dots(8.5, -2.5, SPARK)}"/>
</svg>`;

// The caption under the drawing, for the moods that are memes.
const TAGS = { aura: "aura +1000", sixseven: "six seven", cook: "let him cook", cooked: "cooked", lockin: "lock in", stress: "cortisol พุ่ง", calm: "cortisol ลงแล้ว", stare: "gen z stare", clap: "ปรบมือ", call: "สายเข้า", what: "วอดส์" };

// ---------- sounds ----------
// A sound answers something the learner did. Screens that only open, and the interview room, stay silent.
const SOUNDS = { happy: "yes", wow: "yes", oops: "boom", what: "boom", puzzled: "boom", think: "close", aura: "aura", sixseven: "sixseven", cooked: "cooked", lockin: "lock", stress: "stress", calm: "calm", stare: "crickets", clap: "clap", call: "ring" };
const loud = (() => {
  let ctx = null, playing = null;
  const files = {};
  const load = name => files[name] ||= fetch(`sounds/${name}.mp3`).then(r => { if (!r.ok) throw Error(name); return r.arrayBuffer(); }).then(data => new Promise((done, fail) => ctx.decodeAudioData(data, done, fail))).catch(() => { delete files[name]; });
  // Browsers only let a page make sound after a tap or a key press.
  const wake = () => {
    if (!S || !S.progress.sound) return;
    if (!ctx) { ctx = new AudioContext(); new Set(Object.values(SOUNDS)).forEach(load); }
    if (ctx.state !== "running") ctx.resume().catch(() => { });
  };
  for (const e of ["pointerup", "touchend", "click", "keydown"]) addEventListener(e, wake, true);
  const stop = () => { if (playing) { playing.stop(); playing = null; } };
  return {
    stop,
    // Gives back how long it lasts, so that the voice can wait for it.
    async play(mood) {
      if (!SOUNDS[mood] || !S.progress.sound || !ctx || document.hidden) return 0;
      const asked = performance.now(), sound = await load(SOUNDS[mood]);
      if (!sound || ctx.state !== "running" || performance.now() - asked > 600) return 0;  // late is worse than never
      stop();
      playing = ctx.createBufferSource();
      playing.buffer = sound; playing.connect(ctx.destination); playing.start();
      loud.last = SOUNDS[mood];
      return sound.duration;
    },
  };
})();

function soundButton() {
  const b = h("button", { className: "sound", type: "button", onclick: () => {
    S.progress.sound = !S.progress.sound; keep("sound", S.progress.sound);
    if (S.progress.sound) setTimeout(() => loud.play("happy"), 300); else loud.stop();  // the tap itself has to wake the speaker first
    draw();
  } });
  const draw = () => {
    b.setAttribute("aria-pressed", String(S.progress.sound));
    b.setAttribute("aria-label", "เสียงมีม"); b.title = S.progress.sound ? "ปิดเสียงมีม" : "เปิดเสียงมีม";
    b.innerHTML = `<svg viewBox="0 0 11 8" shape-rendering="crispEdges" aria-hidden="true"><path fill="currentColor" d="${dots(0, 0, S.progress.sound ? ["...#.....#.", "..##...#..#", "####.#..#.#", "####..#.#.#", "####..#.#.#", "####.#..#.#", "..##...#..#", "...#.....#."] : ["...#.......", "..##.......", "####..#...#", "####...#.#.", "####....#..", "####...#.#.", "..##..#...#", "...#......."], 1)}"/></svg>`;
  };
  draw();
  return b;
}
