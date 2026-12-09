"""Standalone WebKit capability diagnostic; no Framecraft source or prototype execution."""
import argparse, hashlib, http.server, importlib.metadata, json, os, pathlib, platform, signal, ssl, subprocess, sys, tempfile, threading, time

parser=argparse.ArgumentParser()
parser.add_argument("--child",choices=["control","probe"])
parser.add_argument("--origin")
args=parser.parse_args()
CONFIG={"codec":"vp8","width":480,"height":854,"bitrate":1000000,"framerate":24}
HTML=b"<!doctype html><html><head><meta charset='utf-8'><title>Standalone WebKit QA</title></head><body><p>Responsiveness control</p></body></html>"

def emit(kind,**data):
    print(json.dumps({"kind":kind,"monotonic_ms":round(time.monotonic()*1000),**data}),flush=True)

def child():
    from playwright.sync_api import sync_playwright
    with sync_playwright() as pw:
        browser=pw.webkit.launch()
        emit("browser",version=browser.version)
        context=browser.new_context(ignore_https_errors=True)
        page=context.new_page()
        browser.on("disconnected",lambda *_:emit("browser-disconnected"))
        context.on("close",lambda *_:emit("context-close"))
        page.on("close",lambda *_:emit("page-close"))
        page.on("crash",lambda *_:emit("page-crash"))
        page.on("pageerror",lambda error:emit("pageerror",message=str(error)))
        page.on("console",lambda msg:emit("console",level=msg.type,message=msg.text))
        try:
            response=page.goto(args.origin+"/index.html",timeout=30000)
            assert response and response.ok
            preflight=page.evaluate("""()=>({secure:isSecureContext,visibility:document.visibilityState,encoder:typeof VideoEncoder,decoder:typeof VideoDecoder,method:typeof VideoEncoder==='undefined'?'undefined':typeof VideoEncoder.isConfigSupported,body:document.body.innerText})""")
            emit("preflight",value=preflight,connected=browser.is_connected(),closed=page.is_closed())
            assert preflight["secure"] and preflight["visibility"]=="visible" and preflight["body"]=="Responsiveness control"
            emit("arm-start",arm=args.child)
            if args.child=="control":
                result=page.evaluate("""()=>({responsive:document.body.innerText==='Responsiveness control'})""")
                assert result["responsive"]
                emit("result",state="responsive",value=result)
            else:
                if preflight["encoder"]!="function" or preflight["method"]!="function":
                    emit("result",state="api-absent",value=preflight)
                    raise RuntimeError("Required capability query unavailable; not a skip")
                result=page.evaluate("""async config=>{const value=await VideoEncoder.isConfigSupported(config);return {supported:value.supported,config:value.config}}""",CONFIG)
                assert isinstance(result.get("supported"),bool),result
                emit("result",state="resolved",value=result)
            assert page.evaluate("document.body.innerText==='Responsiveness control'")
            emit("postflight",connected=browser.is_connected(),closed=page.is_closed(),responsive=True)
        except Exception as error:
            emit("exception",type=type(error).__name__,message=str(error),connected=browser.is_connected(),closed=page.is_closed())
            raise
        finally:
            emit("expected-close")
            context.close()
            browser.close()

class Handler(http.server.BaseHTTPRequestHandler):
    def do_GET(self):
        if self.path=="/index.html":
            self.send_response(200)
            self.send_header("Content-Type","text/html; charset=utf-8")
            self.send_header("Cache-Control","no-store")
            self.end_headers()
            self.wfile.write(HTML)
        else:
            self.send_error(404)
    def log_message(self,*args): pass

