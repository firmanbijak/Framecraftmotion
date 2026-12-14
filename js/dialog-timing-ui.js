(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module === 'object' && module && module.exports) module.exports = api;
  if (root && typeof root === 'object') {
    try {
      if (!Object.getOwnPropertyDescriptor(root, 'FramecraftDialogTimingUI') &&
          !('FramecraftDialogTimingUI' in root)) {
        Object.defineProperty(root, 'FramecraftDialogTimingUI', {
          value: api, enumerable: false, writable: false, configurable: false
        });
      }
    } catch (_) {
      // Optional API publication must not affect the editor or timing boundary.
    }
  }
  if (root && root.document && typeof root.document.getElementById === 'function') {
    try {
      api.mount(root.document, root.FramecraftV8DialogTiming);
    } catch (_) {
      const editorRoot = root.document.getElementById('fc-dialog-editor');
      if (editorRoot && editorRoot.parentNode) {
        const notice = root.document.createElement('p');
        notice.className = 'note';
        notice.setAttribute('role', 'status');
        notice.textContent = 'V8-4 timing tidak tersedia. Tidak ada estimasi atau data yang dikirim.';
        editorRoot.parentNode.appendChild(notice);
      }
    }
  }
})(typeof globalThis === 'object' ? globalThis : this, function () {
  'use strict';

  const SPEAKER_IDS = Object.freeze(['speaker-1', 'speaker-2']);

  function blocked(code) {
    return { ok: false, status: 'BLOCKED', code: code };
  }

  function buildInput(speakers, turns, rateWpm, gapMs) {
    if (!Array.isArray(speakers) || speakers.length !== 2 || !Array.isArray(turns)) return null;
    for (let index = 0; index < SPEAKER_IDS.length; index++) {
      const speaker = speakers[index];
      if (!speaker || speaker.id !== SPEAKER_IDS[index] ||
          typeof speaker.name !== 'string' || !speaker.name.trim()) return null;
    }
    const mappedTurns = [];
    for (let index = 0; index < turns.length; index++) {
      const turn = turns[index];
      if (!turn || typeof turn.id !== 'string' ||
          SPEAKER_IDS.indexOf(turn.speakerId) < 0 || typeof turn.text !== 'string') return null;
      mappedTurns.push({
        id: turn.id,
        speaker: turn.speakerId,
        text: turn.text
      });
    }
    return { rateWpm: rateWpm, gapMs: gapMs, turns: mappedTurns };
  }

  function calculate(speakers, turns, rateWpm, gapMs, timingApi) {
    const input = buildInput(speakers, turns, rateWpm, gapMs);
    if (!input) return blocked('INVALID_EDITOR_STATE');
    if (!timingApi || typeof timingApi.calculate !== 'function') return blocked('TIMING_UNAVAILABLE');
    try {
      return timingApi.calculate(input);
    } catch (_) {
      return blocked('TIMING_UNAVAILABLE');
    }
  }

  function formatMs(value) {
    if (!Number.isSafeInteger(value) || value < 0) return '—';
    const seconds = Math.floor(value / 1000);
    const hundredths = Math.floor((value % 1000) / 10);
    return String(seconds) + '.' + String(hundredths).padStart(2, '0') + 's';
  }

  function mount(doc, timingApi) {
    if (!doc || typeof doc.createElement !== 'function' ||
        typeof doc.getElementById !== 'function') return null;
    const editorRoot = doc.getElementById('fc-dialog-editor');
    if (!editorRoot || !editorRoot.parentNode ||
        typeof editorRoot.querySelectorAll !== 'function') return null;
    if (doc.getElementById('fc-dialog-timing')) return null;

    const host = editorRoot.parentNode;
    const panel = doc.createElement('section');
    panel.id = 'fc-dialog-timing';
    panel.className = 'section panel fc-dialog-timing';
    panel.setAttribute('aria-labelledby', 'fc-dialog-timing-title');

    const title = doc.createElement('h3');
    title.id = 'fc-dialog-timing-title';
    title.textContent = 'Estimasi durasi & subtitle · V8-4';
    const intro = doc.createElement('p');
    intro.className = 'note';
    intro.textContent = 'Hitung perkiraan dari teks dialog dan kecepatan kata/menit. Subtitle mengikuti teks dialog; hasil bukan pengukuran audio.';
    const options = doc.createElement('div');
    options.className = 'fc-v84-options';

    function field(labelText, id, min, max, value) {
      const label = doc.createElement('label');
      label.className = 'fc-v84-field';
      label.textContent = labelText;
      const input = doc.createElement('input');
      input.id = id;
      input.type = 'number';
      input.min = String(min);
      input.max = String(max);
      input.step = '1';
      input.value = String(value);
      label.appendChild(input);
      return { label: label, input: input };
    }

    const rate = field('Kecepatan bicara (kata/menit)', 'fc-v84-rate', 60, 300, 150);
    const gap = field('Jeda antar giliran (ms)', 'fc-v84-gap', 0, 5000, 0);
    options.appendChild(rate.label);
    options.appendChild(gap.label);

    const actions = doc.createElement('div');
    actions.className = 'actions';
    const calculateButton = doc.createElement('button');
    calculateButton.type = 'button';
    calculateButton.className = 'primary';
    calculateButton.textContent = 'Hitung durasi & subtitle';
    actions.appendChild(calculateButton);

    const status = doc.createElement('p');
    status.className = 'note';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    status.textContent = timingApi && typeof timingApi.calculate === 'function'
      ? 'Belum dihitung. Lengkapi dialog, lalu hitung estimasi.'
      : 'BLOCKED: modul timing tidak tersedia. Tidak ada estimasi yang dibuat.';
    const results = doc.createElement('ol');
    results.className = 'fc-v84-results';
    results.setAttribute('aria-label', 'Hasil timing dan subtitle per giliran');
    const policy = doc.createElement('p');
    policy.className = 'note';
    policy.textContent = 'Text-only estimate · audio tidak diukur atau dibuat · provider, backend, network dan paid API tetap OFF. NO NOSE: REVIEW_REQUIRED; tidak ada approval visual/rig.';

    panel.appendChild(title);
    panel.appendChild(intro);
    panel.appendChild(options);
    panel.appendChild(actions);
    panel.appendChild(status);
    panel.appendChild(results);
    panel.appendChild(policy);
    host.appendChild(panel);

    const listeners = [];
    let destroyed = false;
    function listen(target, eventName, handler) {
      target.addEventListener(eventName, handler);
      listeners.push([target, eventName, handler]);
    }
    function clear(message) {
      results.replaceChildren();
      status.textContent = message;
    }
    function collect() {
      const speakerNodes = editorRoot.querySelectorAll('.fc-dialog-speaker-name');
      const turnNodes = editorRoot.querySelectorAll('.fc-dialog-turn');
      const speakers = Array.from(speakerNodes).map(function (node, index) {
        return { id: SPEAKER_IDS[index], name: node.value };
      });
      const turns = Array.from(turnNodes).map(function (item) {
        const id = item.getAttribute('data-turn-id');
        const select = item.querySelector('[data-role="speaker"]');
        const text = item.querySelector('[data-role="dialogue"]');
        return {
          id: id,
          speakerId: select ? select.value : null,
          text: text ? text.value : null
        };
      });
      return { speakers: speakers, turns: turns };
    }
    function runCalculation() {
      results.replaceChildren();
      status.textContent = 'Menghitung estimasi…';
      const current = collect();
      const result = calculate(
        current.speakers, current.turns,
        Number(rate.input.value), Number(gap.input.value), timingApi
      );
      if (!result || result.ok !== true || result.status !== 'ESTIMATED' ||
          !Array.isArray(result.turns) || result.turns.length !== current.turns.length) {
        status.textContent = 'BLOCKED: ' + (result && typeof result.code === 'string' ? result.code : 'INVALID_RESULT') +
          '. Periksa dialog dan batas input; hasil lama dibuang.';
        return;
      }
      const names = new Map(current.speakers.map(function (speaker) {
        return [speaker.id, speaker.name];
      }));
      for (let index = 0; index < result.turns.length; index++) {
        const turn = result.turns[index];
        if (!turn || !turn.subtitle || typeof turn.subtitle.text !== 'string') {
          results.replaceChildren();
          status.textContent = 'BLOCKED: INVALID_RESULT. Tidak ada hasil parsial yang ditampilkan.';
          return;
        }
        const item = doc.createElement('li');
        const heading = doc.createElement('strong');
        heading.textContent = 'Giliran ' + turn.order + ' · ' + (names.get(turn.speaker) || turn.speaker);
        const timing = doc.createElement('p');
        timing.textContent = formatMs(turn.startMs) + ' – ' + formatMs(turn.endMs) +
          ' · ' + formatMs(turn.durationMs);
        const subtitle = doc.createElement('p');
        subtitle.textContent = 'Subtitle: ' + turn.subtitle.text;
        item.appendChild(heading);
        item.appendChild(timing);
        item.appendChild(subtitle);
        results.appendChild(item);
      }
      status.textContent = 'ESTIMATED · total ' + formatMs(result.totalDurationMs) +
        ' · metode hitung kata/WPM, bukan durasi audio terukur.';
    }
    function invalidate() {
      if (destroyed) return;
      clear('Dialog atau pengaturan berubah. Hitung ulang untuk memperbarui estimasi.');
    }
    listen(calculateButton, 'click', runCalculation);
    listen(editorRoot, 'input', invalidate);
    listen(editorRoot, 'change', invalidate);
    listen(rate.input, 'input', invalidate);
    listen(gap.input, 'input', invalidate);

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      for (let index = 0; index < listeners.length; index++) {
        listeners[index][0].removeEventListener(listeners[index][1], listeners[index][2]);
      }
      listeners.length = 0;
      results.replaceChildren();
      panel.remove();
    }
    if (doc.defaultView && typeof doc.defaultView.addEventListener === 'function') {
      listen(doc.defaultView, 'pagehide', destroy);
    }
    return Object.freeze({ destroy: destroy, calculate: runCalculation, panel: panel });
  }

  return Object.freeze({ buildInput: buildInput, calculate: calculate, formatMs: formatMs, mount: mount });
});
