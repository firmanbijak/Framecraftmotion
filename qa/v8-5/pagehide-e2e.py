#!/usr/bin/env python3
"""Real Chromium navigation test for autosave flush and speech-listener cleanup."""
from __future__ import annotations

import json
import threading
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path

from playwright.sync_api import sync_playwright

ROOT = Path(__file__).resolve().parents[2]
AUDIT_INIT = r"""
(() => {
  const active = [];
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
    }
    return nativeRemove.call(this, type, listener, options);
  };
  Object.defineProperty(window, '__fcVoiceListenerAudit', {
    value: { active }, configurable: false, enumerable: false, writable: false
  });
})();
"""

TARGET_HTML = b"""<!doctype html>
<meta charset="utf-8">
<title>Pagehide E2E result</title>
<pre id="result"></pre>
<script>
(() => {
  const marker = sessionStorage.getItem('__fc_pagehide_marker') || '';
  const auditRaw = sessionStorage.getItem('__fc_pagehide_audit');
  const audit = auditRaw ? JSON.parse(auditRaw) : null;
  const savedAfterNavigation = !!marker && Object.keys(localStorage).some(key =>
    String(localStorage.getItem(key) || '').includes(marker));
  document.getElementById('result').textContent = JSON.stringify({
    audit,
    savedAfterNavigation
  });
})();
</script>
"""


class Handler(SimpleHTTPRequestHandler):
    def do_GET(self):
        if self.path.split("?", 1)[0] == "/__pagehide_result__":
            self.send_response(200)
            self.send_header("Content-Type", "text/html; charset=utf-8")
            self.send_header("Cache-Control", "no-store")
            self.send_header("Content-Length", str(len(TARGET_HTML)))
            self.end_headers()
            self.wfile.write(TARGET_HTML)
            return
        return super().do_GET()

    def end_headers(self):
        self.send_header("Cache-Control", "no-store")
        super().end_headers()

    def log_message(self, _format, *_args):
        pass


def run_entry(browser, base_url: str, entry: str) -> None:
    context = browser.new_context()
    context.add_init_script(AUDIT_INIT)
    page = context.new_page()
    page.goto(base_url + entry, wait_until="load", timeout=30000)
    page.wait_for_function(
        "() => !!window.FramecraftBrowserSpeech && "
        "!!document.getElementById('fcBrowserSpeechConsentCheckbox') && "
        "!!document.getElementById('projectName')",
        timeout=15000,
    )

    marker = "FC_PAGEHIDE_FLUSH_E2E_" + entry.replace("/", "_").replace(".", "_")
    # An unload listener forces the real non-BFCache pagehide path so the test
    # can assert that every speech listener is detached before the document dies.
    page.evaluate("window.addEventListener('unload', function forceFullUnloadForCleanupAssertion() {});")
    with page.expect_navigation(url=base_url + "/__pagehide_result__", wait_until="load", timeout=20000):
        page.evaluate(
            """marker => {
              const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
              consent.checked = true;
              consent.dispatchEvent(new Event('change', { bubbles: true }));
              if (!window.FramecraftBrowserSpeech.isConsentGranted()) {
                throw new Error('explicit consent setup failed');
              }

              sessionStorage.setItem('__fc_pagehide_marker', marker);
              const name = document.getElementById('projectName');
              name.value = marker;
              name.dispatchEvent(new Event('input', { bubbles: true }));

              const state = document.getElementById('saveState').textContent;
              if (state !== 'Menyimpan…') {
                throw new Error('debounced autosave was not pending: ' + state);
              }
              const alreadySaved = Object.keys(localStorage).some(key =>
                String(localStorage.getItem(key) || '').includes(marker));
              if (alreadySaved) throw new Error('marker persisted before pagehide; test did not exercise flush');

              window.addEventListener('pagehide', function recordPagehide(event) {
                const active = window.__fcVoiceListenerAudit.active;
                const checkbox = document.getElementById('fcBrowserSpeechConsentCheckbox');
                const savedAtPagehide = Object.keys(localStorage).some(key =>
                  String(localStorage.getItem(key) || '').includes(marker));
                sessionStorage.setItem('__fc_pagehide_audit', JSON.stringify({
                  persisted: event.persisted === true,
                  savedAtPagehide,
                  consentGranted: window.FramecraftBrowserSpeech.isConsentGranted(),
                  consentChecked: checkbox.checked,
                  activeListeners: active.map(item => item.name + ':' + item.type),
                  saveState: document.getElementById('saveState').textContent
                }));
              }, { once: true });

              location.assign('/__pagehide_result__');
            }""",
            marker,
        )

    result = json.loads(page.locator("#result").inner_text())
    audit = result.get("audit")
    assert isinstance(audit, dict), f"{entry}: pagehide audit was not recorded: {result}"
    assert audit.get("savedAtPagehide") is True, f"{entry}: autosave did not flush on pagehide: {audit}"
    assert result.get("savedAfterNavigation") is True, f"{entry}: project marker missing after navigation"
    assert audit.get("consentGranted") is False, f"{entry}: consent was not revoked: {audit}"
    assert audit.get("consentChecked") is False, f"{entry}: consent checkbox was not cleared: {audit}"
    assert audit.get("persisted") is False, f"{entry}: expected full navigation, not BFCache: {audit}"
    assert audit.get("activeListeners") == [], f"{entry}: speech listeners leaked: {audit}"
    print(f"PASS_PAGEHIDE_E2E {entry}: flush=PASS consent=REVOKED listeners=0 bfcache={audit.get('persisted')}")
    context.close()


def main() -> None:
    handler = partial(Handler, directory=str(ROOT))
    server = ThreadingHTTPServer(("127.0.0.1", 0), handler)
    server.daemon_threads = True
    thread = threading.Thread(target=server.serve_forever, daemon=True)
    thread.start()
    base_url = f"http://127.0.0.1:{server.server_port}"
    try:
        with sync_playwright() as playwright:
            browser = playwright.chromium.launch(headless=True, args=["--no-sandbox"])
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
