#!/usr/bin/env python3
"""Real Chromium BFCache E2E for autosave re-arm and speech teardown."""
from __future__ import annotations

import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
AUDIT_RESULTS = {}

AUDIT_INIT = r"""
(() => {
  const active = [];
  const removed = [];
  const nativeAdd = EventTarget.prototype.addEventListener;
  const nativeRemove = EventTarget.prototype.removeEventListener;
  const isVoiceHandler = listener =>
    typeof listener === 'function' && /^fcVoice/.test(listener.name || '');

  EventTarget.prototype.addEventListener = function(type, listener, options) {
    if (isVoiceHandler(listener)) active.push({ target: this, type, listener, name: listener.name });
    return nativeAdd.call(this, type, listener, options);
  };
  EventTarget.prototype.removeEventListener = function(type, listener, options) {
    if (isVoiceHandler(listener)) {
      const index = active.findIndex(item =>
        item.target === this && item.type === type && item.listener === listener);
      if (index !== -1) active.splice(index, 1);
      removed.push(listener.name + ':' + type);
    }
    return nativeRemove.call(this, type, listener, options);
  };

  const speech = { speakCalls: 0, cancelCalls: 0, pending: [], speaking: false };
  class TestUtterance { constructor(text) { this.text = text; } }
  const synthesis = {
    getVoices() {
      return [{ name: 'E2E local Indonesian', lang: 'id-ID', localService: true }];
    },
    speak(utterance) {
      speech.speakCalls += 1;
      speech.pending.push(utterance);
      speech.speaking = true;
      if (typeof utterance.onstart === 'function') utterance.onstart();
    },
    cancel() {
      speech.cancelCalls += 1;
      speech.pending.length = 0;
      speech.speaking = false;
    },
    addEventListener() {},
    removeEventListener() {}
  };
  Object.defineProperty(window, 'speechSynthesis', { configurable: true, value: synthesis });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', { configurable: true, value: TestUtterance });
  Object.defineProperty(window, '__fcSpeechAudit', { value: speech });
  Object.defineProperty(window, '__fcVoiceListenerAudit', { value: { active, removed } });
  Object.defineProperty(window, '__fcLifecycleAudit', { value: { pagehide: [], pageshow: [] } });
  window.addEventListener('pagehide', event => window.__fcLifecycleAudit.pagehide.push(event.persisted));
  window.addEventListener('pageshow', event => window.__fcLifecycleAudit.pageshow.push(event.persisted));
})();
"""

