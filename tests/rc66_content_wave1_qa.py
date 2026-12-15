"""Wave1 prompt, option, import and backup regression through public UI only."""
import functools, hashlib, http.server, json, pathlib, subprocess, threading, traceback
from playwright.sync_api import sync_playwright
from rc66_ui_harness import (
    fresh_project, import_project, project_snapshot, click_project_action,
    capture_clipboard_write, set_clipboard_read, go_step
)

root = pathlib.Path.cwd()
out = root / "evidence" / "content-wave1"
out.mkdir(parents=True, exist_ok=True)
result = {
    "tested_sha": subprocess.check_output(["git", "rev-parse", "HEAD"], text=True).strip(),
    "source_sha256": hashlib.sha256((root / "index.html").read_bytes()).hexdigest(),
    "rows": [], "page_errors": [], "status": "FAIL"
}
def record(name, **data):
    result["rows"].append({"name": name, "status": "PASS", **data})
def save():
    (out / "result.json").write_text(json.dumps(result, ensure_ascii=False, indent=2))

LEGACY = [
    "Otomatis (diatur AI)", "Motivasi", "Fakta Unik", "Tips Praktis", "Cerita Kisah",
    "Pain-Gain", "Pembandingan Dua Hal", "Edukasi", "Iklan Produk", "Promosi Bisnis",
    "Brand Awareness", "Konten Viral", "Explainer", "Dokumenter", "Hiburan & Komedi",
    "Custom", "Short film / storytelling", "Social media / Reels / TikTok",
    "YouTube explainer", "Educational animation", "Product advertisement",
    "Brand / logo reveal", "Infographic / data visualization", "Music visualizer",
    "Game / simulation", "Background loop", "Custom / sesuai deskripsi"
]
TYPES = {
    "Bikin Penasaran": [5, 10, 50, 15, 10],
    "Tebak & Jawab": [5, 15, 35, 15, 20],
    "Hitung Mundur & Ranking": [5, 10, 50, 15, 10],
    "Bongkar Mitos": [5, 10, 45, 15, 15]
}
BEATS = {
    "Bikin Penasaran": ["Hook", "Context", "Clues", "Reveal", "Close"],
    "Tebak & Jawab": ["Hook", "Question", "Clues", "Answer", "Explanation"],
    "Hitung Mundur & Ranking": ["Hook", "Context", "Countdown", "Reveal", "Close"],
    "Bongkar Mitos": ["Hook", "Context", "Evidence", "Verdict", "Close"]
}

def close_style_gallery(page):
    close = page.locator("#sfClose")
    if close.count() and close.is_visible():
        close.click()

def configured_fixture(page, name, typ, seconds, mode="ai", auto=False):
    value = "Otomatis (diatur AI)" if auto else typ
    p = fresh_project(
        page, name, 5, seconds // 5,
        story_mode="story" if mode != "off" else "off",
        story_text="Synthetic source narrative with evidence and complete payoff.",
        creative_mode=mode, content_type=value
    )
    p["palette"] = "Pastel soft"
    p["creative"].update({
        "brief": "Synthetic visual puzzle about five paper bridges",
        "mode": mode,
        "language": "Indonesia",
        "targetDuration": str(seconds),
        "sceneMode": "Manual",
        "fixedCount": 5,
        "template": "Storytelling",
        "character": "Tanpa karakter",
        "creativeTempo": "Normal / balanced",
        "creativeTransition": "Hard cut",
        "cta": "Tanpa CTA",
        "visualQuality": "Simple & Clean",
        "animationEnergy": "Balanced",
        "qualityEnabled": True,
        "styleProfile": "motion-graphics@1"
    })
    for i, scene in enumerate(p["scenes"], 1):
        scene["description"] = "Synthetic visual beat " + str(i)
        scene["narration"] = "Synthetic narration " + str(i)
    return p

