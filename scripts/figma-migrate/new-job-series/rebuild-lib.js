// Shared rebuild helpers (pasted into each page script). Expects DRY and D (compact data) defined above.
const LI_KEY = 'cf991cac0139ddf5075933229014e5d92458d906', TPL_KEY = '6143ddf1', IG_KEY = '6e2a7e317ec0905fd4e8e8fb43ca97dd72102fc9';
const log = [], problems = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node for ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; const kk = key(n, k); if (!kk) { problems.push((where || n.name) + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = (n.componentProperties[kk].type === 'BOOLEAN') ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const find = (n, name) => n && n.findOne(x => x.type === 'INSTANCE' && x.name === name);
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
const pv = s => Object.fromEntries((s || '').split(', ').filter(Boolean).map(a => a.split('=')));
// icons: bind the glyph layer to a local STRING variable named after the icon (DS Icon Fixer moves it to the property later)
let iconCol = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === '⚙ migration icons');
const iconVars = {};
async function iconVar(name) { if (!iconCol) iconCol = figma.variables.createVariableCollection('⚙ migration icons'); if (!iconVars[name]) { const all = await figma.variables.getLocalVariablesAsync('STRING'); iconVars[name] = all.find(v => v.variableCollectionId === iconCol.id && v.name === name); if (!iconVars[name]) { const v = figma.variables.createVariable(name, iconCol, 'STRING'); v.setValueForMode(iconCol.modes[0].modeId, name); v.scopes = ['TEXT_CONTENT']; iconVars[name] = v; } } return iconVars[name]; }
async function writeIcon(iconInst, ic, where) { if (!iconInst || !ic || !ic.name) return; const t = iconInst.type === 'TEXT' ? iconInst : iconInst.findOne(x => x.type === 'TEXT'); if (!t) { problems.push('no glyph ' + where); return; } if (t.characters === ic.name) return; if (ic.key) t.setBoundVariable('characters', await figma.variables.importVariableByKeyAsync(ic.key)); else t.setBoundVariable('characters', await iconVar(ic.name)); log.push('icon ' + ic.name + ' @' + where); }
// parse (same as parse-row.js)
const kidsOf = (full, i) => { const d = i.split('.').length + 1; return full.filter(x => x.i.startsWith(i + '.') && x.i.split('.').length === d); };
const subOf = (full, i) => full.filter(x => x.i.startsWith(i + '.'));
const glyph = (full, e) => { const t = subOf(full, e.i).find(x => x.n === 'icon' && x.tx !== undefined); return t ? { name: t.tx, key: t.txv || null, style: e.p && e.p.style } : { name: e.p && e.p.iconName, style: e.p && e.p.style }; };
function parseRow(full) {
  if (!full || !full.some(x => x.n === '#️⃣ Item')) return null;
  const by = n => full.find(x => x.n === n && !x.hid);
  const item = by('#️⃣ Item'), body = by('#️⃣ Body'), content = by('#️⃣ Content');
  const R = { state: (item && item.p && item.p.state) || 'default', slotRight: !!(body && body.p && body.p['⚙️ slotRight'] === 'true') };
  if (content && content.p && content.p.avatar === 'true') { const av = by('#️⃣ Avatar'); const wrap = av && kidsOf(full, av.i).find(x => x.t === 'I' && !x.hid); const base = wrap && (wrap.n === 'Avatar' ? wrap : subOf(full, wrap.i).find(x => x.n === 'Avatar' && x.t === 'I')); const img = base && [base, ...subOf(full, base.i)].find(x => x.fills && x.fills.some(f => f.type === 'IMAGE')); const ic = base && subOf(full, base.i).find(x => x.n === 'Icon' && x.t === 'I' && !x.hid); R.avatar = { variant: av && av.p.variant, wrap: wrap && wrap.n, wrapP: wrap && wrap.p, baseP: base && base.p, img: img ? img.fills.filter(f => f.type === 'IMAGE').map(f => f.imageHash)[0] : null, icon: ic ? glyph(full, ic) : null }; }
  const tl = by('#️⃣ Content Text Left'); R.textVariant = tl && tl.p.variant;
  const ct = by('#️⃣ Content Text'); R.textRight = !!(ct && ct.p && ct.p.textRight === 'true');
  const ti = by('#️⃣ Title'); R.title = ti && ti.p && ti.p['↳ title'];
  const ca = by('#️⃣ Caption'); if (ca && R.textVariant !== 'title') { R.caption = ca.p['↳ caption']; if (ca.p['⚙️ slotLeft'] === 'true') { const ic = subOf(full, ca.i).find(x => x.n === 'Icon' && x.t === 'I'); R.capIcon = ic ? glyph(full, ic) : null; } }
  R.right = []; const bsr = by('#️⃣ Body Slot Right');
  if (R.slotRight && bsr) for (const s of full.filter(x => x.n === '#️⃣ Slot Right Instance' && x.i.startsWith(bsr.i + '.') && !x.hid)) { const k = kidsOf(full, s.i).find(x => !x.hid); const o = { instance: s.p.instance, child: k && k.n }; if (k && k.t === 'I') o.childP = Object.fromEntries(Object.entries(k.p || {}).filter(([a]) => !/iconName/.test(a))); if (k && k.n === 'Icon') o.icon = glyph(full, k); else if (k) { const ic = subOf(full, k.i).find(x => (x.n === 'Icon' || x.n === 'Left Icon') && x.t === 'I' && !x.hid); if (ic) o.icon = glyph(full, ic); const tx = subOf(full, k.i).filter(x => x.t === 'T' && x.n !== 'icon' && x.tx !== undefined); if (tx.length) o.label = tx[0].tx; } R.right.push(o); }
  return R;
}
// live node -> snapshot-format list (for the OLD template defaults)
function liveFull(inst) { const out = []; (function walk(n, path) { if (!('children' in n)) return; n.children.forEach((x, i) => { const pth = path.concat([i]); const r = { i: pth.join('.'), n: x.name, t: x.type[0] }; if (!x.visible) { r.hid = 1; out.push(r); return; } if (x.type === 'TEXT') r.tx = x.characters; if (x.type === 'INSTANCE') r.p = Object.fromEntries(Object.entries(x.componentProperties).map(([k, v]) => [k.replace(/#.*$/, ''), String(v.value)])); if ('fills' in x && x.type !== 'TEXT' && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')) r.fills = x.fills; out.push(r); walk(x, pth); }); })(inst, []); return out; }
const OLD_TPL = await figma.getNodeByIdAsync('24225:40045');
const defCache = {};
async function tplDefault(variant) { if (defCache[variant]) return defCache[variant]; const c = OLD_TPL.children.find(x => x.name === 'variant=' + variant); if (!c) return null; const i = c.createInstance(); figma.currentPage.appendChild(i); const f = await figma.getNodeByIdAsync(i.id); const li = f.findOne(x => x.type === 'INSTANCE' && x.name === 'ListItem'); const d = li ? parseRow(liveFull(li)) : null; if (d) d.v = (await li.getMainComponentAsync()).name.split(', ').slice(0, 3).join(', '); i.remove(); defCache[variant] = d; return d; }
const AVMAP = { genericObject: 'generic' };
const IMAP = { iconOpenInSeparateTab: 'openInNewTab', iconOpen: 'open' };
const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
async function writeRow(liId, R, v, def) {
  const fresh = async () => await figma.getNodeByIdAsync(liId);
  const vv = pv(v); let n = await fresh();
  if (!def || v.split(', ').slice(0, 3).join(', ') !== def.v) set(n, { isClickable: vv.isClickable, isDraggable: vv.isDraggable, isAccordion: vv.isAccordion }, 'ListItem');
  if (R.state && R.state !== 'default') set(n, { state: R.state }, 'ListItem');
  const doAv = R.avatar && (!def || !same(R.avatar, def.avatar)), doRight = !def || !same(R.right, def.right);
  set(find(n, 'Body'), { slotLeft: String(!!R.avatar), slotRight: String(R.right.length > 0) }, 'Body');
  if (doAv) {
    const a = R.avatar; n = await fresh();
    set(find(n, 'AvatarPicker'), { variant: AVMAP[a.variant] || a.variant, size: (a.wrapP && a.wrapP.size) || 'xl' }, 'AvatarPicker');
    n = await fresh(); const pk = find(n, 'AvatarPicker'); const w = pk && pk.children.find(c => c.type === 'INSTANCE');
    const wp = a.wrapP || {}, o = {};
    if (a.wrap === 'AvatarClient') { o.status = wp.status; o.type = wp.type; o.content = wp.logo === 'true' ? 'image' : 'icon'; }
    else if (a.wrap === 'AvatarUser') { o.content = wp.content; o.addOn = wp.isPrimary === 'true' ? 'primary' : 'none'; }
    else if (a.wrap === 'AvatarJob' || a.wrap === 'AvatarEquipment') o.status = wp.status;
    else if (a.baseP) { o.content = a.baseP.content; o.shape = a.baseP.shape; if (a.baseP.content === 'letters') { o['↳ characters'] = a.baseP['↳ characters']; o['↳ character'] = a.baseP['↳ character']; } }
    set(w, o, 'Avatar wrapper ' + (w && w.name));
    n = await fresh(); const pk2 = find(n, 'AvatarPicker');
    if (a.img) { const holder = pk2.findOne(x => 'fills' in x && x.type !== 'TEXT' && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')); if (holder) holder.fills = [{ type: 'IMAGE', imageHash: a.img, scaleMode: 'FILL' }]; else problems.push('no image layer for avatar ' + a.wrap); }
    if (a.icon && (!a.wrap || a.wrap === 'Avatar')) await writeIcon(find(pk2, 'Icon'), a.icon, 'avatar');
  }
  n = await fresh(); set(find(n, 'ItemText'), { textRight: 'false' }, 'ItemText');
  if (R.textRight) problems.push('textRight row not handled: ' + R.title);
  if (!def || R.title !== def.title || R.caption !== def.caption || R.textVariant !== def.textVariant) {
    n = await fresh(); set(find(n, 'Text Left'), { variant: R.textVariant }, 'Text Left');
    n = await fresh(); const tl = find(n, 'Text Left');
    if (!def || R.title !== def.title || R.textVariant !== def.textVariant) set(find(tl, 'Title'), { '↳ label': R.title }, 'Title');
    if (R.caption != null && (!def || R.caption !== def.caption || R.textVariant !== def.textVariant)) set(find(tl, 'Caption'), { '↳ label': R.caption }, 'Caption');
    if (R.capIcon) { set(find(tl, 'Caption'), { slotLeft: 'true' }, 'Caption'); n = await fresh(); await writeIcon(find(find(find(n, 'Text Left'), 'Caption'), 'Icon'), R.capIcon, 'caption'); }
  }
  if (R.right.length && doRight) {
    n = await fresh(); set(find(n, 'Slot Right'), { slots: String(R.right.length) }, 'Slot Right');
    for (let k = 0; k < R.right.length; k++) {
      const o = R.right[k]; n = await fresh(); const sr = find(n, 'Slot Right');
      set(find(sr, 'Slot ' + (k + 1)), { instance: IMAP[o.instance] || o.instance }, 'Slot ' + (k + 1));
      n = await fresh(); const s = find(find(n, 'Slot Right'), 'Slot ' + (k + 1));
      if (o.instance === 'iconButton') { const ib = s.findOne(x => x.type === 'INSTANCE' && x.name === 'IconButton'); set(ib, { size: o.childP && o.childP.size, variant: o.childP && o.childP.variant }, 'IconButton'); await writeIcon(find(s, 'Icon'), o.icon, 'right iconButton'); }
      else if (o.instance === 'button') { const b = s.findOne(x => x.type === 'INSTANCE' && x.name === 'Button'); set(b, { size: o.childP && o.childP.size, variant: o.childP && o.childP.variant }, 'Button'); const lk = b && Object.keys(b.componentProperties).find(k => b.componentProperties[k].type === 'TEXT'); if (lk && o.label) b.setProperties({ [lk]: o.label }); if (o.icon) { set(b, { iconLeft: 'true' }, 'Button'); const b2 = (await fresh()).findOne(x => x.id === b.id) || b; await writeIcon(b2.findOne(x => x.type === 'INSTANCE' && /Icon/.test(x.name)), o.icon, 'button icon'); } }
      else if (!['iconOpenInSeparateTab', 'iconOpen'].includes(o.instance)) problems.push('right instance not handled: ' + o.instance);
    }
  }
}
function applyAnn(node, ann) { if (!ann || !ann.length) return; node.annotations = ann.map(a => { const o = { labelMarkdown: a.labelMarkdown }; if (a.categoryId) o.categoryId = a.categoryId; if (a.properties) o.properties = a.properties; return o; }); }
let LI_SET, TPL_SET, IG_SET;
async function sets() { LI_SET = await figma.importComponentSetByKeyAsync(LI_KEY); IG_SET = await figma.importComponentSetByKeyAsync(IG_KEY); TPL_SET = await figma.getNodeByIdAsync('24524:12034'); }
// build one row (ListItem or ListItem Template) into a slot
async function buildRow(slot, c, sizing) {
  let inst, liId;
  if (c.kind === 'ListItem Template') { const vn = pv(c.v).variant === 'tax' ? 'taxRate' : pv(c.v).variant; const comp = TPL_SET.children.find(x => x.name === 'variant=' + vn); if (!comp) { problems.push('no template variant ' + vn); return; } inst = comp.createInstance(); slot.appendChild(inst); const f = await figma.getNodeByIdAsync(inst.id); liId = f.findOne(x => x.type === 'INSTANCE' && x.name === 'ListItem').id; }
  else if (c.kind === 'ListItem') { inst = LI_SET.defaultVariant.createInstance(); slot.appendChild(inst); liId = inst.id; }
  else { problems.push('row kind ' + c.kind); return; }
  inst.layoutSizingHorizontal = (sizing && sizing[0]) || 'FILL';
  if (!c.row) { problems.push('no parsed row for ' + c.kind); return inst; }
  const def = c.kind === 'ListItem Template' ? await tplDefault(pv(c.v).variant) : null;
  await writeRow(liId, c.row, c.innerV || c.v, def);
  applyAnn(inst, c.ann);
  return inst;
}
// a group (ItemGroup / retired ListItemGroup -> new ItemGroup) with its nested slot rows
async function buildGroup(slot, c, nested, sizing) {
  const ig = IG_SET.defaultVariant.createInstance(); slot.appendChild(ig); ig.layoutSizingHorizontal = (sizing && sizing[0]) || 'FILL';
  const gv = pv(c.v); set(ig, { header: (gv.header === 'true' || gv.label === 'true') ? 'true' : 'false' }, 'ItemGroup');
  if (gv.label === 'true' || gv.header === 'true') problems.push('group header not rebuilt (needs label)');
  const f = await figma.getNodeByIdAsync(ig.id); const bl = f.findOne(x => x.type === 'SLOT' && x.name === 'bodyList');
  for (const k of [...bl.children]) k.remove();
  if (nested) { [bl.paddingTop, bl.paddingRight, bl.paddingBottom, bl.paddingLeft] = nested.pad; bl.itemSpacing = nested.gap; for (let i = 0; i < nested.copies.length; i++) await buildRow(bl, nested.copies[i], nested.sizing[i]); }
  else problems.push('group without nested rows');
  applyAnn(ig, c.ann);
  return ig;
}