TARGET_HTML = b"""<!doctype html>
<meta charset="utf-8">
<title>BFCache E2E checkpoint</title>
<pre id="result">waiting for pagehide audit</pre>
<script>
(async () => {
  const round = new URL(location.href).searchParams.get('round');
  const output = document.getElementById('result');
  for (let attempt = 0; attempt < 60; attempt += 1) {
    const response = await fetch('/__bfcache_audit__?round=' + encodeURIComponent(round), { cache: 'no-store' });
    if (response.status === 200) {
      output.textContent = await response.text();
      return;
    }
    await new Promise(resolve => setTimeout(resolve, 50));
  }
  output.textContent = JSON.stringify({ error: 'pagehide audit was not received', round });
})();
</script>
"""


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        path = self.path.split("?", 1)[0]
        if path == "/__bfcache_target__":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "public, max-age=60")
            self.send_header("Content-Length", str(len(TARGET_HTML)))
            self.end_headers()
            self.wfile.write(TARGET_HTML)
            return
        if path == "/__bfcache_audit__":
            from urllib.parse import parse_qs, urlsplit
            round_number = parse_qs(urlsplit(self.path).query).get("round", [""])[0]
            payload = AUDIT_RESULTS.get(round_number)
            if payload is None:
                self.send_response(202)
                self.send_header("Cache-Control", "no-store")
                self.end_headers()
                return
            body = json.dumps(payload).encode("utf-8")
            self.send_response(200)
            self.send_header("Content-Type", "application/json; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(body)))
            self.end_headers()
            self.wfile.write(body)
            return
        return super().do_GET()

    def do_POST(self):
        from urllib.parse import parse_qs, urlsplit
        parsed = urlsplit(self.path)
        if parsed.path != "/__bfcache_audit__":
            self.send_error(404)
            return
        round_number = parse_qs(parsed.query).get("round", [""])[0]
        length = int(self.headers.get("Content-Length", "0"))
        AUDIT_RESULTS[round_number] = json.loads(self.rfile.read(length).decode("utf-8"))
        self.send_response(204)
        self.send_header("Cache-Control", "no-store")
        self.end_headers()

    def end_headers(self):
        self.send_header("Cache-Control", "public, max-age=60")
        super().end_headers()

    def log_message(self, _format, *_args):
        pass


def set_pending_project_save(page, marker: str) -> None:
    page.evaluate(
        """marker => {
          const storyMode = document.getElementById('storyMode');
          if (storyMode) storyMode.value = 'scene';
          const narration = document.getElementById('sceneNarration');
          narration.value = 'Narasi uji BFCache aktif';
          narration.dispatchEvent(new Event('input', { bubbles: true }));
          const name = document.getElementById('projectName');
          name.value = marker;
          name.dispatchEvent(new Event('input', { bubbles: true }));
          if (document.getElementById('saveState').textContent !== 'Menyimpan…') {
            throw new Error('debounced autosave was not pending');
          }
          for (let i = 0; i < localStorage.length; i += 1) {
            const key = localStorage.key(i);
            if (key !== null && String(localStorage.getItem(key) || '').includes(marker)) {
              throw new Error('marker persisted before pagehide');
            }
          }
        }""",
        marker,
    )


def grant_consent_and_start_speech(page, expected_speak_calls: int, marker: str, audit_key: str) -> None:
    page.evaluate("""expected => {
      const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
      consent.checked = true;
      consent.dispatchEvent(new Event('change', { bubbles: true }));
      if (!window.FramecraftBrowserSpeech.isConsentGranted()) throw new Error('consent setup failed');
      document.getElementById('fcBrowserSpeechPlay').click();
      const speech = window.__fcSpeechAudit;
      if (speech.speakCalls !== expected || speech.pending.length !== 1 || !speech.speaking) {
        throw new Error('speech did not start before BFCache navigation');
      }
    }""", expected_speak_calls)
    page.evaluate("""payload => {
      window.addEventListener('pagehide', event => {
        const speech = window.__fcSpeechAudit;
        const listeners = window.__fcVoiceListenerAudit;
        const beforePlay = speech.speakCalls;
        document.getElementById('fcBrowserSpeechPlay').click();
        const keyValues = [];
        for (let i = 0; i < localStorage.length; i += 1) {
          const key = localStorage.key(i);
          if (key !== null) keyValues.push(String(localStorage.getItem(key) || ''));
        }
        const audit = {
          marker: payload.marker,
          persisted: event.persisted === true,
          savedAtPagehide: keyValues.some(value => value.includes(payload.marker)),
          consentGranted: window.FramecraftBrowserSpeech.isConsentGranted(),
          consentChecked: document.getElementById('fcBrowserSpeechConsentCheckbox').checked,
          speakCalls: speech.speakCalls,
          cancelCalls: speech.cancelCalls,
          pending: speech.pending.length,
          speaking: speech.speaking,
          restartBlocked: speech.speakCalls === beforePlay,
          activeVoiceListeners: listeners.active.filter(item => item.name !== 'fcVoiceOnPageShow').map(item => item.name + ':' + item.type),
          pagehideListenerRemoved: listeners.removed.includes('fcVoiceOnPageHide:pagehide')
        };
        fetch('/__bfcache_audit__?round=' + payload.round, {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(audit),
          keepalive: true
        }).catch(() => {});
      }, { once: true });
    }""", {"marker": marker, "round": audit_key})


def navigate_to_target(page, base_url: str, marker: str, round_number: int) -> dict:
    assert marker and marker.strip(), "autosave marker must be non-empty"
    AUDIT_RESULTS.pop(marker, None)
    page.evaluate("(marker) => { window.__fcNextMarker = marker; }", marker)
    set_pending_project_save(page, marker)
    grant_consent_and_start_speech(page, round_number, marker, marker)
    target_base_url = base_url.replace("127.0.0.1", "localhost")
    target = f"{target_base_url}/__bfcache_target__?round={marker}"
    with page.expect_navigation(url=target, wait_until="load", timeout=20000):
        page.evaluate("(url) => location.assign(url)", target)
    page.wait_for_function(
        "() => { const result = document.getElementById('result'); "
        "return result && result.textContent.trim().startsWith('{'); }",
        timeout=5000,
    )
    result = json.loads(page.locator("#result").inner_text())
    audit = result
    assert audit.get("marker") == marker, f"round {round_number}: marker mismatch: {audit}"
    assert audit.get("persisted") is True, f"round {round_number}: pagehide was not BFCache-persisted: {audit}"
    assert audit.get("savedAtPagehide") is True, f"round {round_number}: autosave marker was not stored at pagehide: {audit}"
    assert audit.get("consentGranted") is False and audit.get("consentChecked") is False, audit
    assert audit.get("speakCalls") == round_number and audit.get("pending") == 0 and audit.get("speaking") is False, audit
    assert audit.get("restartBlocked") is True, audit
    assert audit.get("pagehideListenerRemoved") is True and audit.get("activeVoiceListeners") == [], audit
    return audit


def run_entry(browser, base_url: str, entry: str) -> None:
    context = browser.new_context()
    context.add_init_script(AUDIT_INIT)
    page = context.new_page()
    cdp = context.new_cdp_session(page)
    cdp.send("Page.enable")
    bfcache_events = []
    cdp.on("Page.backForwardCacheNotUsed", lambda event: bfcache_events.append(event))
    page.goto(base_url + entry, wait_until="load", timeout=30000)
    page.wait_for_function(
        "() => !!window.FramecraftBrowserSpeech && !!document.getElementById('fcBrowserSpeechConsentCheckbox') "
        "&& !!document.getElementById('sceneNarration') && !!document.getElementById('projectName')",
        timeout=15000,
    )

    first = "FC_BFCACHE_AUTOSAVE_ROUND1_" + entry.replace("/", "_").replace(".", "_")
    first_audit = navigate_to_target(page, base_url, first, 1)
    if first_audit.get("persisted") is not True:
        page.go_back(wait_until="load", timeout=20000)
        reasons = page.evaluate("""() => {
          const nav = performance.getEntriesByType('navigation')[0];
          return nav && nav.notRestoredReasons ? nav.notRestoredReasons : null;
        }""")
        raise AssertionError(f"{entry}: Chromium did not BFCache the page; reasons={reasons}; CDP={bfcache_events}; audit={first_audit}")

    page.go_back(wait_until="commit", timeout=20000)
    page.wait_for_function(
        "() => window.__fcLifecycleAudit.pageshow.includes(true)",
        timeout=15000,
    )
    assert page.evaluate("window.__fcLifecycleAudit.pagehide.includes(true)") is True
    assert page.evaluate("window.FramecraftBrowserSpeech.isConsentGranted()") is False
    page.evaluate("document.getElementById('fcBrowserSpeechPlay').click()")
    assert page.evaluate("window.__fcSpeechAudit.speakCalls") == first_audit.get("speakCalls"), (
        f"{entry}: BFCache restore must not speak again without fresh explicit consent"
    )

    second = "FC_BFCACHE_AUTOSAVE_ROUND2_" + entry.replace("/", "_").replace(".", "_")
    audit = navigate_to_target(page, base_url, second, 2)
    assert audit.get("persisted") is True, f"{entry}: second pagehide was not BFCache: {audit}"
    print(
        f"PASS_BFCACHE_E2E {entry}: BFCache persisted=true; autosave flush round1+round2; "
        "pageshow re-arm; speech cancelled; consent revoked; no listener leak/restart"
    )
    context.close()


def main() -> None:
    handler = partial(Handler, directory=str(ROOT))
    server = ThreadingHTTPServer(("0.0.0.0", 0), handler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            # Playwright disables BFCache by default; remove that default flag for this lifecycle E2E.
            browser = playwright.chromium.launch(
                headless=False,
                channel="chromium",
                args=["--no-sandbox"],
                ignore_default_args=["--disable-back-forward-cache"],
            )
            try:
                run_entry(browser, base_url, "/index.html")
                run_entry(browser, base_url, "/dist/index.html")
            finally:
                browser.close()
    finally:
        server.shutdown()
        server.server_close()
        thread.join(timeout=2)


if __name__ == "__main__":
    main()
