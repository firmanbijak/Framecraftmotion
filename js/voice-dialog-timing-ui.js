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

  var MAX_INPUT_LENGTH = 400000;
  var MAX_TURNS = 100;

  function blocked(code) {
    return Object.freeze({ ok: false, status: 'BLOCKED', code: code });
  }

  function buildTurns(rawText) {
    if (typeof rawText !== 'string' || rawText.length > MAX_INPUT_LENGTH) {
      return blocked('INPUT_LIMIT');
    }
    // Preserve every authored line so leading/trailing blank turns are
    // rejected by the timing engine instead of silently trimmed away.
    var lines = rawText.split(/\r\n?|\n/);
    if (lines.length > MAX_TURNS) return blocked('TURN_LIMIT');

    return Object.freeze({
      ok: true,
      turns: Object.freeze(lines.map(function (line, index) {
        return Object.freeze({
          id: 'line-' + String(index + 1),
          speaker: 'narrator',
          text: line
        });
      }))
    });
  }

  function calculate(rawText, rateWpm, gapMs, timing) {
    if (!timing || typeof timing.calculate !== 'function') {
      return blocked('TIMING_UNAVAILABLE');
    }
    var built = buildTurns(rawText);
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
      'Masukkan dialog teks, satu giliran per baris. Framecraft menghitung estimasi durasi dan cue subtitle secara lokal.'
    ));

    var textField = element(doc, 'div', 'field');
    var textLabel = element(doc, 'label', '', 'Dialog (satu giliran per baris)');
    textLabel.htmlFor = 'fc-v8-4-dialogue';
    var dialogue = element(doc, 'textarea', 'fc-v8-4-dialogue');
    dialogue.id = 'fc-v8-4-dialogue';
    dialogue.rows = 6;
    dialogue.maxLength = MAX_INPUT_LENGTH;
    dialogue.placeholder = 'Halo, selamat datang.\nHari ini kita mulai cerita.';
    textField.appendChild(textLabel);
    textField.appendChild(dialogue);
    panel.appendChild(textField);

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
      var result = calculate(dialogue.value, rateValue, gapValue, timing);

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
    buildTurns: buildTurns,
    calculate: calculate,
    formatTime: formatTime,
    mount: mount
  });
}));
