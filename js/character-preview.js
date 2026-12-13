(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FramecraftCharacterPreview = api;
})(globalThis, function (root) {
  'use strict';

  const VERSION = '1.0.0';
  const MAX_POSES = 4;
  const MAX_EXPRESSIONS = 6;
  const MAX_TILES = 24;
  const TILE_TIMEOUT_MS = 4000;
  const MAX_TILE_BYTES = 2 * 1024 * 1024;
  const ALLOWED_IMAGE_TYPES = new Set(['image/png', 'image/webp']);
  const STATUS = Object.freeze({
    EMPTY: 'EMPTY',
    CANDIDATE_READY: 'CANDIDATE_READY',
    RENDERING: 'RENDERING',
    RENDERED: 'RENDERED',
    PARTIAL: 'PARTIAL',
    UNSUPPORTED: 'UNSUPPORTED',
    INVALID_CANDIDATE: 'INVALID_CANDIDATE',
    DEPENDENCY_UNAVAILABLE: 'DEPENDENCY_UNAVAILABLE',
    RENDER_FAILED: 'RENDER_FAILED',
    STALE: 'STALE',
    CANCELLED: 'CANCELLED',
    CLOSED: 'CLOSED'
  });

  function error(code, message) {
    const value = new Error(message);
    value.code = code;
    return value;
  }

  function token(value, label) {
    if (typeof value !== 'string' || value.length < 1 || value.length > 128 ||
        !/^[A-Za-z0-9][A-Za-z0-9._:-]*$/.test(value)) {
      throw error('INVALID_IDENTITY', label + ' harus berupa identifier opaque 1–128 karakter.');
    }
    return value;
  }

  function dataRecord(value, label, allowedKeys, requiredKeys) {
    try {
      if (!value || typeof value !== 'object' || Array.isArray(value)) {
        throw error('INVALID_RECORD', label + ' harus berupa plain data object.');
      }
      const prototype = Object.getPrototypeOf(value);
      if (prototype !== Object.prototype && prototype !== null) {
        throw error('INVALID_RECORD', label + ' harus memiliki plain prototype.');
      }
      const allowed = new Set(allowedKeys);
      const output = Object.create(null);
      for (const key of Reflect.ownKeys(value)) {
        if (typeof key !== 'string' || !allowed.has(key)) {
          throw error('INVALID_RECORD', label + ' memiliki key yang tidak dikenal.');
        }
        const descriptor = Object.getOwnPropertyDescriptor(value, key);
        if (!descriptor || !descriptor.enumerable || !Object.hasOwn(descriptor, 'value')) {
          throw error('INVALID_RECORD', label + ' tidak boleh berisi getter/setter.');
        }
        output[key] = descriptor.value;
      }
      for (const key of requiredKeys || []) {
        if (!Object.hasOwn(output, key)) throw error('INVALID_RECORD', label + ' kehilangan field ' + key + '.');
      }
      return output;
    } catch (cause) {
      if (cause && cause.code) throw cause;
      throw error('INVALID_RECORD', label + ' tidak dapat dibaca sebagai plain data.');
    }
  }

  function safeText(value, label) {
    if (typeof value !== 'string' || value.length < 1 || value.length > 128 ||
        /[\u0000-\u001f\u007f]/.test(value)) {
      throw error('INVALID_RUNTIME', label + ' tidak valid.');
    }
    return value;
  }

  function safeMessage(value) {
    const message = String(value && value.message ? value.message : value || 'Kegagalan preview.');
    return message.replace(/[\u0000-\u001f\u007f]/g, ' ').slice(0, 180);
  }

  function freezeState(value) {
    Object.freeze(value.identity);
    Object.freeze(value.palette);
    value.tiles.forEach(Object.freeze);
    Object.freeze(value.tiles);
    return Object.freeze(value);
  }

  function createController(options) {
    options = options || {};
    const model = options.model || root.FramecraftCharacterDNA;
    let candidate = null;
    let savedVersion = null;
    let runtime = null;
    let generation = 0;
    let active = null;
    let tiles = [];
    let status = STATUS.EMPTY;
    let message = 'Menunggu kandidat DNA tervalidasi dari M21.';
    let visualStatus = 'REVIEW_REQUIRED';
    let closed = false;
    const listeners = new Set();

    function revokeTiles() {
      for (const tile of tiles) {
        if (tile.url && root.URL && typeof root.URL.revokeObjectURL === 'function') {
          try { root.URL.revokeObjectURL(tile.url); } catch (_) {}
        }
      }
      tiles = [];
    }

    function abortActive() {
      if (active) {
        try { active.abort(); } catch (_) {}
        active = null;
      }
      generation++;
    }

    function state() {
      const identity = candidate ? {
        kind: 'candidate',
        candidateId: candidate.candidateId,
        sessionId: candidate.sessionId,
        assetId: candidate.assetId,
        assetVersion: candidate.assetVersion,
        schemaVersion: candidate.schemaVersion
      } : savedVersion ? {
        kind: 'stored',
        assetId: savedVersion.assetId,
        assetVersion: savedVersion.assetVersion,
        schemaVersion: savedVersion.schemaVersion
      } : null;
      const palette = candidate ? candidate.palette.slice() : [];
      return freezeState({
        version: VERSION,
        status: status,
        message: message,
        identity: identity,
        palette: palette,
        visualStatus: visualStatus,
        noNoseStatus: 'REVIEW_REQUIRED',
        runtimeAvailable: !!runtime,
        tileCount: tiles.length,
        tiles: tiles.map(function (tile) {
          return {
            key: tile.key,
            pose: tile.pose,
            expression: tile.expression,
            status: tile.status,
            reason: tile.reason || '',
            url: tile.url || null
          };
        })
      });
    }

    function emit() {
      const current = state();
      for (const listener of Array.from(listeners)) {
        try { listener(current); } catch (_) {}
      }
      return current;
    }

    function setStatus(next, detail) {
      status = next;
      message = detail || '';
      return emit();
    }

    function staleResult(detail) {
      return Object.freeze(Object.assign({}, state(), {
        status: STATUS.STALE,
        message: detail || 'Request lama menjadi stale; state kandidat terbaru tidak diubah.'
      }));
    }

    function invalidate(nextMessage) {
      abortActive();
      revokeTiles();
      candidate = null;
      savedVersion = null;
      visualStatus = 'REVIEW_REQUIRED';
      status = STATUS.STALE;
      message = nextMessage || 'Input preview berubah; hasil sebelumnya dibuang.';
      emit();
    }

    function requireOpen() {
      if (closed) throw error('CLOSED', 'Controller preview sudah ditutup.');
    }

    function requireModel() {
      if (!model || typeof model.parse !== 'function' ||
          typeof model.serialize !== 'function' ||
          typeof model.noNoseStatus !== 'function') {
        throw error('VALIDATOR_UNAVAILABLE', 'M20 Character DNA validator tidak tersedia.');
      }
    }

    function normalizeCandidate(input) {
      requireModel();
      const record = dataRecord(input, 'M21 candidate envelope',
        ['candidateId', 'sessionId', 'assetJSON', 'asset'], ['candidateId', 'sessionId']);
      const candidateId = token(record.candidateId, 'candidateId');
      const sessionId = token(record.sessionId, 'sessionId');
      let raw = record.assetJSON;
      if (typeof raw !== 'string') {
        if (!record.asset) throw error('INVALID_CANDIDATE', 'assetJSON M20 atau objek hasil M20 wajib tersedia.');
        raw = model.serialize(record.asset);
      }
      if (typeof raw !== 'string') throw error('INVALID_CANDIDATE', 'Snapshot DNA harus berupa JSON M20.');
      const normalized = model.parse(raw);
      const snapshot = model.serialize(normalized);
      const rechecked = model.parse(snapshot);
      const nose = model.noNoseStatus(snapshot);
      if (!nose || nose.status !== 'REVIEW_REQUIRED') {
        throw error('NO_NOSE_REVIEW_REQUIRED', 'NO NOSE status tidak persis REVIEW_REQUIRED; preview ditolak.');
      }
      return Object.freeze({
        candidateId: candidateId,
        sessionId: sessionId,
        snapshot: snapshot,
        assetId: rechecked.id,
        assetVersion: rechecked.assetVersion,
        schemaVersion: rechecked.schemaVersion,
        palette: rechecked.dna.palette.slice()
      });
    }

    function setCandidate(input) {
      try {
        requireOpen();
        invalidate('Kandidat berubah; semua tile dari input sebelumnya dibuang.');
        candidate = normalizeCandidate(input);
        savedVersion = null;
        status = STATUS.CANDIDATE_READY;
        message = 'Kandidat tervalidasi ulang oleh M20. Runtime/adapter tepercaya masih harus tersedia.';
        visualStatus = 'REVIEW_REQUIRED';
        return { ok: true, state: emit() };
      } catch (cause) {
        candidate = null;
        savedVersion = null;
        status = STATUS.INVALID_CANDIDATE;
        message = safeMessage(cause);
        return { ok: false, code: cause && cause.code || 'INVALID_CANDIDATE', state: emit() };
      }
    }

    function setSavedVersion(referenceJSON) {
      try {
        requireOpen();
        invalidate('Versi tersimpan berubah; hasil lama dibuang.');
        requireModel();
        if (typeof model.resolveProjectReference !== 'function' ||
            typeof model.authorize !== 'function') {
          throw error('AUTHORITY_UNAVAILABLE', 'M20 exact-version resolver/authority tidak tersedia.');
        }
        const resolution = model.resolveProjectReference(referenceJSON);
        if (!resolution || !['available', 'resolved'].includes(resolution.status)) {
          status = STATUS.DEPENDENCY_UNAVAILABLE;
          message = 'Versi tersimpan tidak dapat di-resolve secara exact oleh M20. Tidak ada fallback latest.';
          return { ok: false, code: 'EXACT_VERSION_UNAVAILABLE', state: emit() };
        }
        const value = resolution.assetJSON || resolution.assetJson || resolution.asset;
        if (!value) throw error('EXACT_VERSION_UNAVAILABLE', 'Resolver tidak mengembalikan snapshot DNA exact-version.');
        const raw = typeof value === 'string' ? value : model.serialize(value);
        const asset = model.parse(raw);
        const authorization = model.authorize(raw, 'read');
        if (!authorization || authorization.allowed !== true) {
          status = STATUS.DEPENDENCY_UNAVAILABLE;
          message = 'M20 menolak read authority untuk versi tersimpan. Preview diblokir.';
          return { ok: false, code: 'READ_AUTHORITY_DENIED', state: emit() };
        }
        const nose = model.noNoseStatus(raw);
        if (!nose || nose.status !== 'REVIEW_REQUIRED') {
          throw error('NO_NOSE_REVIEW_REQUIRED', 'NO NOSE status tidak persis REVIEW_REQUIRED; preview ditolak.');
        }
        savedVersion = Object.freeze({
          snapshot: model.serialize(asset),
          assetId: asset.id,
          assetVersion: asset.assetVersion,
          schemaVersion: asset.schemaVersion,
          palette: asset.dna.palette.slice()
        });
        candidate = null;
        status = STATUS.CANDIDATE_READY;
        message = 'Exact saved version tervalidasi dan read-authorized; runtime/adapter masih diperlukan.';
        return { ok: true, state: emit() };
      } catch (cause) {
        status = STATUS.DEPENDENCY_UNAVAILABLE;
        message = safeMessage(cause);
        return { ok: false, code: cause && cause.code || 'DEPENDENCY_UNAVAILABLE', state: emit() };
      }
    }

    function configureRuntime(adapter) {
      try {
        requireOpen();
        requireModel();
        if (model.compatibility !== 'supported') {
          throw error('RIG_COMPATIBILITY_UNAVAILABLE', 'M20.compatibility belum supported; kontrak M20 melarang registry/callback mengaktifkan visual use sebelum ratifikasi.');
        }
        const record = dataRecord(adapter, 'M11 runtime adapter',
          ['source', 'runtimeVersion', 'rigId', 'rigVersion', 'rigType', 'contractVersion', 'compatibilityStatus', 'supports', 'renderTile', 'disposeTile'],
          ['source', 'runtimeVersion', 'rigId', 'rigVersion', 'rigType', 'contractVersion', 'compatibilityStatus', 'supports', 'renderTile']);
        if (record.source !== 'M11' ||
            !Number.isSafeInteger(record.rigVersion) || record.rigVersion < 1 ||
            record.compatibilityStatus !== 'SUPPORTED' ||
            typeof record.supports !== 'function' ||
            typeof record.renderTile !== 'function' ||
            (Object.hasOwn(record, 'disposeTile') && typeof record.disposeTile !== 'function')) {
          throw error('RUNTIME_ADAPTER_INVALID', 'Adapter M11 harus menyatakan source/version/rig contract dan compatibilityStatus SUPPORTED.');
        }
        safeText(record.runtimeVersion, 'runtimeVersion');
        token(record.rigId, 'rigId');
        safeText(record.rigType, 'rigType');
        safeText(record.contractVersion, 'contractVersion');
        abortActive();
        revokeTiles();
        runtime = Object.freeze(record);
        status = candidate || savedVersion ? STATUS.CANDIDATE_READY : STATUS.EMPTY;
        message = 'Adapter M11 terpasang; preview tetap menunggu kandidat dan exact rig contract.';
        return { ok: true, state: emit() };
      } catch (cause) {
        runtime = null;
        abortActive();
        revokeTiles();
        status = STATUS.DEPENDENCY_UNAVAILABLE;
        message = safeMessage(cause);
        return { ok: false, code: cause && cause.code || 'RUNTIME_ADAPTER_INVALID', state: emit() };
      }
    }

    function clearRuntime() {
      runtime = null;
      abortActive();
      revokeTiles();
      status = candidate || savedVersion ? STATUS.CANDIDATE_READY : STATUS.EMPTY;
      message = 'Runtime adapter dilepas; tidak ada render aktif.';
      return emit();
    }

    function makePlan(asset) {
      const poses = asset.dna.poses;
      const expressions = asset.dna.expressions;
      if (!poses.length || !expressions.length) {
        throw error('SHEET_EMPTY', 'Pose dan expression DNA wajib tersedia.');
      }
      if (poses.length > MAX_POSES || expressions.length > MAX_EXPRESSIONS ||
          poses.length * expressions.length > MAX_TILES) {
        throw error('SHEET_LIMIT_EXCEEDED',
          'Pose/expression melebihi batas teknis M22 (' + MAX_POSES + ' pose × ' +
          MAX_EXPRESSIONS + ' ekspresi). Tidak ada tile yang dipotong diam-diam.');
      }
      const plan = [];
      for (const pose of poses) {
        for (const expression of expressions) {
          plan.push({
            key: String(plan.length + 1),
            pose: pose,
            expression: expression,
            status: 'PENDING',
            reason: '',
            url: null
          });
        }
      }
      return plan;
    }

    function disposeLate(value) {
      if (!runtime || typeof runtime.disposeTile !== 'function' || !value) return;
      try { runtime.disposeTile(value); } catch (_) {}
    }

    function waitFor(value, signal, onLate) {
      return new Promise(function (resolve, reject) {
        let settled = false;
        const timer = setTimeout(function () {
          if (settled) return;
          settled = true;
          signal.removeEventListener('abort', aborted);
          reject(error('RENDER_TIMEOUT', 'Runtime tile melewati timeout teknis M22.'));
        }, TILE_TIMEOUT_MS);
        function cleanup() {
          clearTimeout(timer);
          signal.removeEventListener('abort', aborted);
        }
        function aborted() {
          if (settled) return;
          settled = true;
          cleanup();
          reject(error('CANCELLED', 'Render dibatalkan atau menjadi stale.'));
        }
        signal.addEventListener('abort', aborted, { once: true });
        Promise.resolve(value).then(function (result) {
          if (settled) {
            if (onLate) onLate(result);
            return;
          }
          settled = true;
          cleanup();
          resolve(result);
        }, function (cause) {
          if (settled) return;
          settled = true;
          cleanup();
          reject(cause);
        });
      });
    }

    function unsupportedPlan(plan, reason) {
      active = null;
      tiles = plan.map(function (tile) {
        return Object.assign({}, tile, { status: 'UNSUPPORTED', reason: reason });
      });
      status = STATUS.DEPENDENCY_UNAVAILABLE;
      message = reason;
      return emit();
    }

    async function preview() {
      try {
        requireOpen();
        requireModel();
        if (!candidate && !savedVersion) {
          return setStatus(STATUS.INVALID_CANDIDATE, 'Tidak ada kandidat M21 atau versi tersimpan yang dipilih.');
        }
        abortActive();
        revokeTiles();
        const requestId = generation;
        const aborter = new AbortController();
        active = aborter;
        const snapshot = candidate ? candidate.snapshot : savedVersion.snapshot;
        const asset = model.parse(snapshot);
        const nose = model.noNoseStatus(snapshot);
        if (!nose || nose.status !== 'REVIEW_REQUIRED') {
          throw error('NO_NOSE_REVIEW_REQUIRED', 'NO NOSE status tidak persis REVIEW_REQUIRED; preview ditolak.');
        }
        visualStatus = 'REVIEW_REQUIRED';
        const plan = makePlan(asset);
        if (asset.dependencies.length) {
          return unsupportedPlan(plan, 'DEPENDENCY_UNAVAILABLE: dependency graph/asset resolver tepercaya belum tersedia.');
        }
        if (model.compatibility !== 'supported') {
          return unsupportedPlan(plan, 'DEPENDENCY_UNAVAILABLE: M20.compatibility belum supported; tidak ada adapter/callback yang boleh melewati ratifikasi kontrak.');
        }
        if (!runtime) {
          return unsupportedPlan(plan,
            'DEPENDENCY_UNAVAILABLE: M11 source tersedia, tetapi adapter DNA→rig yang ditinjau belum terpasang. M20.compatibility=' +
            String(model.compatibility || 'unavailable') + '. Tidak ada gambar pengganti yang dibuat.');
        }
        if (runtime.rigId !== asset.rig.id || runtime.rigVersion !== asset.rig.version ||
            runtime.rigType !== asset.rig.type ||
            runtime.contractVersion !== asset.rig.contractVersion) {
          return unsupportedPlan(plan, 'DEPENDENCY_UNAVAILABLE: rig type/contract tidak cocok dengan adapter M11 yang aktif.');
        }
        const supportRaw = await waitFor(runtime.supports(asset), aborter.signal, null);
        if (requestId !== generation) {
          return staleResult('Hasil runtime menjadi stale; state kandidat terbaru tidak diubah.');
        }
        let supportStatus = supportRaw === true ? 'SUPPORTED' : supportRaw;
        let supportReason = 'Adapter M11 tidak mendukung DNA ini.';
        if (supportRaw && typeof supportRaw === 'object') {
          const support = dataRecord(supportRaw, 'M11 support result', ['status', 'reason'], ['status']);
          supportStatus = support.status;
          supportReason = support.reason || supportReason;
        }
        if (supportStatus !== 'SUPPORTED') {
          return unsupportedPlan(plan, safeMessage(supportReason));
        }
        tiles = plan;
        status = STATUS.RENDERING;
        message = 'Merender pose/expression sheet dari satu snapshot DNA.';
        emit();
        for (const tile of plan) {
          if (requestId !== generation) {
            return staleResult('Request lama dibatalkan; hasil tidak boleh menimpa kandidat/versi terbaru.');
          }
          let result;
          try {
            const pending = runtime.renderTile({
              asset: asset,
              assetJSON: snapshot,
              pose: tile.pose,
              expression: tile.expression,
              requestId: requestId,
              candidateId: candidate ? candidate.candidateId : null,
              sessionId: candidate ? candidate.sessionId : null,
              assetId: asset.id,
              assetVersion: asset.assetVersion,
              schemaVersion: asset.schemaVersion,
              rigId: asset.rig.id,
              rigVersion: asset.rig.version,
              runtimeVersion: runtime.runtimeVersion,
              signal: aborter.signal
            });
            result = await waitFor(pending, aborter.signal, disposeLate);
          } catch (cause) {
            if (requestId !== generation) {
              return staleResult('Request lama dibatalkan; hasil tidak boleh menimpa kandidat/versi terbaru.');
            }
            if (cause && cause.code === 'RENDER_TIMEOUT') {
              aborter.abort();
              active = null;
            }
            tile.status = 'FAILED';
            tile.reason = safeMessage(cause);
            emit();
            if (cause && cause.code === 'RENDER_TIMEOUT') break;
            continue;
          }
          if (requestId !== generation) {
            disposeLate(result);
            return staleResult('Request lama dibatalkan; hasil tidak boleh menimpa kandidat/versi terbaru.');
          }
          let tileRecord;
          try {
            tileRecord = dataRecord(result, 'M11 tile result',
              ['status', 'reason', 'candidateId', 'sessionId', 'assetId', 'assetVersion', 'schemaVersion', 'rigId', 'rigVersion', 'runtimeVersion', 'pose', 'expression', 'requestId', 'blob'],
              ['status']);
          } catch (cause) {
            tile.status = 'FAILED';
            tile.reason = safeMessage(cause);
            emit();
            continue;
          }
          if (tileRecord.status === 'UNSUPPORTED') {
            tile.status = 'UNSUPPORTED';
            tile.reason = safeMessage(tileRecord.reason || 'Pose/ekspresi tidak didukung runtime.');
            emit();
            continue;
          }
          const BlobType = root.Blob;
          const expectedCandidateId = candidate ? candidate.candidateId : null;
          const expectedSessionId = candidate ? candidate.sessionId : null;
          const metadataMatches = tileRecord.candidateId === expectedCandidateId &&
            tileRecord.sessionId === expectedSessionId && tileRecord.assetId === asset.id &&
            tileRecord.assetVersion === asset.assetVersion && tileRecord.schemaVersion === asset.schemaVersion &&
            tileRecord.rigId === asset.rig.id && tileRecord.rigVersion === asset.rig.version &&
            tileRecord.runtimeVersion === runtime.runtimeVersion && tileRecord.pose === tile.pose &&
            tileRecord.expression === tile.expression && tileRecord.requestId === requestId;
          if (tileRecord.status !== 'RENDERED' || !metadataMatches || !BlobType ||
              !(tileRecord.blob instanceof BlobType) ||
              !ALLOWED_IMAGE_TYPES.has(tileRecord.blob.type) ||
              tileRecord.blob.size < 1 || tileRecord.blob.size > MAX_TILE_BYTES) {
            disposeLate(result);
            tile.status = 'FAILED';
            tile.reason = 'Runtime tidak mengembalikan Blob gambar PNG/WebP yang bounded.';
            emit();
            continue;
          }
          if (!root.URL || typeof root.URL.createObjectURL !== 'function') {
            disposeLate(result);
            tile.status = 'FAILED';
            tile.reason = 'Object URL tidak tersedia pada runtime ini.';
            emit();
            continue;
          }
          tile.url = root.URL.createObjectURL(tileRecord.blob);
          tile.status = 'RENDERED';
          tile.reason = '';
          emit();
        }
        if (requestId !== generation) {
          return staleResult('Request lama dibatalkan; hasil tidak boleh menimpa kandidat/versi terbaru.');
        }
        active = null;
        const rendered = tiles.filter(function (tile) { return tile.status === 'RENDERED'; }).length;
        const failed = tiles.filter(function (tile) { return tile.status === 'FAILED'; }).length;
        const unsupported = tiles.filter(function (tile) { return tile.status === 'UNSUPPORTED'; }).length;
        if (rendered === tiles.length) {
          status = STATUS.RENDERED;
          message = 'Render teknis selesai. Visual/rig tetap REVIEW_REQUIRED; ini bukan persetujuan artistik atau save.';
        } else if (rendered > 0) {
          status = STATUS.PARTIAL;
          message = 'Sheet parsial: ' + rendered + ' rendered, ' + failed + ' failed, ' + unsupported + ' unsupported. Tile tidak diganti dengan fallback.';
        } else if (failed > 0) {
          status = STATUS.RENDER_FAILED;
          message = 'Tidak ada tile berhasil dirender; ' + failed + ' gagal dan ' + unsupported + ' unsupported.';
        } else {
          status = STATUS.UNSUPPORTED;
          message = 'Tidak ada tile yang berhasil dirender oleh adapter yang aktif.';
        }
        return emit();
      } catch (cause) {
        if (active) {
          try { active.abort(); } catch (_) {}
          active = null;
        }
        status = cause && cause.code === 'RENDER_TIMEOUT' ? STATUS.RENDER_FAILED :
          cause && cause.code === 'CANCELLED' ? STATUS.CANCELLED :
          cause && (cause.code === 'SHEET_LIMIT_EXCEEDED' || cause.code === 'SHEET_EMPTY') ? STATUS.UNSUPPORTED :
          STATUS.DEPENDENCY_UNAVAILABLE;
        message = safeMessage(cause);
        return emit();
      }
    }

    function cancel() {
      if (closed) return state();
      abortActive();
      tiles = tiles.map(function (tile) {
        return tile.status === 'PENDING' ? Object.assign({}, tile, { status: 'CANCELLED', reason: 'Preview dibatalkan.' }) : tile;
      });
      status = STATUS.CANCELLED;
      message = 'Preview dibatalkan. Kandidat dan versi tersimpan tidak diubah.';
      return emit();
    }

    function subscribe(listener) {
      if (typeof listener !== 'function') throw error('INVALID_LISTENER', 'Listener harus berupa fungsi.');
      listeners.add(listener);
      listener(state());
      return function () { listeners.delete(listener); };
    }

    function close() {
      if (closed) return;
      abortActive();
      revokeTiles();
      candidate = null;
      savedVersion = null;
      runtime = null;
      closed = true;
      status = STATUS.CLOSED;
      message = 'Preview ditutup; resource sementara dibersihkan.';
      emit();
      listeners.clear();
    }

    return Object.freeze({
      version: VERSION,
      setCandidate: setCandidate,
      setSavedVersion: setSavedVersion,
      configureRuntime: configureRuntime,
      clearRuntime: clearRuntime,
      preview: preview,
      cancel: cancel,
      subscribe: subscribe,
      getState: state,
      close: close
    });
  }

  function mount(container, options) {
    if (!container || !root.document) throw error('DOM_UNAVAILABLE', 'Kontainer DOM preview tidak tersedia.');
    const doc = root.document;
    const controller = createController(options);
    const section = doc.createElement('section');
    section.className = 'character-preview-m22';
    section.setAttribute('aria-label', 'Character preview V7-3');
    section.style.cssText = 'margin:16px 0;padding:16px;border:1px solid #3b4050;border-radius:12px;background:#171a22;color:#f3f4f6;min-width:0';
    const style = doc.createElement('style');
    style.textContent = '.character-preview-m22 .m22-head{display:flex;gap:12px;align-items:center;justify-content:space-between;flex-wrap:wrap}.character-preview-m22 .m22-grid{display:grid;grid-template-columns:repeat(auto-fit,minmax(150px,1fr));gap:10px;margin-top:12px}.character-preview-m22 .m22-tile{min-width:0;padding:10px;border:1px solid #3b4050;border-radius:9px;background:#202430;overflow-wrap:anywhere}.character-preview-m22 .m22-tile img{display:block;width:100%;aspect-ratio:4/5;object-fit:contain;background:#10131a;border-radius:6px}.character-preview-m22 .m22-meta{font-size:12px;color:#c4c8d4;overflow-wrap:anywhere}.character-preview-m22 .m22-swatches{display:flex;flex-wrap:wrap;gap:8px}.character-preview-m22 .m22-swatch{display:flex;align-items:center;gap:6px;font-size:12px}.character-preview-m22 .m22-color{width:22px;height:22px;border:1px solid #8990a0;border-radius:5px}.character-preview-m22 button{min-height:40px;padding:8px 12px}.character-preview-m22 button:disabled{opacity:.55}.character-preview-m22 :focus-visible{outline:2px solid #d4cbff;outline-offset:3px}@media(max-width:600px){.character-preview-m22{padding:12px!important}}';
    const head = doc.createElement('div');
    head.className = 'm22-head';
    const title = doc.createElement('h3');
    title.textContent = 'Character preview — V7-3 / M22';
    const badge = doc.createElement('span');
    badge.textContent = 'READ-ONLY';
    badge.style.cssText = 'font-size:11px;letter-spacing:.06em;padding:4px 8px;border:1px solid #72788b;border-radius:20px';
    head.append(title, badge);
    const statusNode = doc.createElement('p');
    statusNode.setAttribute('role', 'status');
    statusNode.setAttribute('aria-live', 'polite');
    statusNode.style.cssText = 'margin:10px 0;color:#f5d58a';
    const identity = doc.createElement('p');
    identity.className = 'm22-meta';
    identity.textContent = 'Identitas: menunggu kandidat M21.';
    const note = doc.createElement('p');
    note.className = 'm22-meta';
    note.textContent = 'NO NOSE: REVIEW_REQUIRED. Render teknis tidak memberi visual PASS, persetujuan artistik, atau hak simpan.';
    const paletteLabel = doc.createElement('p');
    paletteLabel.className = 'm22-meta';
    paletteLabel.textContent = 'Palette DNA — metadata saja, bukan bukti hasil render:';
    const palette = doc.createElement('div');
    palette.className = 'm22-swatches';
    const actions = doc.createElement('div');
    actions.style.cssText = 'display:flex;flex-wrap:wrap;gap:8px;margin-top:12px';
    const renderButton = doc.createElement('button');
    renderButton.type = 'button';
    renderButton.textContent = 'Render pose / expression sheet';
    renderButton.disabled = true;
    const cancelButton = doc.createElement('button');
    cancelButton.type = 'button';
    cancelButton.textContent = 'Cancel preview';
    cancelButton.disabled = true;
    actions.append(renderButton, cancelButton);
    const grid = doc.createElement('div');
    grid.className = 'm22-grid';
    const limitation = doc.createElement('p');
    limitation.className = 'm22-meta';
    limitation.textContent = 'M21 candidate session belum terhubung pada baseline develop ini; M20.compatibility masih unavailable. Tidak ada gambar stok, promo, mockup, atau placeholder yang ditampilkan sebagai karakter.';
    section.append(style, head, statusNode, identity, note, paletteLabel, palette, actions, grid, limitation);
    container.append(section);

    function renderState(current) {
      statusNode.textContent = current.status + ' — ' + current.message;
      identity.textContent = current.identity ?
        'Sumber: ' + current.identity.kind + ' · Candidate: ' + (current.identity.candidateId || '—') +
        ' · Session: ' + (current.identity.sessionId || '—') + ' · Asset: ' + current.identity.assetId +
        ' · DNA v' + current.identity.assetVersion + ' / schema v' + current.identity.schemaVersion :
        'Identitas: menunggu kandidat M21.';
      renderButton.disabled = !current.identity || !current.runtimeAvailable || current.status === STATUS.RENDERING;
      cancelButton.disabled = current.status !== STATUS.RENDERING;
      palette.replaceChildren();
      for (const color of current.palette) {
        const item = doc.createElement('span');
        item.className = 'm22-swatch';
        const swatch = doc.createElement('span');
        swatch.className = 'm22-color';
        swatch.style.backgroundColor = color;
        swatch.setAttribute('aria-label', 'Warna ' + color);
        const label = doc.createElement('span');
        label.textContent = color;
        item.append(swatch, label);
        palette.append(item);
      }
      grid.replaceChildren();
      for (const tile of current.tiles) {
        const card = doc.createElement('article');
        card.className = 'm22-tile';
        const heading = doc.createElement('h4');
        heading.textContent = tile.pose + ' · ' + tile.expression;
        const result = doc.createElement('p');
        result.className = 'm22-meta';
        result.textContent = tile.status + (tile.reason ? ' — ' + tile.reason : '');
        card.append(heading);
        if (tile.url) {
          const image = doc.createElement('img');
          image.src = tile.url;
          image.alt = 'Actual rig render: ' + tile.pose + ', ' + tile.expression;
          card.append(image);
        }
        card.append(result);
        grid.append(card);
      }
    }

    const unsubscribe = controller.subscribe(renderState);
    const onRender = function () { controller.preview(); };
    const onCancel = function () { controller.cancel(); };
    renderButton.addEventListener('click', onRender);
    cancelButton.addEventListener('click', onCancel);
    let panel;
    panel = Object.freeze({
      controller: controller,
      destroy: function () {
        unsubscribe();
        renderButton.removeEventListener('click', onRender);
        cancelButton.removeEventListener('click', onCancel);
        controller.close();
        section.remove();
        if (root.FramecraftCharacterPreviewPanel === panel) root.FramecraftCharacterPreviewPanel = null;
      }
    });
    return panel;
  }

  const api = Object.freeze({
    version: VERSION,
    statuses: STATUS,
    limits: Object.freeze({
      maxPoses: MAX_POSES,
      maxExpressions: MAX_EXPRESSIONS,
      maxTiles: MAX_TILES,
      tileTimeoutMs: TILE_TIMEOUT_MS,
      maxTileBytes: MAX_TILE_BYTES
    }),
    createController: createController,
    mount: mount
  });

  if (root.document) {
    const install = function () {
      const host = root.document.querySelector('.page-preview');
      if (!host || root.FramecraftCharacterPreviewPanel) return;
      try { root.FramecraftCharacterPreviewPanel = mount(host); }
      catch (_) {}
    };
    if (root.document.readyState === 'loading') {
      root.document.addEventListener('DOMContentLoaded', install, { once: true });
    } else {
      install();
    }
  }

  return api;
});
