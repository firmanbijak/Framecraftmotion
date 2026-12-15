"""Dedicated diagnostic UI regression on native candidate, isolated loopback only."""
import argparse, base64, functools, hashlib, http.server, json, math, pathlib, subprocess, tempfile, threading, traceback
from playwright.sync_api import sync_playwright

# QA-only conservative native-container identity, not a general conformance parser.
def exact_container(raw, expected, aliases):
    def require(ok, reason):
        if not ok:
            raise ValueError(reason)
    require(expected in ('mp4', 'webm') and expected in aliases, 'unexpected FFprobe family')
    if expected == 'mp4':
        pos=0; kinds=[]; brands=None
        while pos < len(raw):
            require(len(raw)-pos >= 8, 'truncated ISO BMFF box')
            size=int.from_bytes(raw[pos:pos+4], 'big'); kind=raw[pos+4:pos+8]; header=8
            if size==1:
                require(len(raw)-pos >= 16, 'truncated extended box')
                size=int.from_bytes(raw[pos+8:pos+16], 'big'); header=16
            require(size>=header and size<=len(raw)-pos, 'invalid or open-ended ISO BMFF box')
            kinds.append(kind)
            if kind==b'ftyp':
                require(pos==0 and brands is None, 'missing leading or duplicate ftyp')
                payload=raw[pos+header:pos+size]
                require(len(payload)>=12 and (len(payload)-8)%4==0, 'invalid ftyp payload')
                major=payload[:4]; compat=[payload[i:i+4] for i in range(8,len(payload),4)]
                allowed={b'isom',b'iso2',b'avc1',b'mp41',b'mp42'}
                require(major in allowed and all(b in allowed for b in compat), 'ambiguous or non-MP4 brands')
                require(bool({major,*compat}&{b'mp41',b'mp42'}), 'no explicit MP4 brand')
                brands={'major_brand':major.decode('ascii'),'compatible_brands':[b.decode('ascii') for b in compat]}
            pos+=size
        require(brands is not None and kinds.count(b'moov')==1 and b'mdat' in kinds, 'missing MP4 structure')
        return {'identity':'mp4','method':'bounded ftyp/box parsing',**brands}
    # EBML IDs retain their marker; size VINTs remove it. No byte substring scans.
    def vint(pos, end, is_id=False):
        require(pos<end and raw[pos]!=0, 'missing/invalid EBML VINT')
        width=9-raw[pos].bit_length()
        require(width<=(4 if is_id else 8) and pos+width<=end, 'truncated/oversized EBML VINT')
        value=int.from_bytes(raw[pos:pos+width],'big')
        if not is_id:
            value&=(1<<(7*width))-1
            require(value!=(1<<(7*width))-1, 'unknown EBML size outside native fixture scope')
        return value,pos+width
    def element(pos,end):
        ident,pos=vint(pos,end,True); size,pos=vint(pos,end)
        require(size<=end-pos,'truncated EBML element')
        return ident,pos,pos+size
    ident,start,end=element(0,len(raw))
    require(ident==0x1a45dfa3 and end-start<=4096,'missing/oversized EBML header')
    pos=start; seen=set(); doc=None
    while pos<end:
        ident,start,stop=element(pos,end)
        require(ident in {0x4286,0x42f7,0x42f2,0x42f3,0x4282,0x4287,0x4285},'unknown EBML header field')
        require(ident not in seen,'duplicate EBML header field'); seen.add(ident)
        if ident==0x4282:
            doc=raw[start:stop]
        pos=stop
    require(doc==b'webm','missing, ambiguous or non-WebM DocType')
    ident,start,stop=element(end,len(raw))
    require(ident==0x18538067 and start<stop==len(raw),'missing or invalid WebM Segment')
    return {'identity':'webm','method':'bounded EBML header parsing','doc_type':'webm'}


