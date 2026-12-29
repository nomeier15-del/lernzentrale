// Führt Python im Hintergrund aus. Pyodide 0.26.4 (Mozilla Public License 2.0), https://pyodide.org
importScripts('pyodide.js');
let n=0;const out=s=>{n+=s.length;if(n<20000)postMessage({out:s+'\n'})};
const ready=loadPyodide({indexURL:self.location.href.replace(/[^/]*$/,'')}).then(p=>{p.setStdout({batched:out});p.setStderr({batched:()=>{}});postMessage({ready:1});return p});
ready.catch(()=>postMessage({fail:1}));
onmessage=async e=>{const p=await ready;n=0;const g=p.toPy({__name__:'__main__'});postMessage({start:1});
  try{p.globals.set('_code',e.data);p.globals.set('_g',g);
    const r=p.runPython(`
import traceback, sys, builtins
def _no_input(*a):
    raise RuntimeError("input() geht hier nicht. Schreib den Wert direkt in den Code.")
builtins.input = _no_input
_r = None
try:
    exec(compile(_code, "<dein Code>", "exec"), _g)
except SyntaxError as e:
    _r = [type(e).__name__, str(e.msg), e.lineno or 0]
except BaseException as e:
    _l = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "<dein Code>"]
    _r = [type(e).__name__, str(e), _l[-1] if _l else 0]
sys.stdout.flush()
__import__("json").dumps(_r)`);
    postMessage({done:1,err:JSON.parse(r)})}
  catch(x){postMessage({done:1,err:['Fehler',String(x).slice(0,300),0]})}g.destroy()};
