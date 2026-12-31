// Runs learner Python. The page ends this worker when a program does not stop.
import { loadPyodide } from "./py/pyodide.mjs";

// A program that keeps asking for memory gets an error, before it takes the whole phone down.
const grow = WebAssembly.Memory.prototype.grow;
WebAssembly.Memory.prototype.grow = function (pages) {
  if (this.buffer.byteLength + pages * 65536 > 400e6) throw RangeError("out of memory");
  return grow.call(this, pages);
};

const RUN = `
import builtins, io, json, os, random, sys, traceback
os.makedirs("/run", exist_ok=True); os.chdir("/run")

class Said(io.TextIOBase):
    def __init__(self, tell): self.tell = tell
    def write(self, s):
        if not isinstance(s, str): raise TypeError(f"write() argument must be str, not {type(s).__name__}")
        self.tell(s)
        return len(s)
    def writable(self): return True
    def reconfigure(self, **_): pass

class Stop(BaseException): pass

def no_input(question=""):
    raise EOFError("EOF when reading a line")

def run(request, out):
    r, err = json.loads(request), []
    sys.stdout, sys.stderr = Said(out), Said(err.append)
    random.seed(r.get("seed"))
    left = iter(r.get("answers", ()))
    def ask(question=""):
        print(question, end="")
        line = next(left, None)
        if line is None:
            print("\\x05", end="")
            raise Stop
        print("\\x02" + line + "\\x03", end="")
        return line
    builtins.input = ask if r["kind"] == "asking" else no_input
    for name, text in r.get("files", {}).items():
        with open(name, "w", encoding="utf-8", newline="\\n") as f: f.write(text)
    try:
        exec(compile(r["code"], "harness.py" if r["kind"] == "harness" else "solution.py", "exec"), {"__name__": "__main__"})
    except Stop:
        pass
    except SystemExit as e:
        if e.code not in (None, 0) and not isinstance(e.code, int): err.append(str(e.code))
    except BaseException as e:
        err.append("".join(traceback.format_exception(e)))
    return "".join(err)
run
`;
const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL("./py/", import.meta.url).href });
  const run = py.runPython(RUN);
  postMessage({ ready: true });
  return run;
})();
ready.catch(e => postMessage({ broke: String(e) }));

onmessage = async ({ data }) => {
  const run = await ready;
  postMessage({ began: true });
  try {
    postMessage({ done: run(JSON.stringify(data), out => postMessage({ out })) });
  } catch (e) {  // too deep for the browser before Python itself noticed
    postMessage({ done: e instanceof RangeError ? "RecursionError: maximum recursion depth exceeded" : String(e && e.message || e), dead: true });
  }
};
