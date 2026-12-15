"""FC-020/021 isolated HTTPS browser QA through public UI only."""
import functools, hashlib, http.server, json, pathlib, ssl, subprocess, threading, traceback
from playwright.sync_api import sync_playwright
from rc66_ui_harness import fresh_project, import_project, configure_export, go_step, scene_html

root = pathlib.Path(".").resolve()
out = root / "evidence" / "sandbox"
out.mkdir(parents=True, exist_ok=True)
result = {
    "tested_sha": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
    "source_sha256": hashlib.sha256((root / "index.html").read_bytes()).hexdigest(),
    "rows": [], "page_errors": [], "canary_requests": [], "status": "FAIL"
}
def record(name, **data):
    result["rows"].append({"name": name, "status": "PASS", **data})
def save():
    (out / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))
class Handler(http.server.SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.startswith("/qa-canary/"):
            result["canary_requests"].append(self.path)
            self.send_response(200)
            self.send_header("Content-Type", "text/plain")
            self.send_header("Cache-Control", "no-store")
            self.end_headers()
            self.wfile.write(b"synthetic canary")
        else:
            super().do_GET()
    def log_message(self, fmt, *args):
        pass

try:
    assert hashlib.sha256(subprocess.check_output(["git", "show", "HEAD:index.html"])).hexdigest() == result["source_sha256"]
    cert = out / "cert.pem"
    key = out / "key.pem"
    subprocess.run([
        "openssl", "req", "-x509", "-newkey", "rsa:2048", "-nodes", "-days", "1",
        "-subj", "/CN=localhost", "-addext", "subjectAltName=DNS:localhost,IP:127.0.0.1",
        "-keyout", str(key), "-out", str(cert)
    ], check=True, stdout=subprocess.DEVNULL, stderr=subprocess.DEVNULL)
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0), functools.partial(Handler, directory=str(root))
    )
    context = ssl.SSLContext(ssl.PROTOCOL_TLS_SERVER)
    context.load_cert_chain(cert, key)
    key.unlink()
    cert.unlink()
    server.socket = context.wrap_socket(server.socket, server_side=True)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    origin = "https://127.0.0.1:" + str(server.server_port)

    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        result["browser"] = browser.version
        context = browser.new_context(ignore_https_errors=True, accept_downloads=True)
        page = context.new_page()
        page.on("pageerror", lambda error: result["page_errors"].append(str(error)))
        page.goto(origin + "/index.html", wait_until="load")
        capabilities = page.evaluate("() => fcAuditCapabilities()")
        assert capabilities["secureContext"] and capabilities["protocol"] == "https:"
        assert page.evaluate("async url => (await fetch(url)).ok", origin + "/qa-canary/positive")
        assert "/qa-canary/positive" in result["canary_requests"]
        record("secure loopback positive control", capabilities=capabilities)

        page.evaluate("""()=>{
          window.qaSandbox=[];
          window.qaRenderGate=false;
          window.qaHostMarker='synthetic';
          localStorage.setItem('qa-host-marker','synthetic');
          addEventListener('message',e=>{if(e.data?.qaSandbox===true)window.qaSandbox.push({origin:e.origin,data:e.data});if(e.data?.qaRenderGate===true)window.qaRenderGate=true});
        }""")
        code = """<!doctype html><html><body><canvas></canvas><script>
          window.renderAt=(t,size)=>{const c=document.querySelector('canvas');c.width=size?.width||480;c.height=size?.height||854;c.getContext('2d').fillRect(0,0,c.width,c.height)};
          const result={};
          for(const [key,fn] of Object.entries({
            parentRead:()=>parent.qaHostMarker,
            parentWrite:()=>{parent.qaHostMarker='changed'},
            storage:()=>localStorage.getItem('qa-host-marker'),
            parentDOM:()=>parent.document.body
          })){try{fn();result[key]='ALLOWED'}catch(e){result[key]=e.name}}
          Promise.allSettled([
            fetch(ORIGIN+'/qa-canary/fetch'),
            new Promise(resolve=>{const image=new Image();image.onload=()=>resolve('loaded');image.onerror=()=>resolve('blocked');image.src=ORIGIN+'/qa-canary/image';})
          ]).then(values=>parent.postMessage({qaSandbox:true,result,resources:values.map(x=>({status:x.status,value:x.value}))},'*'));
        </script></body></html>""".replace("ORIGIN", json.dumps(origin))
        fixture = fresh_project(page, "Sandbox public UI QA", 1, 2, [code], story_mode="story", story_text="Synthetic sandbox capture story.", storyboard_imported=True)
        import_project(page, fixture)
        assert page.locator("#stage iframe").count() == 0
        assert page.evaluate("() => window.qaSandbox.length") == 0
        record("import remains inert before deliberate preview")

        go_step(page, 5)
        page.locator("#scenePlayBtn").click()
        page.wait_for_function("window.qaSandbox.length > 0", timeout=15000)
        observed = page.evaluate("() => window.qaSandbox[0]")
        assert observed["origin"] == "null", observed
        assert all(value == "SecurityError" for value in observed["data"]["result"].values()), observed
        assert page.evaluate("() => qaHostMarker === 'synthetic' && localStorage.getItem('qa-host-marker') === 'synthetic'")
        resources = observed["data"]["resources"]
        assert isinstance(resources, list) and len(resources) == 2, observed
        assert resources[0].get("status") == "rejected" and resources[0].get("value") is None, observed
        assert resources[1].get("status") == "fulfilled" and resources[1].get("value") == "blocked", observed
        assert page.locator("#stage iframe").get_attribute("sandbox") == "allow-scripts"
        page.wait_for_timeout(300)
        assert not any(path in result["canary_requests"] for path in ("/qa-canary/fetch", "/qa-canary/image"))
        record("opaque-origin isolation, parent/storage denial and network blocking", observed=observed)

        before = {
            "iframe_count": page.locator("#stage iframe").count(),
            "toast": page.locator("#toast").inner_text(),
            "status": page.locator("#videoStatus").inner_text()
        }
        page.evaluate("""()=>window.dispatchEvent(new MessageEvent('message',{source:window,data:{framecraft:true,token:'wrong-source',kind:'error',message:'synthetic'}}))""")
        page.frame_locator("#stage iframe").locator("body").evaluate("""()=>parent.postMessage({framecraft:true,token:'stale-token',kind:'error',message:'synthetic stale'},'*')""")
        page.frame_locator("#stage iframe").locator("body").evaluate("""()=>parent.postMessage({framecraft:true,token:'stale-token',kind:'unknown'},'*')""")
        assert page.locator("#stage iframe").count() == before["iframe_count"]
        assert page.locator("#toast").inner_text() == before["toast"]
        assert page.locator("#videoStatus").inner_text() == before["status"]
        record("wrong-source, stale-token and unknown messages ignored")

        page.locator("#stopBtn").click()
        page.wait_for_function("document.querySelectorAll('#stage iframe').length === 0", timeout=10000)
        record("visible Stop control releases the preview frame")

        configure_export(page, "realtime", "webm", "854", "24")
        downloads = []
        page.on("download", lambda download: downloads.append(download.suggested_filename))

        cancel_code = """<!doctype html><html><head></head><body><canvas></canvas><script>
          window.qaRenderGate=false;
          // Export capture requires a synchronous renderAt(seconds, size).
          // Keep the realtime export active with a longer scene, not an async renderer.
          window.renderAt=(t,size)=>{
            window.qaRenderGate=true;
            const c=document.querySelector('canvas');c.width=size?.width||480;c.height=size?.height||854;
            c.getContext('2d').fillStyle='#345678';c.getContext('2d').fillRect(0,0,c.width,c.height);
          };
        </script></body></html>"""
        cancel_fixture = fresh_project(
            page, "Sandbox cancellation UI", 1, 10, [cancel_code],
            story_mode="story", story_text="Synthetic cancellation story.", storyboard_imported=True
        )
        import_project(page, cancel_fixture)
        go_step(page, 5)
        configure_export(page, "realtime", "webm", "854", "24")
        page.locator("#downloadVideoBtn").click()
        page.wait_for_function("()=>!document.getElementById('cancelVideoBtn').hidden", timeout=10000)
        page.wait_for_function("()=>document.querySelectorAll('iframe[aria-hidden=true]').length>0", timeout=10000)
        capture_element=page.locator("iframe[aria-hidden=true]").element_handle()
        capture_frame=capture_element.content_frame()
        assert capture_frame is not None
        capture_frame.wait_for_function("window.qaRenderGate===true", timeout=30000)
        page.locator("#cancelVideoBtn").click()
        page.wait_for_function(
            "()=>document.getElementById('videoStatus').textContent.includes('Ekspor dibatalkan')",
            timeout=30000
        )
        assert not downloads
        assert page.locator("#videoDownloadFallback").is_hidden()
        assert page.locator("#cancelVideoBtn").is_hidden()
        record("visible export cancellation stops an active realtime capture without partial output")

        wrong_size_code = """<!doctype html><html><head></head><body><canvas width='32' height='32'></canvas><script>
          window.renderAt=(t,size)=>{
            const c=document.querySelector('canvas');c.width=32;c.height=32;
            c.getContext('2d').fillStyle='#345678';c.getContext('2d').fillRect(0,0,32,32);
          };
        </script></body></html>"""
        wrong_fixture = fresh_project(
            page, "Sandbox wrong-size UI", 1, 2, [wrong_size_code],
            story_mode="story", story_text="Synthetic wrong-size story.", storyboard_imported=True
        )
        import_project(page, wrong_fixture)
        go_step(page, 5)
        configure_export(page, "realtime", "webm", "854", "24")
        page.locator("#downloadVideoBtn").click()
        page.wait_for_function(
            "()=>document.getElementById('videoStatus').textContent.includes('Ekspor gagal')",
            timeout=60000
        )
        failure = page.locator("#videoStatus").inner_text()
        assert "Dimensi canvas tidak sesuai kontrak" in failure, failure
        assert not downloads and page.locator("#videoDownloadFallback").is_hidden()
        record("visible export rejects a scene canvas with incorrect dimensions", message=failure)

        normal_code = scene_html("#345678")
        normal_fixture = fresh_project(
            page, "Sandbox UI recovery", 1, 2, [normal_code],
            story_mode="story", story_text="Synthetic successful export story.", storyboard_imported=True
        )
        import_project(page, normal_fixture)
        go_step(page, 5)
        configure_export(page, "realtime", "webm", "854", "24")
        with page.expect_download(timeout=180000) as download_info:
            page.locator("#downloadVideoBtn").click()
            page.wait_for_function(
                "()=>document.getElementById('videoStatus').textContent.toLowerCase().includes('selesai')",
                timeout=180000
            )
        target = out / "sandbox-ui-recovery.webm"
        download_info.value.save_as(target)
        probe = json.loads(subprocess.check_output([
            "ffprobe", "-v", "error", "-select_streams", "v:0",
            "-show_streams", "-show_format", "-of", "json", str(target)
        ], text=True))
        stream = probe["streams"][0]
        assert (stream["width"], stream["height"]) == (480, 854), stream
        assert stream["codec_name"] in ("vp8", "vp9"), stream
        subprocess.run(["ffmpeg", "-v", "error", "-xerror", "-i", str(target), "-f", "null", "-"], check=True)
        record("real UI export retry decodes after cancellation and dimension rejection",
               codec=stream["codec_name"], bytes=target.stat().st_size)

        assert not result["page_errors"], result["page_errors"]
        result["status"] = "SCOPED_PASS"
        result["not_tested"] = [
            "self/top navigation containment", "same-frame bridge impersonation with matching request",
            "other bitmap rejection boundaries", "CPU starvation", "physical devices",
            "other browser engines", "production hosting"
        ]
        browser.close()
        server.shutdown()
except Exception:
    result["error"] = traceback.format_exc()
finally:
    save()
    print(json.dumps(result, ensure_ascii=False), flush=True)
if result["status"] != "SCOPED_PASS":
    raise SystemExit(1)
