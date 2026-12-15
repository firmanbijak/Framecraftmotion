#!/usr/bin/env python3
"""Real Chromium navigation test for pagehide speech teardown and existing autosave."""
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
  class TestUtterance {
    constructor(text) { this.text = text; }
  }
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

  Object.defineProperty(window, 'speechSynthesis', {
    configurable: true, value: synthesis
  });
  Object.defineProperty(window, 'SpeechSynthesisUtterance', {
    configurable: true, value: TestUtterance
  });
  Object.defineProperty(window, '__fcSpeechAudit', {
    value: speech, configurable: false, enumerable: false, writable: false
  });
  Object.defineProperty(window, '__fcVoiceListenerAudit', {
    value: { active, removed }, configurable: false, enumerable: false, writable: false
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
  const storageKeys = [];
  let savedAfterNavigation = false;
  for (let index = 0; index < localStorage.length; index += 1) {
    const key = localStorage.key(index);
    if (key === null) continue;
    storageKeys.push(key);
    if (String(localStorage.getItem(key) || '').includes(marker)) savedAfterNavigation = true;
  }
  document.getElementById('result').textContent = JSON.stringify({
    audit,
    savedAfterNavigation,
    localStorageLength: localStorage.length,
    localStorageKeys: storageKeys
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
        "!!document.getElementById('sceneNarration') && "
        "!!document.getElementById('projectName')",
        timeout=15000,
    )

    marker = "FC_PAGEHIDE_FLUSH_E2E_" + entry.replace("/", "_").replace(".", "_")
    # Force a real full navigation so Chromium dispatches pagehide with persisted=false.
    page.evaluate("window.addEventListener('unload', function forceFullUnloadForCleanupAssertion() {});")
    with page.expect_navigation(url=base_url + "/__pagehide_result__", wait_until="load", timeout=20000):
        page.evaluate(
            """marker => {
              const storyMode = document.getElementById('storyMode');
              if (storyMode) storyMode.value = 'scene';
              const narration = document.getElementById('sceneNarration');
              narration.value = 'Narasi uji pagehide aktif';
              narration.dispatchEvent(new Event('input', { bubbles: true }));

              const name = document.getElementById('projectName');
              name.value = marker;
              name.dispatchEvent(new Event('input', { bubbles: true }));
              if (document.getElementById('saveState').textContent !== 'Menyimpan…') {
                throw new Error('debounced autosave was not pending');
              }
              const markerIsStored = () => {
                for (let index = 0; index < localStorage.length; index += 1) {
                  const key = localStorage.key(index);
                  if (key !== null && String(localStorage.getItem(key) || '').includes(marker)) return true;
                }
                return false;
              };
              if (markerIsStored()) throw new Error('marker persisted before pagehide');

              const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
              consent.checked = true;
              consent.dispatchEvent(new Event('change', { bubbles: true }));
              if (!window.FramecraftBrowserSpeech.isConsentGranted()) {
                throw new Error('explicit consent setup failed');
              }

              const play = document.getElementById('fcBrowserSpeechPlay');
              play.click();
              const speech = window.__fcSpeechAudit;
              if (speech.speakCalls !== 1 || speech.pending.length !== 1 || !speech.speaking) {
                throw new Error('speech did not become active before navigation: ' +
                  JSON.stringify({
                    speakCalls: speech.speakCalls,
                    pending: speech.pending.length,
                    speaking: speech.speaking,
                    supported: window.FramecraftBrowserSpeech.isSupported(),
                    consent: window.FramecraftBrowserSpeech.isConsentGranted(),
                    storyMode: storyMode && storyMode.value,
                    narration: narration.value,
                    status: document.getElementById('fcBrowserSpeechStatus').textContent,
                    playDisabled: play.disabled
                  }));
              }

              window.addEventListener('pagehide', function recordPagehide(event) {
                const listenerAudit = window.__fcVoiceListenerAudit;
                const beforeRestartAttempt = speech.speakCalls;
                play.click();
                const savedAtPagehide = markerIsStored();
                sessionStorage.setItem('__fc_pagehide_audit', JSON.stringify({
                  persisted: event.persisted === true,
                  savedAtPagehide,
                  localStorageLengthAtPagehide: localStorage.length,
                  consentGranted: window.FramecraftBrowserSpeech.isConsentGranted(),
                  consentChecked: consent.checked,
                  speechSpeakCalls: speech.speakCalls,
                  speechCancelCalls: speech.cancelCalls,
                  speechPending: speech.pending.length,
                  speechSpeaking: speech.speaking,
                  restartBlockedAfterTeardown: speech.speakCalls === beforeRestartAttempt,
                  pagehideListenerRemoved: listenerAudit.removed.includes('fcVoiceOnPageHide:pagehide'),
                  activeListeners: listenerAudit.active.map(item => item.name + ':' + item.type),
                  removedListeners: listenerAudit.removed.slice()
                }));
              }, { once: true });

              location.assign('/__pagehide_result__');
            }""",
            marker,
        )

    result = json.loads(page.locator("#result").inner_text())
    audit = result.get("audit")
    assert isinstance(audit, dict), f"{entry}: pagehide audit missing: {result}"
    assert audit.get("persisted") is False, f"{entry}: expected full navigation, not BFCache: {audit}"
    assert audit.get("savedAtPagehide") is True, f"{entry}: existing autosave did not flush on pagehide: {audit}"
    assert result.get("savedAfterNavigation") is True, (
        f"{entry}: project marker missing after navigation: {result}"
    )
    assert audit.get("consentGranted") is False, f"{entry}: consent was not revoked: {audit}"
    assert audit.get("consentChecked") is False, f"{entry}: consent checkbox was not cleared: {audit}"
    assert audit.get("speechSpeakCalls") == 1, f"{entry}: unexpected speech restart during pagehide: {audit}"
    assert audit.get("speechCancelCalls", 0) >= 2, f"{entry}: active speech was not cancelled: {audit}"
    assert audit.get("speechPending") == 0, f"{entry}: active utterance remained pending: {audit}"
    assert audit.get("speechSpeaking") is False, f"{entry}: speech remained active after pagehide: {audit}"
    assert audit.get("restartBlockedAfterTeardown") is True, f"{entry}: play restarted speech after teardown: {audit}"
    assert audit.get("pagehideListenerRemoved") is True, f"{entry}: pagehide listener was not removed: {audit}"
    assert audit.get("activeListeners") == [], f"{entry}: speech listeners leaked: {audit}"

    # The previous document was fully unloaded. A fresh document still requires
    # explicit consent; a Play click alone must not call speechSynthesis.speak().
    page.go_back(wait_until="load", timeout=30000)
    page.wait_for_function(
        "() => !!window.FramecraftBrowserSpeech && "
        "!!document.getElementById('fcBrowserSpeechConsentCheckbox')",
        timeout=15000,
    )
    page.evaluate("""() => {
      const storyMode = document.getElementById('storyMode');
      if (storyMode) storyMode.value = 'scene';
      const narration = document.getElementById('sceneNarration');
      if (narration) narration.value = 'Narasi uji pagehide setelah navigasi';
    }""")
    page.evaluate("""() => {
      const play = document.getElementById('fcBrowserSpeechPlay');
      play.click();
    }""")
    assert page.evaluate("window.FramecraftBrowserSpeech.isConsentGranted()") is False
    assert page.evaluate("window.__fcSpeechAudit.speakCalls") == 0, (
        f"{entry}: speech restarted without fresh explicit consent"
    )
    page.evaluate("""() => {
      const consent = document.getElementById('fcBrowserSpeechConsentCheckbox');
      consent.checked = true;
      consent.dispatchEvent(new Event('change', { bubbles: true }));
      document.getElementById('fcBrowserSpeechPlay').click();
    }""")
    assert page.evaluate("window.__fcSpeechAudit.speakCalls") == 1, (
        f"{entry}: explicit consent did not enable local preview speech"
    )

    print(
        f"PASS_PAGEHIDE_E2E {entry}: active-speech-cancelled, consent-revoked, "
        "pagehide-listener-removed, no-restart-without-consent, existing-autosave-flushed"
    )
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