def creative_settings(typ):
    return {
        "contentType": typ, "language": "Indonesia", "style": "Cinematic",
        "template": "Storytelling", "character": "Tanpa karakter",
        "brandColors": "Pastel soft", "tempo": "Normal / balanced",
        "transition": "Hard cut", "cta": "Tanpa CTA",
        "visualQuality": "Simple & Clean", "animationEnergy": "Balanced",
        "styleProfile": "motion-graphics@1"
    }

def ideas_payload(typ):
    settings = creative_settings(typ)
    ideas = []
    for i in range(1, 4):
        ideas.append({
            "id": "qa-idea-" + str(i), "title": "Idea " + str(i),
            "hook": "Question", "synopsis": "Synthetic synopsis",
            "narrative": "Synthetic source with complete payoff",
            "visualDirection": "Visuals", "ending": "Payoff", "cta": "",
            "creativeSettings": settings,
            "attention": {
                "hookType": "question", "curiosity": "challenge",
                "payoff": "answer", "shareReason": "meaningful insight"
            },
            "verificationNotes": []
        })
    return json.dumps({"schemaVersion": "ideas-1.0", "ideas": ideas}, ensure_ascii=False)

def beat_budget(typ, seconds):
    weights = TYPES[typ]
    total = seconds * 1000
    cumulative = 0
    previous = 0
    result = []
    for name, weight in zip(BEATS[typ], weights):
        cumulative += weight
        end = round(total * cumulative / 90)
        result.append({"name": name, "ms": end - previous})
        previous = end
    return result

def storyboard_payload(typ, seconds):
    beats = beat_budget(typ, seconds)
    scenes = []
    for i, beat in enumerate(beats, 1):
        scenes.append({
            "id": i, "title": "QA " + beat["name"], "duration": beat["ms"] / 1000,
            "role": beat["name"], "narration": "Narrative",
            "visual": "Synthetic visual", "motion": "Movement", "camera": "Framing",
            "tempo": "Normal / balanced", "transition": "Hard cut",
            "startState": "Start", "endState": "End", "attentionRole": beat["name"],
            "focalPoint": "Subject", "beatPurpose": "Progress",
            "screenText": "", "visualChange": "Change", "openLoop": "", "payoffRef": ""
        })
    return json.dumps({
        "title": "Wave1 synthetic QA",
        "creativeSettings": creative_settings(typ),
        "storyBible": {},
        "attentionPlan": {
            "hook": "Question", "openQuestion": "Question", "payoff": "Answer",
            "shareReason": "Insight", "cta": "", "loopIntent": "", "verificationNotes": []
        },
        "scenes": scenes
    }, ensure_ascii=False)

def copied_prompt(page):
    return page.evaluate("() => window.qaClipboardWrite")

def issue_copy(page, button_id):
    capture_clipboard_write(page)
    page.locator("#" + button_id).click()
    page.wait_for_function("window.qaClipboardWrite.length > 0", timeout=15000)
    return copied_prompt(page)

def paste_storyboard(page, raw):
    # Exercise the visible clipboard fallback rather than relying on a browser
    # clipboard permission that may be unavailable in CI.
    set_clipboard_read(page, "")
    page.locator("#pasteStoryboard").click()
    page.wait_for_function("document.getElementById('clipboardDialog').open", timeout=10000)
    page.locator("#nativePasteTarget").fill(raw)
    page.wait_for_function(
        "() => document.getElementById('clipStatus').textContent.trim().length > 0 || document.getElementById('storyboardStatus').textContent.trim().length > 0",
        timeout=10000
    )
    if page.locator("#clipboardDialog").evaluate("e => e.open"):
        page.locator("#clipClose").click()