def main():
    out=pathlib.Path("evidence/webkit-standalone")
    out.mkdir(parents=True,exist_ok=True)
    sha=subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip()
    script=pathlib.Path(__file__).resolve()
    assert script.read_bytes()==subprocess.check_output(["git","show",sha+":tests/webkit_standalone_capability_qa.py"])
    report={"tested_sha":sha,"script_sha256":hashlib.sha256(script.read_bytes()).hexdigest(),"html_sha256":hashlib.sha256(HTML).hexdigest(),"playwright":importlib.metadata.version("playwright"),"python":sys.version,"platform":platform.platform(),"runner_image":os.environ.get("ImageOS"),"runner_image_version":os.environ.get("ImageVersion"),"config":CONFIG,"watchdog_seconds":120,"runs":[],"status":"INCOMPLETE"}
    assert report["playwright"]=="1.51.0"
    def save():
        (out/"result.json").write_text(json.dumps(report,indent=2))
    save()
    try:
        with tempfile.TemporaryDirectory() as tmp:
            cert=pathlib.Path(tmp)/"cert.pem";key=pathlib.Path(tmp)/"key.pem"
            subprocess.run(["openssl","req","-x509","-newkey","rsa:2048","-nodes","-days","1","-subj","/CN=localhost","-keyout",str(key),"-out",str(cert)],check=True,stdout=subprocess.DEVNULL,stderr=subprocess.DEVNULL)
            server=http.server.ThreadingHTTPServer(("127.0.0.1",0),Handler)
            ctx=ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER);ctx.load_cert_chain(cert,key)
            server.socket=ctx.wrap_socket(server.socket,server_side=True)
            threading.Thread(target=server.serve_forever,daemon=True).start()
            origin=f"https://127.0.0.1:{server.server_port}"
            try:
                # Alternate order across repeats; each arm launches a separate child and browser.
                for repeat in range(1,4):
                    for arm in (("control","probe") if repeat%2 else ("probe","control")):
                        name=f"{repeat}-{arm}"
                        stdout=out/(name+".jsonl");stderr=out/(name+".stderr.txt")
                        start=time.monotonic();timed_out=False
                        with stdout.open("w") as log,stderr.open("w") as err:
                            proc=subprocess.Popen([sys.executable,str(script),"--child",arm,"--origin",origin],stdout=log,stderr=err,start_new_session=True)
                            try:
                                proc.wait(timeout=120)
                            except subprocess.TimeoutExpired:
                                timed_out=True
                                # Kill the isolated child process group, not the parent or unrelated processes.
                                try: os.killpg(proc.pid,signal.SIGKILL)
                                except ProcessLookupError: pass
                                proc.wait(timeout=10)
                        elapsed=round((time.monotonic()-start)*1000)
                        events=[]
                        for line in stdout.read_text(errors="replace").splitlines():
                            try: events.append(json.loads(line))
                            except json.JSONDecodeError: pass
                        kinds=[e["kind"] for e in events]
                        crash="page-crash" in kinds
                        result=next((e for e in events if e["kind"]=="result"),None)
                        exception=next((e for e in events if e["kind"]=="exception"),None)
                        if timed_out: status="WATCHDOG_TIMEOUT_WITH_CRASH" if crash else "WATCHDOG_TIMEOUT"
                        elif crash: status="PAGE_CRASH"
                        elif proc.returncode!=0: status="ERROR"
                        elif "postflight" not in kinds or not result: status="INCOMPLETE"
                        elif arm=="control" and result["state"]=="responsive": status="CONTROL_PASS"
                        elif arm=="probe" and result["state"]=="resolved": status="PROBE_RESOLVED"
                        else: status="ERROR"
                        row={"repeat":repeat,"arm":arm,"status":status,"elapsed_ms":elapsed,"watchdog_fired":timed_out,"page_crash":crash,"exit_code":proc.returncode,"result":result,"exception":exception,"events":events,"stdout":stdout.name,"stderr":stderr.name}
                        report["runs"].append(row);save()
                        print(json.dumps(row),flush=True)
            finally: server.shutdown();server.server_close()
        controls=[x for x in report["runs"] if x["arm"]=="control"]
        probes=[x for x in report["runs"] if x["arm"]=="probe"]
        report["status"]="DIAGNOSTIC_COMPLETE" if len(controls)==len(probes)==3 and all(x["status"]=="CONTROL_PASS" for x in controls) and all(x["status"]=="PROBE_RESOLVED" for x in probes) else "DIAGNOSTIC_FAILURE_RETAINED"
    finally:
        save();print(json.dumps(report),flush=True)
    assert report["status"]=="DIAGNOSTIC_COMPLETE",report["status"]

if __name__=="__main__":
    if args.child: child()
    else: main()
