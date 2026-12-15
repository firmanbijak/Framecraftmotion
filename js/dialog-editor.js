(function (root, factory) {
  'use strict';
  const api = factory();
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  if (root && typeof root === 'object') root.FramecraftDialogEditor = api;
  if (root && root.document && typeof root.document.getElementById === 'function') {
    const mountRoot = root.document.getElementById('fc-dialog-editor');
    if (mountRoot) {
      try {
        api.mount(mountRoot, root.document);
      } catch (_) {
        mountRoot.textContent = 'Editor dialog tidak tersedia. Tidak ada koneksi atau data yang dikirim.';
      }
    }
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  const SPEAKER_IDS = Object.freeze(['speaker-1', 'speaker-2']);
  const MAX_TURNS = 500;
  const MAX_LINE_TEXT = 2000;
  const MAX_SPEAKER_NAME_BYTES = 80;
  const INITIAL_NAMES = Object.freeze(['Karakter 1', 'Karakter 2']);
  const INVALID_SPEAKER_TEXT = /[\p{Cc}\p{Cf}\p{Zl}\p{Zp}\u034f]/u;
  const mountedRoots = new WeakMap();


  function utf8ByteLength(value) {
    let bytes = 0;
    for (const character of value) {
      const point = character.codePointAt(0);
      if (point >= 0xd800 && point <= 0xdfff) return Infinity;
      bytes += point <= 0x7f ? 1 : point <= 0x7ff ? 2 : point <= 0xffff ? 3 : 4;
    }
    return bytes;
  }

  function createModel() {
    let names = [INITIAL_NAMES[0], INITIAL_NAMES[1]];
    let turns = [
      { id: 'turn-1', speakerId: SPEAKER_IDS[0], text: '' },
      { id: 'turn-2', speakerId: SPEAKER_IDS[1], text: '' }
    ];
    let nextTurnNumber = 3;
    let disposed = false;

    function findTurn(id) {
      if (typeof id !== 'string') return -1;
      for (let index = 0; index < turns.length; index++) {
        if (turns[index].id === id) return index;
      }
      return -1;
    }

    function getState() {
      if (disposed) return null;
      return {
        speakers: names.map((name, index) => ({ id: SPEAKER_IDS[index], name })),
        turns: turns.map(turn => ({ id: turn.id, speakerId: turn.speakerId, text: turn.text })),
        policy: {
          m20Authority: 'DENY_ALL',
          noNose: 'REVIEW_REQUIRED',
          storage: 'MEMORY_ONLY'
        }
      };
    }

    function setSpeakerName(index, value) {
      if (disposed || (index !== 0 && index !== 1) || typeof value !== 'string') return false;
      const next = value.trim();
      if (!next || utf8ByteLength(next) > MAX_SPEAKER_NAME_BYTES ||
          INVALID_SPEAKER_TEXT.test(value) ||
          /(?:^[a-z][a-z0-9+.-]*:(?:\/\/|[^\s]|$)|<[^>]*>)/i.test(next) ||
          next.normalize('NFC').toLowerCase() === names[1 - index].normalize('NFC').toLowerCase()) return false;
      names[index] = next;
      return true;
    }

    function addTurn() {
      if (disposed || turns.length >= MAX_TURNS) return null;
      const last = turns.length ? turns[turns.length - 1] : null;
      const speakerId = last
        ? (last.speakerId === SPEAKER_IDS[0] ? SPEAKER_IDS[1] : SPEAKER_IDS[0])
        : SPEAKER_IDS[0];
      const id = 'turn-' + nextTurnNumber++;
      turns.push({ id, speakerId, text: '' });
      return id;
    }

    function removeTurn(id) {
      if (disposed) return false;
      const index = findTurn(id);
      if (index < 0) return false;
      turns.splice(index, 1);
      return true;
    }

    function setTurnCharacter(id, speakerId) {
      if (disposed || SPEAKER_IDS.indexOf(speakerId) < 0) return false;
      const index = findTurn(id);
      if (index < 0) return false;
      turns[index].speakerId = speakerId;
      return true;
    }

    function setTurnText(id, value) {
      if (disposed || typeof value !== 'string' || value.length > MAX_LINE_TEXT) return false;
      const index = findTurn(id);
      if (index < 0) return false;
      turns[index].text = value;
      return true;
    }

    function dispose() {
      if (disposed) return;
      disposed = true;
      names = ['', ''];
      turns = [];
    }

    return Object.freeze({ getState, setSpeakerName, addTurn, removeTurn, setTurnCharacter, setTurnText, dispose });
  }

  function mount(rootElement, documentRef) {
    const doc = documentRef || (rootElement && rootElement.ownerDocument) ||
      (typeof document !== 'undefined' ? document : null);
    if (!rootElement || typeof rootElement.replaceChildren !== 'function' ||
        !doc || typeof doc.createElement !== 'function') {
      throw new Error('Dialog editor mount unavailable; no UI was changed.');
    }

    const previousDestroy = mountedRoots.get(rootElement);
    if (previousDestroy) previousDestroy();

    const model = createModel();
    const listeners = [];
    const speakerSelects = [];
    const removeButtons = [];
    const turnControls = [];
    let destroyed = false;

    function element(tag, className, text) {
      const node = doc.createElement(tag);
      if (className) node.className = className;
      if (text !== undefined) node.textContent = text;
      return node;
    }

    function listen(target, eventName, handler) {
      target.addEventListener(eventName, handler);
      listeners.push([target, eventName, handler]);
    }

    const shell = element('section', 'fc-dialog-editor');
    shell.setAttribute('aria-label', 'Editor dialog dua karakter');
    const heading = element('h2', 'fc-dialog-title', 'Editor dialog');
    const introduction = element('p', 'fc-dialog-intro',
      'Susun percakapan dua karakter. Tambah atau hapus giliran, pilih pembicara, lalu tulis dialognya.');
    const policyStatus = element('aside', 'fc-dialog-policy',
      'M20: DENY_ALL — aset Character DNA tidak diakses. NO NOSE: REVIEW_REQUIRED — pemeriksaan visual/rig belum dilakukan.');
    policyStatus.setAttribute('role', 'note');

    const speakerPanel = element('section', 'fc-dialog-speakers');
    const speakerHeading = element('h3', 'fc-dialog-section-title', 'Dua karakter');
    speakerPanel.appendChild(speakerHeading);
    const speakerInputs = [];
    for (let index = 0; index < 2; index++) {
      const label = element('label', 'fc-dialog-speaker-field');
      const caption = element('span', '', 'Nama karakter ' + (index + 1));
      const input = element('input', 'fc-dialog-speaker-name');
      input.type = 'text';
      input.maxLength = MAX_SPEAKER_NAME_BYTES;
      input.value = INITIAL_NAMES[index];
      input.setAttribute('aria-label', 'Nama karakter ' + (index + 1));
      input.setAttribute('autocomplete', 'off');
      label.appendChild(caption);
      label.appendChild(input);
      speakerPanel.appendChild(label);
      speakerInputs.push(input);
    }

    const listHeading = element('h3', 'fc-dialog-section-title', 'Daftar giliran bicara');
    const turnList = element('ol', 'fc-dialog-turn-list');
    turnList.setAttribute('aria-label', 'Daftar giliran bicara');
    const addButton = element('button', 'fc-dialog-add', 'Tambah giliran');
    addButton.type = 'button';
    const message = element('p', 'fc-dialog-message', 'Siap. Edit dua giliran awal atau tambahkan giliran baru.');
    message.setAttribute('role', 'status');
    message.setAttribute('aria-live', 'polite');

    shell.appendChild(heading);
    shell.appendChild(introduction);
    shell.appendChild(policyStatus);
    shell.appendChild(speakerPanel);
    shell.appendChild(listHeading);
    shell.appendChild(turnList);
    shell.appendChild(addButton);
    shell.appendChild(message);

    function scrubRetainedNode(node) {
      const children = node && node.children ? Array.from(node.children) : [];
      for (let index = 0; index < children.length; index++) {
        scrubRetainedNode(children[index]);
      }
      if (node && typeof node.value === 'string') node.value = '';
      if (node && typeof node.textContent === 'string') node.textContent = '';
    }

    function updateSpeakerLabels() {
      const state = model.getState();
      if (!state) return;
      for (let index = 0; index < speakerSelects.length; index++) {
        speakerSelects[index][0].textContent = state.speakers[0].name;
        speakerSelects[index][1].textContent = state.speakers[1].name;
      }
    }

    function isWithinTurnList(node) {
      for (let current = node; current; current = current.parentNode) {
        if (current === turnList) return true;
      }
      return false;
    }

    function renderTurns() {
      const state = model.getState();
      if (!state || destroyed) return;
      addButton.disabled = state.turns.length >= MAX_TURNS;
      const activeElement = doc.activeElement;
      const activeIsInTurnList = isWithinTurnList(activeElement);
      const activeTurnId = activeIsInTurnList && typeof activeElement.getAttribute === 'function'
        ? activeElement.getAttribute('data-turn-id') : null;
      const activeControl = activeIsInTurnList && typeof activeElement.getAttribute === 'function'
        ? (activeElement.getAttribute('data-role') || activeElement.getAttribute('data-action')) : null;
      const previousItems = turnList.children ? Array.from(turnList.children) : [];
      for (let index = 0; index < previousItems.length; index++) {
        scrubRetainedNode(previousItems[index]);
      }
      turnList.replaceChildren();
      speakerSelects.length = 0;
      removeButtons.length = 0;
      turnControls.length = 0;
      if (!state.turns.length) {
        const emptyState = element('li', 'fc-dialog-empty',
          'Belum ada giliran. Pilih “Tambah giliran” untuk memulai percakapan.');
        emptyState.setAttribute('data-empty', 'true');
        turnList.appendChild(emptyState);
        return;
      }

      for (let index = 0; index < state.turns.length; index++) {
        const turn = state.turns[index];
        const item = element('li', 'fc-dialog-turn');
        item.setAttribute('data-turn-id', turn.id);
        const top = element('div', 'fc-dialog-turn-top');
        const turnTitle = element('strong', 'fc-dialog-turn-title', 'Giliran ' + (index + 1));
        const removeButton = element('button', 'fc-dialog-remove', 'Hapus');
        removeButton.type = 'button';
        removeButton.setAttribute('data-action', 'remove-turn');
        removeButton.setAttribute('data-turn-id', turn.id);
        removeButton.setAttribute('aria-label', 'Hapus giliran ' + (index + 1));
        removeButtons.push(removeButton);
        turnControls.push([turn.id, 'remove-turn', removeButton]);
        top.appendChild(turnTitle);
        top.appendChild(removeButton);

        const speakerLabel = element('label', 'fc-dialog-turn-field');
        speakerLabel.appendChild(element('span', '', 'Karakter'));
        const select = element('select', 'fc-dialog-turn-speaker');
        select.setAttribute('data-role', 'speaker');
        select.setAttribute('data-turn-id', turn.id);
        select.setAttribute('aria-label', 'Pilih karakter untuk giliran ' + (index + 1));
        for (let speakerIndex = 0; speakerIndex < 2; speakerIndex++) {
          const option = element('option', '', state.speakers[speakerIndex].name);
          option.value = SPEAKER_IDS[speakerIndex];
          select.appendChild(option);
          if (speakerIndex === 0) speakerSelects.push([option, null]);
          else speakerSelects[speakerSelects.length - 1][1] = option;
        }
        select.value = turn.speakerId;
        turnControls.push([turn.id, 'speaker', select]);
        speakerLabel.appendChild(select);

        const textLabel = element('label', 'fc-dialog-turn-field');
        textLabel.appendChild(element('span', '', 'Dialog'));
        const textarea = element('textarea', 'fc-dialog-text');
        textarea.rows = 3;
        textarea.maxLength = MAX_LINE_TEXT;
        textarea.value = turn.text;
        textarea.setAttribute('data-role', 'dialogue');
        textarea.setAttribute('data-turn-id', turn.id);
        textarea.setAttribute('aria-label', 'Teks dialog untuk giliran ' + (index + 1));
        textarea.setAttribute('placeholder', 'Tulis dialog karakter di sini…');
        turnControls.push([turn.id, 'dialogue', textarea]);
        textLabel.appendChild(textarea);

        item.appendChild(top);
        item.appendChild(speakerLabel);
        item.appendChild(textLabel);
        turnList.appendChild(item);
      }
      if (activeTurnId && activeControl) {
        for (let index = 0; index < turnControls.length; index++) {
          const control = turnControls[index];
          if (control[0] === activeTurnId && control[1] === activeControl) {
            if (typeof control[2].focus === 'function') control[2].focus();
            break;
          }
        }
      }
    }

    listen(speakerInputs[0], 'change', function () {
      const previous = model.getState().speakers[0].name;
      if (!model.setSpeakerName(0, speakerInputs[0].value)) {
        speakerInputs[0].value = previous;
        message.textContent = 'Nama karakter harus 1–80 byte, berbeda, dan berupa teks biasa.';
        return;
      }
      speakerInputs[0].value = model.getState().speakers[0].name;
      updateSpeakerLabels();
      message.textContent = 'Nama karakter diperbarui.';
    });
    listen(speakerInputs[1], 'change', function () {
      const previous = model.getState().speakers[1].name;
      if (!model.setSpeakerName(1, speakerInputs[1].value)) {
        speakerInputs[1].value = previous;
        message.textContent = 'Nama karakter harus 1–80 byte, berbeda, dan berupa teks biasa.';
        return;
      }
      speakerInputs[1].value = model.getState().speakers[1].name;
      updateSpeakerLabels();
      message.textContent = 'Nama karakter diperbarui.';
    });
    listen(addButton, 'click', function () {
      const newTurnId = model.addTurn();
      if (!newTurnId) {
        message.textContent = 'Giliran tidak dapat ditambahkan.';
        return;
      }
      renderTurns();
      for (let index = 0; index < turnControls.length; index++) {
        const control = turnControls[index];
        if (control[0] === newTurnId && control[1] === 'dialogue') {
          if (typeof control[2].focus === 'function') control[2].focus();
          break;
        }
      }
      message.textContent = addButton.disabled
        ? 'Batas 500 giliran tercapai. Hapus giliran untuk menambahkan lagi.'
        : 'Giliran ditambahkan.';
    });
    function removeTurnAndRestoreFocus(turnId, forceFocus) {
      const activeElement = doc.activeElement;
      const restoreFocus = forceFocus === true ||
        (isWithinTurnList(activeElement) &&
          typeof activeElement.getAttribute === 'function' &&
          activeElement.getAttribute('data-turn-id') === turnId);
      const before = model.getState();
      const removedIndex = before ? before.turns.findIndex(turn => turn.id === turnId) : -1;
      if (!model.removeTurn(turnId)) return false;
      renderTurns();
      if (restoreFocus) {
        const focusIndex = Math.max(0, Math.min(removedIndex, removeButtons.length - 1));
        const focusTarget = removeButtons.length ? removeButtons[focusIndex] : addButton;
        if (focusTarget && typeof focusTarget.focus === 'function') focusTarget.focus();
      }
      return true;
    }

    listen(turnList, 'click', function (event) {
      const target = event.target;
      if (!target || typeof target.getAttribute !== 'function' ||
          target.getAttribute('data-action') !== 'remove-turn') return;
      if (!removeTurnAndRestoreFocus(target.getAttribute('data-turn-id'), true)) {
        message.textContent = 'Penghapusan ditolak; giliran tidak dikenal.';
        return;
      }
      message.textContent = 'Giliran dihapus.';
    });
    listen(turnList, 'change', function (event) {
      const target = event.target;
      if (!target || typeof target.getAttribute !== 'function' ||
          target.getAttribute('data-role') !== 'speaker') return;
      if (!model.setTurnCharacter(target.getAttribute('data-turn-id'), target.value)) {
        renderTurns();
        message.textContent = 'Pilihan karakter tidak dikenal; perubahan ditolak.';
        return;
      }
      message.textContent = 'Karakter giliran diperbarui.';
    });
    listen(turnList, 'input', function (event) {
      const target = event.target;
      if (!target || typeof target.getAttribute !== 'function' ||
          target.getAttribute('data-role') !== 'dialogue') return;
      if (!model.setTurnText(target.getAttribute('data-turn-id'), target.value)) {
        renderTurns();
        message.textContent = 'Teks dialog tidak valid; perubahan ditolak.';
        return;
      }
    });

    try {
      rootElement.replaceChildren(shell);
      renderTurns();
    } catch (_) {
      for (let index = 0; index < listeners.length; index++) {
        listeners[index][0].removeEventListener(listeners[index][1], listeners[index][2]);
      }
      model.dispose();
      try { rootElement.replaceChildren(); } catch (_) { /* fail closed */ }
      throw new Error('Dialog editor initialization failed closed.');
    }

    function destroy() {
      if (destroyed) return;
      destroyed = true;
      for (let index = 0; index < listeners.length; index++) {
        listeners[index][0].removeEventListener(listeners[index][1], listeners[index][2]);
      }
      listeners.length = 0;
      speakerSelects.length = 0;
      removeButtons.length = 0;
      turnControls.length = 0;

      scrubRetainedNode(shell);
      if (turnList && typeof turnList.replaceChildren === 'function') turnList.replaceChildren();

      model.dispose();
      if (mountedRoots.get(rootElement) === destroy) mountedRoots.delete(rootElement);
      rootElement.replaceChildren();
    }

    const controller = Object.freeze({
      getState: function () { return destroyed ? null : model.getState(); },
      addTurn: function () {
        if (destroyed) return null;
        const id = model.addTurn();
        renderTurns();
        return id;
      },
      removeTurn: function (id) {
        if (destroyed) return false;
        return removeTurnAndRestoreFocus(id);
      },
      setTurnCharacter: function (id, speakerId) {
        if (destroyed || !model.setTurnCharacter(id, speakerId)) return false;
        renderTurns();
        return true;
      },
      setTurnText: function (id, value) {
        if (destroyed || !model.setTurnText(id, value)) return false;
        renderTurns();
        return true;
      },
      setSpeakerName: function (index, value) {
        if (destroyed || !model.setSpeakerName(index, value)) return false;
        speakerInputs[index].value = model.getState().speakers[index].name;
        updateSpeakerLabels();
        return true;
      },
      destroy,
      elements: Object.freeze({
        speakerInputs: Object.freeze(speakerInputs.slice()),
        turnList,
        addButton,
        policyStatus,
        message
      })
    });
    mountedRoots.set(rootElement, destroy);
    return controller;
  }

  return Object.freeze({ createModel, mount });
});
