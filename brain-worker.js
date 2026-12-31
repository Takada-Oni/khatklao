// The whole app, in Python, away from the page so that the page never freezes.
import { loadPyodide } from "./py/pyodide.mjs";

let call;
const ready = (async () => {
  const py = await loadPyodide({ indexURL: new URL("./py/", import.meta.url).href });
  const zip = await fetch(new URL("./klao.zip", import.meta.url));
  if (!zip.ok) throw Error("klao.zip " + zip.status);
  py.unpackArchive(await zip.arrayBuffer(), "zip", { extractDir: "/klao" });
  py.runPython("import sys; sys.path.insert(0, '/klao'); import app, brain");
  call = py.runPython("brain.call");
  return py;
})();

onmessage = async ({ data }) => {
  try {
    const py = await ready;
    if ("load" in data) {
      let ok = true;
      if (data.load) try { py.globals.get("app").load(data.load); } catch { ok = false; }
      postMessage({ id: data.id, ok });
    } else postMessage({ id: data.id, ...JSON.parse(call(data.name, JSON.stringify(data.body), JSON.stringify(data.given), data.luck || "")) });
  } catch (e) {
    postMessage({ id: data.id, broke: String(e && e.message || e).slice(-600) });
  }
};