try:
    assert subprocess.check_output(["git", "show", "HEAD:index.html"]) == (root / "index.html").read_bytes()
    server = http.server.ThreadingHTTPServer(
        ("127.0.0.1", 0),
        functools.partial(http.server.SimpleHTTPRequestHandler, directory=str(root))
    )
    threading.Thread(target=server.serve_forever, daemon=True).start()
    with sync_playwright() as pw:
        browser = pw.chromium.launch(channel="chromium")
        result["browser"] = browser.version
        context = browser.new_context(viewport={"width": 1440, "height": 900}, accept_downloads=True)
        page = context.new_page()
        page.on("pageerror", lambda error: result["page_errors"].append(str(error)))
        page.goto("http://127.0.0.1:" + str(server.server_port) + "/index.html", wait_until="load")

        all_values = page.evaluate("() => options('contentType')")
        assert all_values == LEGACY + list(TYPES), all_values
        for value in all_values:
            fixture = fresh_project(page, "Wave1 option " + value, 1, 2, content_type=value)
            import_project(page, fixture)
            close_style_gallery(page)
            snapshot = project_snapshot(page)
            assert snapshot["contentType"] == value
            assert page.locator("#contentType").input_value() == value
            visible = page.evaluate(
                "() => [...document.querySelector('#contentType').options].filter(o => !o.hidden).map(o => o.value)"
            )
            expected_visible = [
                x for x in all_values
                if x in LEGACY[:16] or x in TYPES or x == value
            ]
            assert visible == expected_visible, {"value": value, "visible": visible, "expected": expected_visible}
            with page.expect_download(timeout=15000) as download_info:
                click_project_action(page, "exportBtn")
            backup_path = out / ("backup-" + str(all_values.index(value)) + ".json")
            download_info.value.save_as(backup_path)
            backup = json.loads(backup_path.read_text())
            assert backup["contentType"] == value
            record("public JSON backup roundtrip and option visibility " + value)

        # The four Wave1 entries remain selectable when their DOM positions change.
        page.locator("#contentType").evaluate("""select=>{
          const option=[...select.options].find(x=>x.value==='Bongkar Mitos');
          select.prepend(option);
          select.value='Bongkar Mitos';
          select.dispatchEvent(new Event('change',{bubbles:true}));
        }""")
        assert page.locator("#contentType").input_value() == "Bongkar Mitos"
        assert page.evaluate("() => window.project.contentType") == "Bongkar Mitos"
        selected_values = page.locator("#contentType").evaluate("(select)=>Array.from(select.selectedOptions, option=>option.value)")
        assert page.locator("#contentType").is_visible()
        assert selected_values == ["Bongkar Mitos"], selected_values
        record("Wave1 option selection is value-based after DOM reorder")

        for typ, weights in TYPES.items():
            for seconds in (60, 90):
                fixture = configured_fixture(page, "Wave1 " + typ + " " + str(seconds), typ, seconds, "ai", False)
                import_project(page, fixture)
                close_style_gallery(page)
                prompt1 = issue_copy(page, "creativeStart")
                assert "WAVE 1 CONTENT CONTRACT" in prompt1 and typ + ":" in prompt1
                assert "EXACT RESPONSE SCHEMA" in prompt1 and '"schemaVersion": "ideas-1.0"' in prompt1

                set_clipboard_read(page, ideas_payload(typ))
                page.locator("#pasteIdeas").click()
                page.wait_for_function("document.querySelectorAll('#ideaCards .idea-card').length === 3", timeout=15000)
                page.locator("#ideaCards .idea-card").first.click()
                # The ideas paste replaced navigator.clipboard. Re-arm the public
                # write observer before Select Idea copies the P2 storyboard prompt.
                capture_clipboard_write(page)
                page.locator("#selectIdea").click()
                page.wait_for_function("window.qaClipboardWrite.includes('attentionPlan')", timeout=15000)
                prompt2 = copied_prompt(page)
                assert "WAVE 1 CONTENT CONTRACT" in prompt2 and typ + ":" in prompt2
                assert "STORYBOARD BEAT BUDGET (" + str(seconds) + "s total" in prompt2
                assert "No CTA, including hidden engagement prompts." in prompt2
                assert '"attentionPlan"' in prompt2

                payload = storyboard_payload(typ, seconds)
                invalid = json.loads(payload)
                invalid["scenes"][0]["duration"] += 0.001
                # Each paste consumes a one-shot P2 request context; re-issue it
                # through the visible copy control before testing rejection.
                issue_copy(page, "copyStoryboard")
                before = project_snapshot(page)
                paste_storyboard(page, json.dumps(invalid))
                page.wait_for_function(
                    "() => document.getElementById('storyboardStatus').textContent.toLowerCase().includes('durasi') || document.getElementById('clipStatus').textContent.toLowerCase().includes('durasi')",
                    timeout=10000
                )
                assert project_snapshot(page) == before

                invalid = json.loads(payload)
                invalid["attentionPlan"]["cta"] = "Follow akun"
                issue_copy(page, "copyStoryboard")
                paste_storyboard(page, json.dumps(invalid))
                page.wait_for_function(
                    "() => document.getElementById('storyboardStatus').textContent.toLowerCase().includes('cta') || document.getElementById('clipStatus').textContent.toLowerCase().includes('cta')",
                    timeout=10000
                )
                assert project_snapshot(page) == before

                # Re-issue the P2 prompt through the visible control before a valid paste.
                prompt2 = issue_copy(page, "copyStoryboard")
                paste_storyboard(page, payload)
                page.wait_for_function(
                    "() => document.getElementById('storyboardStatus').textContent.startsWith('Berhasil:')",
                    timeout=30000
                )
                snapshot = project_snapshot(page)
                assert snapshot["storyboardImported"] is True
                assert len(snapshot["scenes"]) == 5
                assert sum(scene["duration"] for scene in snapshot["scenes"]) == seconds
                if snapshot.get("creative", {}).get("effective"):
                    assert snapshot["creative"]["effective"]["contentType"] == typ

                go_step(page, 4)
                prompt3 = issue_copy(page, "copyBatch")
                assert "CONTENT CONTRACT (context only;" in prompt3
                assert "Framecraft shared batch 1.0" in prompt3
                # The selected type is emitted in the structured P3 settings.
                assert '"contentType":"' + typ + '"' in prompt3

                go_step(page, 0)
                page.locator("#creativeBrief").fill("Changed after storyboard import")
                page.wait_for_timeout(1100)
                summary = page.locator("#videoSummary").inner_text()
                assert "Storyboard perlu diperbarui" in summary, summary
                record(
                    typ + " " + str(seconds) + "s P1/P2/P3, exact beat budget, invalid imports, backup lock and stale guard",
                    beats=beat_budget(typ, seconds)
                )

        # An unresolved Auto choice must describe all four Wave1 contracts in manual and no-narration modes.
        for typ in TYPES:
            for mode in ("manual", "off"):
                fixture = configured_fixture(page, "Wave1 unresolved " + typ + " " + mode, typ, 60, mode, True)
                import_project(page, fixture)
                close_style_gallery(page)
                prompt = issue_copy(page, "creativeStart")
                for contract in TYPES:
                    assert contract + ":" in prompt, {"mode": mode, "prompt": prompt}
                if mode == "off":
                    assert "No spoken narration; narration fields empty." in prompt
                record(typ + " unresolved Auto " + mode + " prompt catalog")

        for width, height in [(1440, 900), (1280, 800), (390, 844), (360, 800)]:
            page.set_viewport_size({"width": width, "height": height})
            fixture = configured_fixture(page, "Wave1 responsive", "Bikin Penasaran", 60, "ai", False)
            import_project(page, fixture)
            close_style_gallery(page)
            for typ in TYPES:
                page.locator("#contentType").select_option(typ)
                assert page.evaluate("() => window.project.contentType") == typ
                assert page.evaluate("() => document.documentElement.scrollWidth <= innerWidth + 1")
            page.locator("#contentType").scroll_into_view_if_needed()
            page.screenshot(path=str(out / ("options-" + str(width) + ".png")))
            record(str(width) + "x" + str(height) + " selectable Wave1 options without overflow")

        assert not result["page_errors"], result["page_errors"]
        browser.close()
    server.shutdown()
    result["status"] = "PASS"
except Exception:
    result["error"] = traceback.format_exc()
finally:
    save()
    print(json.dumps(result, ensure_ascii=False))
if result["status"] != "PASS":
    raise SystemExit(1)
