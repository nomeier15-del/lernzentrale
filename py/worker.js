// Führt Python im Hintergrund aus. Pyodide 0.26.4 (Mozilla Public License 2.0), https://pyodide.org
importScripts('pyodide.js');
let n=0;const out=s=>{n+=s.length;if(n<20000)postMessage({out:s+'\n'})};
const PY=`
import traceback, sys, builtins, io, json, contextlib
def _no_input(*a):
    raise RuntimeError("input() geht hier nicht. Schreib den Wert direkt in den Code.")
builtins.input = _no_input
def _err(e):
    if isinstance(e, SyntaxError) and e.filename == "<dein Code>":
        return [type(e).__name__, str(e.msg), e.lineno or 0]
    l = [f.lineno for f in traceback.extract_tb(e.__traceback__) if f.filename == "<dein Code>"]
    return [type(e).__name__, str(e), l[-1] if l else 0]
def _run(code):
    try:
        exec(compile(code, "<dein Code>", "exec"), {"__name__": "__main__"})
        r = None
    except BaseException as e:
        r = _err(e)
    sys.stdout.flush()
    return json.dumps(r)
def _check(code, tests):
    res, own = [], False
    for pre, post, exp in json.loads(tests):
        g = {"__name__": "__main__"}
        a, b, err = io.StringIO(), io.StringIO(), None
        try:
            exec(pre, g)
            with contextlib.redirect_stdout(a):
                exec(compile(code, "<dein Code>", "exec"), g)
            with contextlib.redirect_stdout(b):
                exec(compile(post, "<Test>", "exec"), g)
        except BaseException as e:
            err = _err(e)
        own = own or bool(a.getvalue().strip())
        got = "\\n".join(x.rstrip() for x in b.getvalue().rstrip().split("\\n"))
        res.append([err is None and got == exp, got[:2000], err])
    return json.dumps([res, own])
`;
const ready=loadPyodide({indexURL:self.location.href.replace(/[^/]*$/,'')}).then(p=>{p.setStdout({batched:out});p.setStderr({batched:()=>{}});p.runPython(PY);postMessage({ready:1});return p});
ready.catch(()=>postMessage({fail:1}));
onmessage=async e=>{const p=await ready,d=e.data;n=0;postMessage({start:1});
  try{if(d.tests){const r=JSON.parse(p.globals.get('_check')(d.code,JSON.stringify(d.tests)));postMessage({done:1,tests:r[0],own:r[1]})}
    else postMessage({done:1,err:JSON.parse(p.globals.get('_run')(d.code))})}
  catch(x){postMessage({done:1,err:['Fehler',String(x).slice(0,300),0]})}};
