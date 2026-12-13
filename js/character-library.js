(function (root, factory) {
  const api = factory(root);
  if (typeof module !== 'undefined' && module.exports) module.exports = api;
  root.FramecraftCharacterLibrary = api;
  if (root.document && typeof root.document.createElement === 'function') {
    const start = () => api.mount(root.document);
    if (root.document.readyState === 'loading') root.document.addEventListener('DOMContentLoaded', start, { once: true });
    else start();
  }
})(globalThis, function (root) {
  'use strict';
  const ERROR_CODE = 'CHARACTER_LIBRARY_AUTHORITY_UNAVAILABLE';
  const ASSET_CLASSES = Object.freeze([
    Object.freeze({ id: 'official', label: 'Official / Founder', status: 'Restricted / unavailable — M20 denies asset access on this baseline; no records loaded.' }),
    Object.freeze({ id: 'personal', label: 'Personal custom', status: 'Unavailable — no trusted principal or owner-scoped catalog read authority is exposed.' }),
    Object.freeze({ id: 'owned_marketplace', label: 'Owned marketplace', status: 'Restricted / unknown — no verifiable entitlement and license authority is available.' })
  ]);
  const mounted = new WeakMap();
  function getReadiness() {
    const model = root.FramecraftCharacterDNA;
    const modelPresent = !!model && model.schemaVersion === 1;
    const serverStatus = modelPresent && model.server && typeof model.server.status === 'string' ? model.server.status : 'unavailable';
    const denyAll = modelPresent && typeof model.authorize === 'function' && serverStatus === 'belum tersedia';
    return Object.freeze({
      status: 'blocked', model: modelPresent ? 'present' : 'unavailable',
      assetAuthorization: denyAll ? 'deny-all' : 'unavailable',
      catalogRead: 'unavailable', ownerAuthority: 'unavailable', entitlementAuthority: 'unavailable',
      preview: 'not-integrated', noNose: 'REVIEW_REQUIRED',
      canRead: false, canSearch: false, canSelect: false,
      reason: denyAll
        ? 'M20 saat ini menolak seluruh akses aset (deny-all); trusted catalog read, owner, dan entitlement authority belum tersedia.'
        : 'Trusted catalog read, owner, dan entitlement authority belum tersedia pada kontrak M20 yang dipakai M23.',
      previewReason: 'M22 actual-rig preview belum terintegrasi pada checkpoint M23 ini.'
    });
  }
  function blocked(operation) {
    const error = new Error('Character Library: ' + operation + ' diblokir sampai trusted M20 catalog/owner/license authority dan kontrak preview M22 tersedia.');
    error.code = ERROR_CODE; error.status = 'blocked'; return error;
  }
  async function list() { throw blocked('list'); }
  async function search() { throw blocked('search'); }
  async function select() { throw blocked('select'); }
  function makeText(doc, tag, value, className) {
    const node = doc.createElement(tag);
    if (className) node.className = className;
    node.textContent = value;
    return node;
  }
  function mount(doc = root.document) {
    if (!doc || typeof doc.createElement !== 'function') return Object.freeze({ status: 'unavailable', reason: 'DOM unavailable' });
    if (mounted.has(doc)) return mounted.get(doc);
    const actions = doc.querySelector('.top .actions'), footer = doc.querySelector('.footer');
    if (!actions || !doc.body) return Object.freeze({ status: 'unavailable', reason: 'Framecraft shell mount not found' });
    const launcher = doc.createElement('button');
    launcher.id = 'fcCharacterLibraryLauncher'; launcher.type = 'button'; launcher.className = 'small quiet';
    launcher.textContent = 'Character Library'; launcher.setAttribute('aria-expanded', 'false');
    launcher.setAttribute('aria-controls', 'fcCharacterLibraryPanel');
    const panel = doc.createElement('section');
    panel.id = 'fcCharacterLibraryPanel'; panel.className = 'panel fc-character-library'; panel.hidden = true;
    panel.setAttribute('role', 'region'); panel.setAttribute('aria-labelledby', 'fcCharacterLibraryTitle');
    panel.style.cssText = 'max-width:1440px;margin:0 auto 24px;padding:18px 22px;border:1px solid var(--line);border-radius:14px;background:var(--panel);color:var(--text);';
    const header = doc.createElement('div');
    header.style.cssText = 'display:flex;align-items:center;justify-content:space-between;gap:12px;flex-wrap:wrap;margin-bottom:12px;';
    const title = makeText(doc, 'h2', 'Character Library'); title.id = 'fcCharacterLibraryTitle';
    const close = makeText(doc, 'button', 'Tutup', 'small quiet'); close.type = 'button';
    header.appendChild(title); header.appendChild(close); panel.appendChild(header);
    const readiness = getReadiness();
    const status = makeText(doc, 'p', readiness.reason);
    status.setAttribute('role', 'status'); status.setAttribute('aria-live', 'polite');
    status.style.cssText = 'margin:0 0 14px;color:var(--muted);line-height:1.6;'; panel.appendChild(status);
    const cards = doc.createElement('ul');
    cards.style.cssText = 'list-style:none;display:grid;grid-template-columns:repeat(auto-fit,minmax(220px,1fr));gap:10px;margin:0;padding:0;';
    for (const assetClass of ASSET_CLASSES) {
      const item = doc.createElement('li');
      item.style.cssText = 'min-width:0;padding:14px;border:1px solid var(--line);border-radius:10px;background:var(--surface);';
      item.appendChild(makeText(doc, 'strong', assetClass.label));
      const detail = makeText(doc, 'p', assetClass.status);
      detail.style.cssText = 'margin:7px 0 0;color:var(--muted);font-size:12px;line-height:1.5;';
      item.appendChild(detail); cards.appendChild(item);
    }
    panel.appendChild(cards);
    const note = makeText(doc, 'p', 'Pencarian, filter, preview, dan pemilihan belum diaktifkan. Tidak ada aset yang dimuat, tidak ada data yang disimpan, dan tidak ada permintaan jaringan.');
    note.style.cssText = 'margin:14px 0 0;color:var(--muted);font-size:12px;line-height:1.6;'; panel.appendChild(note);
    const nose = makeText(doc, 'p', 'NO NOSE visual/rig: REVIEW_REQUIRED — belum ada preview rig yang dapat diperiksa.');
    nose.style.cssText = 'margin:6px 0 0;color:var(--muted);font-size:12px;'; panel.appendChild(nose);
    function setOpen(open) { panel.hidden = !open; launcher.setAttribute('aria-expanded', String(open)); }
    function onLaunch() { const open = panel.hidden; setOpen(open); if (open) close.focus(); else launcher.focus(); }
    function onClose() { setOpen(false); launcher.focus(); }
    function onKeyDown(event) { if (event.key === 'Escape' && !panel.hidden) { event.preventDefault(); onClose(); } }
    launcher.addEventListener('click', onLaunch); close.addEventListener('click', onClose);
    panel.addEventListener('keydown', onKeyDown); actions.appendChild(launcher);
    if (footer && footer.parentNode) footer.parentNode.insertBefore(panel, footer); else doc.body.appendChild(panel);
    const destroy = () => {
      launcher.removeEventListener('click', onLaunch); close.removeEventListener('click', onClose);
      panel.removeEventListener('keydown', onKeyDown); launcher.remove(); panel.remove(); mounted.delete(doc);
    };
    const handle = Object.freeze({ status: 'mounted', destroy, launcher, panel });
    mounted.set(doc, handle); return handle;
  }
  return Object.freeze({ version: 1, assetClasses: ASSET_CLASSES, getReadiness, list, search, select, mount });
});