def container_controls(out):
    # Independent real muxers, deliberately identical codec within each family.
    rows=[]
    def expect(label, raw, expected, aliases, accept):
        row={'case':label,'expected_accept':accept,'requested':expected,'family':aliases,'sha256':hashlib.sha256(raw).hexdigest()}
        rows.append(row)
        try:
            row['identity']=exact_container(raw,expected,aliases); actual=True
        except ValueError as exc:
            row['reason']=str(exc); actual=False
        row['actual_accept']=actual; row['status']='PASS' if actual==accept else 'FAIL'
        if actual!=accept:
            raise AssertionError(row)
    try:
        with tempfile.TemporaryDirectory(prefix='fc-container-controls-') as tmp:
            files={}
            for fmt,codec,want,accept in [('mp4','libx264','mp4',True),('mov','libx264','mp4',False),('webm','libvpx','webm',True),('matroska','libvpx','webm',False)]:
                path=pathlib.Path(tmp)/('fixture-'+fmt)
                subprocess.run(['ffmpeg','-v','error','-f','lavfi','-i','color=c=black:s=32x32:r=2:d=1','-an','-c:v',codec,'-threads','1','-f',fmt,str(path)],check=True,capture_output=True,timeout=30)
                probe=subprocess.run(['ffprobe','-v','error','-show_streams','-show_format','-of','json',str(path)],check=True,capture_output=True,text=True,timeout=30)
                info=json.loads(probe.stdout); aliases=info['format']['format_name'].split(',')
                assert want in aliases and len(info['streams'])==1 and info['streams'][0]['codec_name']==('h264' if want=='mp4' else 'vp8'),info
                raw=path.read_bytes(); files[fmt]=(raw,aliases)
                expect(fmt,raw,want,aliases,accept)
                rows[-1]['codec']=info['streams'][0]['codec_name']
            mp,ma=files['mp4']; wm,wa=files['webm']
            expect('mp4-as-webm',mp,'webm',ma,False)
            expect('webm-as-mp4',wm,'mp4',wa,False)
            expect('mp4-truncated',mp[:-1],'mp4',ma,False)
            expect('webm-truncated',wm[:-1],'webm',wa,False)
            size=int.from_bytes(mp[:4],'big')
            expect('mp4-no-ftyp',mp[size:],'mp4',ma,False)
            expect('mp4-duplicate-ftyp',mp[:size]+mp,'mp4',ma,False)
            expect('mp4-mixed-quicktime-brand',mp[:size-4]+b'qt  '+mp[size:],'mp4',ma,False)
            expect('mp4-generic-only',mp[:8]+b'isom'+mp[12:16]+b'isom'*((size-16)//4)+mp[size:],'mp4',ma,False)
            expect('webm-missing-doctype',wm.replace(b'\x42\x82\x84webm',b'\x42\x83\x84webm',1),'webm',wa,False)
            # Minimal structural controls: duplicate DocType and unknown header length.
            expect('webm-duplicate-doctype',b'\x1a\x45\xdf\xa3\x8e'+b'\x42\x82\x84webm'*2+b'\x18\x53\x80\x67\x81\x00','webm',wa,False)
            expect('webm-unknown-header-size',b'\x1a\x45\xdf\xa3\xff'+wm[5:],'webm',wa,False)
            expect('empty',b'','mp4',ma,False)
    finally:
        (out/'container-controls.json').write_text(json.dumps(rows,indent=2))
    return rows


p=argparse.ArgumentParser()
p.add_argument("--format",choices=["mp4","webm"],required=True)
p.add_argument("--browser",choices=["chrome","chromium"],required=True)
a=p.parse_args()
root=pathlib.Path("runtime").resolve()
out=pathlib.Path("evidence").resolve();out.mkdir(exist_ok=True)
r={"tested_sha":subprocess.check_output(["git","rev-parse","HEAD"],text=True).strip(),"format":a.format,"cases":[],"page_errors":[],"requests":[],"status":"FAIL"}
class Handler(http.server.SimpleHTTPRequestHandler):
    def log_message(self,fmt,*args):
        r["requests"].append(fmt%args)
try:
    source=(root/"index.html").read_bytes()
    r["source_sha256"]=hashlib.sha256(source).hexdigest()
    assert source==subprocess.check_output(["git","show",r["tested_sha"]+":index.html"])
    assert sorted(str(f.relative_to(root)) for f in root.rglob("*") if f.is_file())==["QA-ONLY-NOT-FOR-DISTRIBUTION.txt","QA-PACKAGE-MANIFEST.json","index.html"]
    r['container_controls']=container_controls(out)
    server=http.server.ThreadingHTTPServer(("127.0.0.1",0),functools.partial(Handler,directory=str(root)))
    threading.Thread(target=server.serve_forever,daemon=True).start()
    with sync_playwright() as pw:
        browser=pw.chromium.launch(channel=a.browser)
        r["browser"]=browser.version
        page=browser.new_page(accept_downloads=True)
        page.on("pageerror",lambda e:r["page_errors"].append(str(e)))
        page.add_init_script("""(()=>{window.qaDiagnosticBlobs=[];const native=URL.createObjectURL;URL.createObjectURL=function(value){if(value instanceof Blob&&/^video\\/(mp4|webm)$/i.test(value.type))qaDiagnosticBlobs.push(value);return native.call(this,value)}})()""")
        page.goto(f"http://127.0.0.1:{server.server_port}/index.html",wait_until="load")
        assert page.evaluate("isSecureContext"),"loopback must be secure context"
        page.evaluate("goStep(5)")
        page.locator("#fcDeviceAudit > summary").click()
        page.locator("#fcAuditFormat").select_option(a.format)
        before=page.evaluate("JSON.stringify(project)")
        # Observe browser Blob URL creation at the platform boundary; no app-private decoder is exposed or patched.
        r["independent_media"]=[]
        def no_decode_blob(label):
            count=page.evaluate("qaDiagnosticBlobs.length")
            r.setdefault("decode_boundary_controls",{})[label]=count
            assert count==0,(label,count)
        def independent_probe(label,data):
            count=page.evaluate("qaDiagnosticBlobs.length")
            entry={"label":label,"decode_blob_count":count,"status":"FAIL"}
            r["independent_media"].append(entry)
            assert count==1,(label,count)
            # The fixture is synthetic; bound QA transfer, not a new product size limit.
            captured=page.evaluate("""async()=>{const b=qaDiagnosticBlobs[0];if(!(b instanceof Blob)||b.size<=0||b.size>16*1024*1024)throw Error('Missing/invalid QA diagnostic Blob');const bytes=new Uint8Array(await b.arrayBuffer());const digest=new Uint8Array(await crypto.subtle.digest('SHA-256',bytes));let raw='';for(let i=0;i<bytes.length;i+=32768)raw+=String.fromCharCode(...bytes.subarray(i,i+32768));return {size:b.size,mime:b.type,sha256:Array.from(digest,x=>x.toString(16).padStart(2,'0')).join(''),base64:btoa(raw)}}""")
            raw=base64.b64decode(captured.pop("base64"),validate=True)
            entry.update({"blob":captured,"report_bytes":data.get("bytes"),"sha256":hashlib.sha256(raw).hexdigest()})
            assert len(raw)==captured["size"]==data["bytes"] and entry["sha256"]==captured["sha256"],entry
            # Keep synthetic media bytes transient. Retain structured probe and decoder logs in existing QA artifacts.
            with tempfile.TemporaryDirectory(prefix="fc-native-diagnostic-") as tmp:
                path=pathlib.Path(tmp)/("diagnostic."+a.format)
                path.write_bytes(raw)
                assert hashlib.sha256(path.read_bytes()).hexdigest()==entry["sha256"]
                probe=subprocess.run(["ffprobe","-v","error","-count_frames","-show_streams","-show_format","-of","json",str(path)],capture_output=True,text=True,timeout=30)
                (out/(label+".ffprobe.json")).write_text(probe.stdout)
                (out/(label+".ffprobe.stderr.txt")).write_text(probe.stderr)
                entry["probe_exit"]=probe.returncode
                assert probe.returncode==0 and not probe.stderr.strip(),probe.stderr
                result=json.loads(probe.stdout)
                assert len(result["streams"])==1,result["streams"]
                stream=result["streams"][0];container=result["format"]["format_name"].split(",")
                duration=float(result["format"]["duration"])
                entry["media"]={"container":container,"codec":stream.get("codec_name"),"width":stream.get("width"),"height":stream.get("height"),"frames":stream.get("nb_read_frames"),"duration":duration}
                entry['media']['exact_container']=exact_container(raw,a.format,container)
                assert stream["codec_type"]=="video" and stream["codec_name"]==("h264" if a.format=="mp4" else "vp8"),entry
                assert (stream["width"],stream["height"])==(480,854) and int(stream["nb_read_frames"])==24,entry
                # Same short diagnostic duration tolerance as the PRD and browser check.
                assert math.isfinite(duration) and abs(duration-1)<=1/24+.005,entry
                assert abs(duration-data["decoded"]["duration"])<=1/24+.005,entry
                decode=subprocess.run(["ffmpeg","-v","error","-xerror","-i",str(path),"-map","0:v:0","-f","null","-"],capture_output=True,text=True,timeout=30)
                (out/(label+".decode.stderr.txt")).write_text(decode.stderr)
                entry["decode_exit"]=decode.returncode
                assert decode.returncode==0 and not decode.stderr.strip(),decode.stderr
            assert page.evaluate("qaDiagnosticBlobs.length===1")
            page.evaluate("qaDiagnosticBlobs.length=0")
            entry["status"]="PASS"
            return entry
        def report():
            assert page.locator("#fcAuditRun").is_enabled()
            assert page.locator("#fcAuditCancel").is_hidden()
            for ident in ["fcAuditRun","fcAuditEngine","fcAuditFormat","fcAuditReport","videoEngine","videoFormat","checkFramesBtn"]:
                assert page.locator("#"+ident).is_enabled(),ident
            assert page.evaluate("document.querySelectorAll('iframe[aria-hidden=true]').length===0")
            assert page.evaluate("JSON.stringify(project)")==before
            fallback=page.locator("#videoDownloadFallback")
            assert fallback.is_hidden() and not fallback.get_attribute("href"),"diagnostic must not publish video"
            with page.expect_download(timeout=10000) as dl:
                page.locator("#fcAuditReport").click()
            path=out/("report-"+str(len(r["cases"]))+".json")
            dl.value.save_as(path)
            data=json.loads(path.read_text())
            visible=page.locator("#fcAuditStatus").inner_text()
            assert (data["status"]=="pass" and visible.startswith("Lulus")) or (data["status"]=="fail" and visible.startswith("Uji gagal")) or (data["status"]=="cancelled" and visible.startswith("Uji dibatalkan")),{"report":data,"visible":visible}
            assert data["schema"]=="framecraft-device-audit/1" and data["format"]==a.format
            assert data["target"]=={"width":480,"height":854,"fps":24,"frames":24,"duration":1}
            assert not any(k in data for k in ["project","scenes","code","storage"])
            return data
        # Positive real diagnostic through UI; no mocked encoder.
        no_decode_blob("initial-empty")
        page.locator("#fcAuditRun").click()
        page.wait_for_function("!document.getElementById('fcAuditRun').disabled && document.getElementById('fcAuditCancel').hidden && !document.getElementById('fcAuditReport').disabled",timeout=60000)
        positive=report()
        assert positive["status"]=="pass",positive
        assert positive["decoded"]["width"]==480 and positive["decoded"]["height"]==854
        assert abs(positive["decoded"]["duration"]-1)<=1/24+.005 and abs(positive["decoded"]["seekSeconds"]-.9)<.05
        media=independent_probe("initial",positive)
        r["cases"].append({"name":"actual diagnostic decode and report","status":"PASS","report":positive,"independent_media":media})
        # Capability-negative simulation only: temporarily force browser capability query to say no.
        # Real encoder and app implementation remain unchanged.
        page.evaluate("""()=>{window.qaOriginalSupport=VideoEncoder.isConfigSupported;VideoEncoder.isConfigSupported=async config=>({supported:false,config})}""")
        try:
            page.locator("#fcAuditRun").click()
            page.wait_for_function("!document.getElementById('fcAuditRun').disabled && document.getElementById('fcAuditCancel').hidden && !document.getElementById('fcAuditReport').disabled",timeout=30000)
            negative=report()
            assert negative["status"]=="fail" and negative["phase"]=="preflight" and "tidak tersedia" in negative["error"],negative
            assert "Uji gagal" in page.locator("#fcAuditStatus").inner_text()
            no_decode_blob("simulated-unsupported")
            r["cases"].append({"name":"simulated unsupported capability","status":"PASS","report":negative})
        finally:
            page.evaluate("VideoEncoder.isConfigSupported=window.qaOriginalSupport;delete window.qaOriginalSupport")
        # Mutation observer triggers the real Cancel button handler after an actual submitted frame.
        # Synthetic DOM click, not a physical user input or encoder mock.
        page.evaluate("""()=>{window.qaCancelObservation=null;window.qaObserver=new MutationObserver(()=>{const status=document.getElementById('fcAuditStatus'),cancel=document.getElementById('fcAuditCancel'),run=document.getElementById('fcAuditRun'),text=status.textContent,m=text.match(/WebCodecs[^0-9]*(\d+)\/(\d+) frame/);if(!m||Number(m[1])<1||Number(m[1])>=Number(m[2])||cancel.hidden||!run.disabled)return;qaCancelObservation={progress:Number(m[1]),total:Number(m[2]),locked:['fcAuditRun','fcAuditEngine','fcAuditFormat','videoEngine','videoFormat','checkFramesBtn'].every(id=>document.getElementById(id).disabled),cancelVisible:!cancel.hidden,reportDisabled:document.getElementById('fcAuditReport').disabled};qaObserver.disconnect();cancel.click()});window.qaObserver.observe(document.getElementById('fcAuditStatus'),{childList:true,characterData:true,subtree:true})}""")
        page.locator("#fcAuditRun").click()
        page.wait_for_function("!document.getElementById('fcAuditRun').disabled && document.getElementById('fcAuditCancel').hidden && !document.getElementById('fcAuditReport').disabled",timeout=60000)
        page.evaluate("qaObserver.disconnect()")
        observed=page.evaluate("qaCancelObservation")
        cancelled=report()
        assert observed and observed["locked"] and observed["cancelVisible"] and observed["reportDisabled"],observed
        assert cancelled["status"]=="cancelled" and cancelled["phase"]=="encode" and cancelled["error"]=="Dibatalkan",cancelled
        assert "Uji dibatalkan" in page.locator("#fcAuditStatus").inner_text()
        no_decode_blob("active-cancellation")
        r["cases"].append({"name":"active diagnostic cancellation by DOM button","status":"PASS","observation":observed,"report":cancelled})
        page.locator("#fcAuditRun").click()
        page.wait_for_function("!document.getElementById('fcAuditRun').disabled && document.getElementById('fcAuditCancel').hidden && !document.getElementById('fcAuditReport').disabled",timeout=60000)
        retry=report()
        assert retry["status"]=="pass" and retry["decoded"]["width"]==480 and retry["decoded"]["height"]==854 and abs(retry["decoded"]["duration"]-1)<=1/24+.005,retry
        media=independent_probe("recovery",retry)
        r["cases"].append({"name":"fresh actual diagnostic recovery","status":"PASS","report":retry,"independent_media":media})
        no_decode_blob("final-empty")
        page.evaluate("qaDiagnosticBlobs.length=0")
        assert not r["page_errors"],r["page_errors"]
        assert not any("vendor/" in x.lower() or "ffmpeg" in x.lower() for x in r["requests"])
        r["status"]="SCOPED_PASS"
        browser.close()
except Exception:
    r["error"]=traceback.format_exc()
    raise
finally:
    (out/"diagnostic.json").write_text(json.dumps(r,indent=2,ensure_ascii=False))
    print(json.dumps(r,ensure_ascii=False),flush=True)
