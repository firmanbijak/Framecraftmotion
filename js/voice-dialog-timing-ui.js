(function (root, factory) {
  'use strict';

  var api = factory();
  if (typeof module === 'object' && module && module.exports) {
    module.exports = api;
  }
  if (root && root.document) {
    api.mount(root.document, root.FramecraftV8DialogTiming);
  }
}(typeof globalThis === 'object' ? globalThis : null, function () {
  'use strict';

  var MAX_TURNS = 100;

  function blocked(code) {
    return Object.freeze({ ok: false, status: 'BLOCKED', code: code });
  }

  function buildTurnsFromEditor(editorRoot) {
    if (!editorRoot || editorRoot.id !== 'fc-dialog-editor' ||
        typeof editorRoot.querySelectorAll !== 'function') {
      return blocked('EDITOR_UNAVAILABLE');
    }

    var items = editorRoot.querySelectorAll('.fc-dialog-turn');
    if (!items || typeof items.length !== 'number') {
      return blocked('EDITOR_UNAVAILABLE');
    }
    if (items.length < 1) return blocked('EMPTY_DIALOGUE');
    if (items.length > MAX_TURNS) return blocked('TURN_LIMIT');

    var turns = [];
    for (var index = 0; index < items.length; index += 1) {
      var item = items[index];
      if (!item || typeof item.getAttribute !== 'function' ||
          typeof item.querySelector !== 'function') {
        return blocked('EDITOR_UNAVAILABLE');
      }

      var id = item.getAttribute('data-turn-id');
      var dialogue = item.querySelector('textarea[data-role="dialogue"]');
      var speaker = item.querySelector('select[data-role="speaker"]');
      if (typeof id !== 'string' || !dialogue || !speaker ||
          typeof dialogue.value !== 'string' || typeof speaker.value !== 'string') {
        return blocked('EDITOR_UNAVAILABLE');
      }

      turns.push({
        id: id,
        speaker: speaker.value,
        text: dialogue.value
      });
    }

    return Object.freeze({ ok: true, turns: Object.freeze(turns) });
  }

  function calculateFromEditor(editorRoot, rateWpm, gapMs, timing) {
    if (!timing || typeof timing.calculate !== 'function') {
      return blocked('TIMING_UNAVAILABLE');
    }
    var built = buildTurnsFromEditor(editorRoot);
    if (!built.ok) return built;
    return timing.calculate({
      rateWpm: rateWpm,
      gapMs: gapMs,
      turns: built.turns
    });
  }

  function formatTime(value) {
    if (!Number.isSafeInteger(value) || value < 0) return '';
    var hours = Math.floor(value / 3600000);
    var minutes = Math.floor((value % 3600000) / 60000);
    var seconds = Math.floor((value % 60000) / 1000);
    var milliseconds = value % 1000;
    function pad(number, width) {
      return String(number).padStart(width, '0');
    }
    return pad(hours, 2) + ':' + pad(minutes, 2) + ':' +
      pad(seconds, 2) + ',' + pad(milliseconds, 3);
  }

  function element(doc, tag, className, text) {
    var node = doc.createElement(tag);
    if (className) node.className = className;
    if (text !== undefined) node.textContent = text;
    return node;
  }

  function mount(doc, timing) {
    if (!doc || !timing || typeof timing.calculate !== 'function') return null;
    var page = doc.querySelector('.page-scenes');
    if (!page || doc.getElementById('fc-v8-4-dialog-timing')) return null;

    var panel = element(doc, 'section', 'section panel fc-v8-4-timing');
    panel.id = 'fc-v8-4-dialog-timing';
    panel.style.gridColumn = '1 / -1';

    var head = element(doc, 'div', 'head');
    head.appendChild(element(doc, 'h2', '', 'Timing & subtitle dialog'));
    head.appendChild(element(doc, 'span', 'pill', 'V8-4 · ESTIMATE'));
    panel.appendChild(head);
    panel.appendChild(element(
      doc,
      'p',
      'intro',
      'Timing dihitung dari giliran pada editor dialog dua karakter V8-3. Tidak ada kolom dialog kedua.'
    ));

    var controls = element(doc, 'div', 'two');
    var rateField = element(doc, 'div', 'field');
    var rateLabel = element(doc, 'label', '', 'Kecepatan bicara (kata/menit)');
    rateLabel.htmlFor = 'fc-v8-4-rate';
    var rate = element(doc, 'input');
    rate.id = 'fc-v8-4-rate';
    rate.type = 'number';
    rate.min = '60';
    rate.max = '300';
    rate.step = '1';
    rate.value = '150';
    rateField.appendChild(rateLabel);
    rateField.appendChild(rate);

    var gapField = element(doc, 'div', 'field');
    var gapLabel = element(doc, 'label', '', 'Jeda antar-giliran (ms)');
    gapLabel.htmlFor = 'fc-v8-4-gap';
    var gap = element(doc, 'input');
    gap.id = 'fc-v8-4-gap';
    gap.type = 'number';
    gap.min = '0';
    gap.max = '5000';
    gap.step = '1';
    gap.value = '0';
    gapField.appendChild(gapLabel);
    gapField.appendChild(gap);

    controls.appendChild(rateField);
    controls.appendChild(gapField);
    panel.appendChild(controls);

    var run = element(doc, 'button', 'primary full', 'Hitung timing & subtitle');
    run.type = 'button';
    panel.appendChild(run);

    var status = element(doc, 'p', 'note', 'Belum dihitung.');
    status.id = 'fc-v8-4-status';
    status.setAttribute('role', 'status');
    status.setAttribute('aria-live', 'polite');
    panel.appendChild(status);

    var summary = element(doc, 'p', 'note', '');
    summary.id = 'fc-v8-4-summary';
    panel.appendChild(summary);

    var output = element(doc, 'ol', 'fc-v8-4-cues');
    output.id = 'fc-v8-4-cues';
    output.hidden = true;
    panel.appendChild(output);

    panel.appendChild(element(
      doc,
      'p',
      'note',
      'ESTIMATED saja: bukan pengukuran audio. Tidak membuat atau memutar audio, tidak menghubungkan provider, dan tidak menyimpan dialog ke proyek atau browser.'
    ));

    run.addEventListener('click', function () {
      output.replaceChildren();
      output.hidden = true;
      summary.textContent = '';

      var rateValue = rate.value.trim() === '' ? NaN : Number(rate.value);
      var gapValue = gap.value.trim() === '' ? NaN : Number(gap.value);
      var editorRoot = doc.getElementById('fc-dialog-editor');
      var result = calculateFromEditor(editorRoot, rateValue, gapValue, timing);

      if (!result.ok) {
        status.textContent = 'BLOCKED — ' + result.code +
          '. Tidak ada jadwal atau subtitle parsial yang ditampilkan.';
        return;
      }

      result.turns.forEach(function (turn) {
        var item = element(
          doc,
          'li',
          '',
          formatTime(turn.startMs) + ' – ' + formatTime(turn.endMs) +
            ' · ' + turn.subtitle.text
        );
        output.appendChild(item);
      });
      output.hidden = false;
      summary.textContent = 'Estimasi total: ' +
        formatTime(result.totalDurationMs) + ' · ' +
        String(result.turns.length) + ' cue subtitle.';
      status.textContent = 'ESTIMATED — metode hitung token/WPM; audioMeasured=false, ' +
        'audioGenerated=false, providerConnected=false.';
    });

    page.appendChild(panel);
    return panel;
  }

  return Object.freeze({
    buildTurnsFromEditor: buildTurnsFromEditor,
    calculateFromEditor: calculateFromEditor,
    formatTime: formatTime,
    mount: mount
  });
}));
