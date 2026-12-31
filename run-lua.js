// Runs learner Luau, each program in a state of its own.
// The Luau build refuses to start in a worker, though nothing in it needs a page.
self.window = self;
Object.defineProperty(self, "WorkerGlobalScope", { value: undefined, configurable: true });

const BOOT = `
local tell, load = ...
function print(...)
  local p = {}
  for i = 1, select("#", ...) do p[i] = tostring((select(i, ...))) end
  tell(table.concat(p, "\\t") .. "\\n")
end
function loadstring(text, name)
  local got = load(text, name)
  if type(got) == "string" then return nil, got end
  return got
end
`;
// A program that keeps asking for memory gets an error, before it takes the whole phone down.
const grow = WebAssembly.Memory.prototype.grow;
WebAssembly.Memory.prototype.grow = function (pages) {
  if (this.buffer.byteLength + pages * 65536 > 400e6) throw RangeError("out of memory");
  return grow.call(this, pages);
};
const lib = import("./lua/index.js");
const fresh = async () => (await lib).LuauState.createAsync();
let next = fresh();
next.then(() => postMessage({ ready: true }), e => postMessage({ broke: String(e) }));

onmessage = async ({ data }) => {
  const s = await next;
  postMessage({ began: true });
  let err = "";
  try {
    await s.loadstring(BOOT, "=boot", true)(out => { postMessage({ out }); }, (text, name) => s.loadstring(text, name));
    const program = s.loadstring(data.code, "=solution");
    if (typeof program === "string") err = program; else await program();
  } catch (e) { err = String(e && e.message || e); }
  postMessage({ done: err });
  next = fresh();
  try { s.destroy(); } catch { }
};
