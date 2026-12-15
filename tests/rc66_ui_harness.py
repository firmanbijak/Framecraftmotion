"""Public-UI-only helpers for RC66 browser regression tests.

Only the five approved QA bridge helpers are used: freshProject, goStep,
window.project, fcAuditCapabilities, and options. Project mutation is performed
on detached fixtures and committed through the visible JSON import control.
"""
import json

def install_accept_dialogs(page):
    if not getattr(page, "_fc_qa_accept_dialogs", False):
        page.on("dialog", lambda dialog: dialog.accept())
        page._fc_qa_accept_dialogs = True

def fresh_project(page, name, scene_count=1, duration=2, codes=None,
                  story_mode="off", story_text="", creative_mode="manual",
                  content_type="Motivasi", storyboard_imported=False):
    codes = list(codes or [])
    return page.evaluate(
        """({name,sceneCount,duration,codes,storyMode,storyText,creativeMode,
             contentType,storyboardImported}) => {
          const p = freshProject();
          const template = p.scenes[0];
          p.name = name;
          p.ratio = "9:16";
          p.contentType = contentType;
          p.storyMode = storyMode;
          p.storyText = storyText;
          p.storyboardImported = !!storyboardImported;
          p.batchSize = 3;
          p.creative = {
            ...p.creative,
            brief: "Synthetic QA narrative",
            mode: creativeMode,
            language: "Indonesia",
            targetDuration: String(duration * sceneCount),
            sceneMode: "Manual",
            fixedCount: sceneCount,
            ideaCount: 3,
            qualityEnabled: true
          };
          p.scenes = Array.from({length: sceneCount}, (_, i) => ({
            ...template,
            id: "rc66-qa-" + (i + 1),
            name: "QA scene " + (i + 1),
            duration,
            description: "Synthetic visual scene " + (i + 1),
            narration: "",
            transition: "Hard cut",
            code: codes[i] || ""
          }));
          return p;
        }""",
        {
            "name": name, "sceneCount": scene_count, "duration": duration,
            "codes": codes, "storyMode": story_mode, "storyText": story_text,
            "creativeMode": creative_mode, "contentType": content_type,
            "storyboardImported": storyboard_imported
        }
    )

def import_project(page, project):
    install_accept_dialogs(page)
    page.locator("#importFile").set_input_files({
        "name": "rc66-public-ui-fixture.json",
        "mimeType": "application/json",
        "buffer": json.dumps(project, ensure_ascii=False).encode("utf-8")
    })
    page.wait_for_function("document.getElementById('importFile').value === ''", timeout=10000)
    page.wait_for_function(
        "name => !!window.project && window.project.name === name",
        arg=project["name"], timeout=15000
    )
    return project_snapshot(page)

def project_snapshot(page):
    return page.evaluate("() => window.project ? JSON.parse(JSON.stringify(window.project)) : null")

def storage_snapshot(page):
    return page.evaluate(
        "() => JSON.stringify(Object.keys(localStorage).sort().map(k => [k, localStorage.getItem(k)]))"
    )

def project_storage_key(page):
    return page.evaluate("""() => {
      for (const key of Object.keys(localStorage)) {
        const raw = localStorage.getItem(key);
        try {
          const value = JSON.parse(raw);
          if (value && Array.isArray(value.scenes) && typeof value.name === "string") return key;
        } catch (_) {}
      }
      return null;
    }""")

def set_clipboard_read(page, raw):
    page.evaluate("""raw => {
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {readText: async () => raw, writeText: async () => true}
      });
    }""", raw)

def capture_clipboard_write(page):
    page.evaluate("""() => {
      window.qaClipboardWrite = "";
      Object.defineProperty(navigator, "clipboard", {
        configurable: true,
        value: {
          readText: async () => "",
          writeText: async value => { window.qaClipboardWrite = String(value); return true; }
        }
      });
    }""")

def go_step(page, number):
    steps = page.locator("#uxSteps button.step")
    if steps.count() > number:
        target = steps.nth(number)
        if target.is_visible():
            target.click()
            page.locator(f'.step-page[data-page="{number}"]').wait_for(state="visible")
            return
    page.evaluate("n => goStep(n, false)", number)

def choose_option(page, element_id, preferred):
    values = page.evaluate("id => options(id)", element_id)
    if not values:
        raise AssertionError("No public options for " + element_id)
    value = preferred if preferred in values else values[0]
    page.locator("#" + element_id).select_option(value)
    return value

def configure_export(page, engine="realtime", fmt="webm", resolution="854", fps="24"):
    choose_option(page, "videoScope", "all")
    choose_option(page, "videoEngine", engine)
    choose_option(page, "videoFormat", fmt)
    choose_option(page, "videoResolution", resolution)
    choose_option(page, "videoFPS", fps)
    if not page.locator("#downloadVideoBtn").is_enabled():
        raise AssertionError("Visible export action is disabled: " + page.locator("#videoSummary").inner_text())

def open_project_menu(page):
    if not page.locator(".project-menu").evaluate("e => e.open"):
        page.locator(".project-menu summary").click()

def click_project_action(page, element_id):
    open_project_menu(page)
    page.locator("#" + element_id).click()

def click_project_menu_button(page, accessible_name):
    open_project_menu(page)
    button = page.get_by_role("button", name=accessible_name, exact=True)
    if not button.is_visible():
        raise AssertionError("Project menu button is not visible: " + accessible_name)
    button.click()
    return button

def scene_html(fill="#345678", stateful=False, extra_script=""):
    if stateful:
        draw = """let n=0;window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||480;c.height=size?.height||854;const g=c.getContext("2d");g.fillStyle="rgb("+(++n)+",0,0)";g.fillRect(0,0,c.width,c.height)};"""
    else:
        draw = """window.renderAt=(t,size)=>{const c=document.querySelector("canvas");c.width=size?.width||480;c.height=size?.height||854;const g=c.getContext("2d");g.fillStyle=""" + json.dumps(fill) + """;g.fillRect(0,0,c.width,c.height)};"""
    return "<!doctype html><html><head></head><body><canvas></canvas><script>" + draw + extra_script + "</script></body></html>"
