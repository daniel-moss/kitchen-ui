// Service part 2: Duration InputGroups, chips, GroupLabels, annotations, empty Equipment DM, standalone rows.
const page = await figma.getNodeByIdAsync('23805:30335');
await figma.setCurrentPageAsync(page);
const LI_KEY = 'cf991cac0139ddf5075933229014e5d92458d906', IG_KEY = '6e2a7e317ec0905fd4e8e8fb43ca97dd72102fc9';
const log = [], problems = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node for ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; const kk = key(n, k); if (!kk) { problems.push((where || n.name) + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = (n.componentProperties[kk].type === 'BOOLEAN') ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const find = (n, name) => n && n.findOne(x => x.type === 'INSTANCE' && x.name === name);
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
const pv = s => Object.fromEntries((s || '').split(', ').filter(Boolean).map(a => a.split('=')));
let iconCol = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === '⚙ migration icons');
const iconVars = {};
async function iconVar(name) { if (!iconCol) iconCol = figma.variables.createVariableCollection('⚙ migration icons'); if (!iconVars[name]) { const all = await figma.variables.getLocalVariablesAsync('STRING'); iconVars[name] = all.find(v => v.variableCollectionId === iconCol.id && v.name === name); if (!iconVars[name]) { const v = figma.variables.createVariable(name, iconCol, 'STRING'); v.setValueForMode(iconCol.modes[0].modeId, name); v.scopes = ['TEXT_CONTENT']; iconVars[name] = v; } } return iconVars[name]; }
async function writeIcon(iconInst, name, where) { if (!iconInst || !name) return; const t = iconInst.type === 'TEXT' ? iconInst : iconInst.findOne(x => x.type === 'TEXT'); if (!t) { problems.push('no glyph ' + where); return; } if (t.characters === name) return; t.setBoundVariable('characters', await iconVar(name)); log.push(name + ' @' + where); }
const ann = (n, md, cat, where) => { if (!n) { problems.push('no node for ann ' + where); return; } n.annotations = [{ labelMarkdown: md, categoryId: cat }]; };
// old template defaults (old set still in the file)
const kidsOf = (full, i) => { const d = i.split('.').length + 1; return full.filter(x => x.i.startsWith(i + '.') && x.i.split('.').length === d); };
const subOf = (full, i) => full.filter(x => x.i.startsWith(i + '.'));
const glyph = (full, e) => { const t = subOf(full, e.i).find(x => x.n === 'icon' && x.tx !== undefined); return t ? t.tx : (e.p && e.p.iconName); };
function parseRow(full) {
  if (!full || !full.some(x => x.n === '#️⃣ Item')) return null;
  const by = n => full.find(x => x.n === n && !x.hid);
  const body = by('#️⃣ Body'), content = by('#️⃣ Content');
  const R = { slotRight: !!(body && body.p && body.p['⚙️ slotRight'] === 'true') };
  if (content && content.p && content.p.avatar === 'true') { const av = by('#️⃣ Avatar'); const wrap = av && kidsOf(full, av.i).find(x => x.t === 'I' && !x.hid); const base = wrap && (wrap.n === 'Avatar' ? wrap : subOf(full, wrap.i).find(x => x.n === 'Avatar' && x.t === 'I')); const img = base && [base, ...subOf(full, base.i)].find(x => x.fills && x.fills.some(f => f.type === 'IMAGE')); R.avatar = { variant: av && av.p.variant, wrapP: wrap && wrap.p, img: img ? img.fills.filter(f => f.type === 'IMAGE').map(f => f.imageHash)[0] : null }; }
  const tl = by('#️⃣ Content Text Left'); R.textVariant = tl && tl.p.variant;
  const ti = by('#️⃣ Title'); R.title = ti && ti.p && ti.p['↳ title'];
  const ca = by('#️⃣ Caption'); if (ca && R.textVariant !== 'title') R.caption = ca.p['↳ caption'];
  R.right = []; const bsr = by('#️⃣ Body Slot Right');
  if (R.slotRight && bsr) for (const s of full.filter(x => x.n === '#️⃣ Slot Right Instance' && x.i.startsWith(bsr.i + '.') && !x.hid)) { const k = kidsOf(full, s.i).find(x => !x.hid); const o = { instance: s.p.instance }; if (k && k.n === 'Icon') o.icon = glyph(full, k); else if (k) { const ic = subOf(full, k.i).find(x => (x.n === 'Icon' || x.n === 'Left Icon') && x.t === 'I' && !x.hid); if (ic) o.icon = glyph(full, ic); } R.right.push(o); }
  return R;
}
function liveFull(inst) { const out = []; (function walk(n, path) { if (!('children' in n)) return; n.children.forEach((x, i) => { const pth = path.concat([i]); const r = { i: pth.join('.'), n: x.name, t: x.type[0] }; if (!x.visible) { r.hid = 1; out.push(r); return; } if (x.type === 'TEXT') r.tx = x.characters; if (x.type === 'INSTANCE') r.p = Object.fromEntries(Object.entries(x.componentProperties).map(([k, v]) => [k.replace(/#.*$/, ''), String(v.value)])); if ('fills' in x && x.type !== 'TEXT' && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')) r.fills = x.fills; out.push(r); walk(x, pth); }); })(inst, []); return out; }
const OLD_TPL = await figma.getNodeByIdAsync('24225:40045');
const defCache = {};
async function tplDefault(variant) { if (variant in defCache) return defCache[variant]; const c = OLD_TPL.children.find(x => x.name === 'variant=' + variant); const i = c.createInstance(); figma.currentPage.appendChild(i); const f = await figma.getNodeByIdAsync(i.id); const li = f.findOne(x => x.type === 'INSTANCE' && x.name === 'ListItem'); const d = parseRow(liveFull(li)); d.v = (await li.getMainComponentAsync()).name.split(', ').slice(0, 3).join(', '); i.remove(); defCache[variant] = d; return d; }
const IMAP = { iconOpenInSeparateTab: 'openInNewTab', iconOpen: 'open' };
const cmpAv = a => a && { variant: a.variant, status: a.wrapP && a.wrapP.status, content: a.wrapP && (a.wrapP.content || a.wrapP.logo), img: a.img };
const cmpR = r => (r || []).map(o => ({ instance: o.instance, icon: o.icon }));
async function writeRow(liId, R, v, def) {
  const fresh = async () => await figma.getNodeByIdAsync(liId);
  const vv = pv(v); let n = await fresh();
  if (!def || v.split(', ').slice(0, 3).join(', ') !== def.v) set(n, { isClickable: vv.isClickable, isDraggable: vv.isDraggable, isAccordion: vv.isAccordion }, 'ListItem');
  const doAv = R.avatar && (!def || JSON.stringify(cmpAv(R.avatar)) !== JSON.stringify(cmpAv(def.avatar))), doRight = !def || JSON.stringify(cmpR(R.right)) !== JSON.stringify(cmpR(def.right));
  set(find(n, 'Body'), { slotLeft: String(!!R.avatar), slotRight: String(R.right.length > 0) }, 'Body');
  if (doAv) {
    const a = R.avatar; n = await fresh();
    set(find(n, 'AvatarPicker'), { variant: a.variant, size: 'xl' }, 'AvatarPicker');
    n = await fresh(); const w = find(n, 'AvatarPicker').children.find(c => c.type === 'INSTANCE');
    const wp = a.wrapP || {}, o = {};
    if (a.variant === 'user') { o.content = wp.content; o.addOn = 'none'; }
    else if (a.variant === 'job') o.status = wp.status;
    else { o.content = 'icon'; o.shape = 'square'; }
    set(w, o, 'Avatar wrapper ' + (w && w.name));
    n = await fresh(); const pk2 = find(n, 'AvatarPicker');
    if (a.img) { const holder = pk2.findOne(x => 'fills' in x && x.type !== 'TEXT' && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')); if (holder) holder.fills = [{ type: 'IMAGE', imageHash: a.img, scaleMode: 'FILL' }]; else problems.push('no image layer'); }
    if (a.icon) await writeIcon(find(pk2, 'Icon'), a.icon, 'avatar');
  }
  n = await fresh(); set(find(n, 'ItemText'), { textRight: 'false' }, 'ItemText');
  if (!def || R.title !== def.title || R.caption !== def.caption || R.textVariant !== def.textVariant) {
    n = await fresh(); set(find(n, 'Text Left'), { variant: R.textVariant }, 'Text Left');
    n = await fresh(); const tl = find(n, 'Text Left');
    if (!def || R.title !== def.title || R.textVariant !== def.textVariant) set(find(tl, 'Title'), { '↳ label': R.title }, 'Title');
    if (R.caption != null && (!def || R.caption !== def.caption || R.textVariant !== def.textVariant)) set(find(tl, 'Caption'), { '↳ label': R.caption }, 'Caption');
  }
  if (R.right.length && doRight) {
    n = await fresh(); set(find(n, 'Slot Right'), { slots: String(R.right.length) }, 'Slot Right');
    for (let k = 0; k < R.right.length; k++) {
      const o = R.right[k]; n = await fresh();
      set(find(find(n, 'Slot Right'), 'Slot ' + (R.right.length - k)), { instance: IMAP[o.instance] || o.instance }, 'Slot ' + (R.right.length - k));
      n = await fresh(); const s = find(find(n, 'Slot Right'), 'Slot ' + (R.right.length - k));
      if (o.instance === 'iconButton') { set(find(s, 'IconButton'), { size: o.size, variant: o.variant }, 'IconButton'); n = await fresh(); await writeIcon(find(find(find(n, 'Slot Right'), 'Slot ' + (R.right.length - k)), 'Icon'), o.icon, 'right iconButton'); }
      else if (o.instance === 'button') { const b = find(s, 'Button'); set(b, { size: o.size, variant: o.variant, iconLeft: 'true' }, 'Button'); n = await fresh(); const b2 = find(find(find(n, 'Slot Right'), 'Slot ' + (R.right.length - k)), 'Button'); const lk = Object.keys(b2.componentProperties).find(kk => b2.componentProperties[kk].type === 'TEXT'); if (lk) b2.setProperties({ [lk]: o.label }); else problems.push('button no text prop'); n = await fresh(); await writeIcon(find(find(find(find(n, 'Slot Right'), 'Slot ' + (R.right.length - k)), 'Button'), 'Left Icon'), o.icon, 'button icon'); }
      else if (!IMAP[o.instance]) problems.push('right instance not handled: ' + o.instance);
    }
  }
}
const LI_SET = await figma.importComponentSetByKeyAsync(LI_KEY), IG_SET = await figma.importComponentSetByKeyAsync(IG_KEY), TPL_SET = await figma.getNodeByIdAsync('24524:12034');
async function buildRow(slot, c) {
  let inst, liId;
  if (c.tpl) { const comp = TPL_SET.children.find(x => x.name === 'variant=' + c.tpl); inst = comp.createInstance(); slot.appendChild(inst); const f = await figma.getNodeByIdAsync(inst.id); liId = f.findOne(x => x.type === 'INSTANCE' && x.name === 'ListItem').id; }
  else { inst = LI_SET.defaultVariant.createInstance(); slot.appendChild(inst); liId = inst.id; }
  inst.layoutSizingHorizontal = 'FILL';
  if (c.eq) { // equipment template: the snapshot row was already the NEW template; write only what differs from its default
    if (c.eq === 'warning') { let n = await figma.getNodeByIdAsync(liId); set(find(n, 'AvatarPicker'), { variant: 'warning' }, 'AvatarPicker'); n = await figma.getNodeByIdAsync(liId); set(find(find(n, 'Text Left'), 'Title'), { '↳ label': 'Name  ·  No Manufacturer' }, 'Title'); }
  } else { const def = c.tpl ? await tplDefault(c.tpl) : null; await writeRow(liId, c.row, c.v, def); }
  if (c.ann) ann(inst, c.ann[0], c.ann[1], 'row');
  return { inst, liId };
}

const DONE = [];
// A. Duration InputGroups (old textSelect, empty) -> new InputGroup segments=2: First text empty + suffix "hr", Last select "00" + suffix "min"
const PUB = await figma.importComponentSetByKeyAsync('89badf8f35f0d6828c91c4f471187c25f4b62b60');
for (const id of ['I23833:14951;25131:34361;25284:7199;24177:34438', 'I23833:15114;25131:33942;25284:7199;24177:34556', 'I23833:15314;25131:33942;25284:7199;24177:34644']) {
  const inp = await figma.getNodeByIdAsync(id); const before = vis(inp).join('|');
  const fid = inp.findOne(x => x.name === '#️⃣ Field').id;
  const G = async () => (await figma.getNodeByIdAsync(fid)).children.find(c => c.type === 'INSTANCE');
  let g = await G(); const m = await g.getMainComponentAsync(); if (!m.parent.key.startsWith('4d2f4be2')) { problems.push('IG not old ' + id); continue; }
  const sh = g.layoutSizingHorizontal, sv = g.layoutSizingVertical;
  g.swapComponent(PUB.children.find(c => c.name === 'segments=2, isValid=true, state=default'));
  g = await G(); g.layoutSizingHorizontal = sh; g.layoutSizingVertical = sv;
  set(g.findOne(x => x.name === 'First').findOne(x => x.type === 'INSTANCE' && key(x, 'slotRight')), { slotRight: 'true' }, 'First body');
  g = await G(); set(g.findOne(x => x.name === 'First').findAll(x => x.type === 'INSTANCE' && key(x, 'placeholder') && Object.keys(x.componentProperties).some(k => k === key(x, 'placeholder') && x.componentProperties[k].type === 'BOOLEAN'))[0], { placeholder: 'false' }, 'First placeholder');
  g = await G(); set(g.findOne(x => x.name === 'First').findOne(x => x.type === 'INSTANCE' && key(x, '↳ suffix')), { '↳ suffix': 'hr' }, 'First suffix');
  g = await G(); set(g.findOne(x => x.name === 'Last'), { isFilled: 'true' }, 'Last');
  g = await G(); set(g.findOne(x => x.name === 'Last').findOne(x => x.type === 'INSTANCE' && key(x, '↳ value')), { '↳ value': '00', slotRight: 'true' }, 'Last value');
  g = await G(); set(g.findOne(x => x.name === 'Last').findOne(x => x.type === 'INSTANCE' && key(x, '↳ suffix')), { '↳ suffix': 'min' }, 'Last suffix');
  const after = vis(await figma.getNodeByIdAsync(id)).join('|'); DONE.push(['IG', before === after ? 'same' : before + ' => ' + after]);
}
// B. Chips: label + slotLeft=false
const CH = [['I23833:14951;25131:34361;25284:7199;24177:34439;29520:32976;24225:', ['44967', '44968', '44969', '44970', '44971']], ['I23833:15114;25131:33942;25284:7199;24177:34557;29520:32976;24225:', ['44979', '44980', '44981', '44982', '44983']], ['I23833:15314;25131:33942;25284:7199;24177:34645;29520:32976;24225:', ['44973', '44974', '44975', '44976', '44977']]];
const LBL = ['30m', '1h', '1h 30m', '2h', '2h 30m']; let chips = [];
for (const [p, ids] of CH) for (let i = 0; i < 5; i++) { const c = await figma.getNodeByIdAsync(p + ids[i]); set(c, { '↳ label': LBL[i], slotLeft: 'false' }, 'chip'); chips.push(vis(await figma.getNodeByIdAsync(p + ids[i])).join('/')); }
DONE.push(['chips', chips.join(',')]);
// C. GroupLabels: label + slotRight IconButton plus
const GLS = [['I23818:12540;25251:14685;24116:25982;25334:25132', 'Service client'], ['I23818:12540;25251:14685;24116:25983;25334:25132', 'Service location'], ['I23819:13225;25334:25060', 'Service client'], ['I23819:13431;25334:25060', 'Service location'], ['I23819:13452;25334:25060', 'Billing client'], ['I23817:13361;25251:14693;23817:13352;25334:25132', 'Service client', 'A1'], ['I23817:13361;25251:14693;23817:13356;25334:25132', 'Service location', 'A2'], ['I23817:13361;25251:14693;23817:13360;25334:25060', 'Billing client', 'A3'], ['I23820:11800;25251:14685;23820:11789;25334:25132', 'Service client'], ['I23820:11800;25251:14685;23820:11794;25334:25132', 'Service location'], ['I23820:11820;25251:14693;23820:11809;25334:25132', 'Service client'], ['I23820:11820;25251:14693;23820:11814;25334:25132', 'Service location']];
const TT = '\n2. Triggers [the Tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23818-13117&t=6LXmWJlX2lDBw6nl-4)';
const GA = { A1: '**Add Service Client Contact**\n1. Opens [the "New client contact" form](https://www.figma.com/design/gYDJtiGxD5SDeSJnkWlRIe/%22New-Contact%22-Form---Next-Update?node-id=21969-3648&t=9vneFm16YfaDcIMM-11)' + TT, A2: '**Add Location Contact**\n1. Opens [the "New location contact" form](https://www.figma.com/design/gYDJtiGxD5SDeSJnkWlRIe/%22New-Contact%22-Form---Next-Update?node-id=21969-3561&t=9vneFm16YfaDcIMM-4)' + TT, A3: '**Add Billing Client Contact**\n1. Opens ["New client contact" form](https://www.figma.com/design/gYDJtiGxD5SDeSJnkWlRIe/%22New-Contact%22-Form---Next-Update?node-id=21969-3648&t=9vneFm16YfaDcIMM-11)' + TT };
const gls = [];
for (const [id, label, a] of GLS) {
  const F = async () => await figma.getNodeByIdAsync(id); let gl = await F(); if (!gl) { problems.push('GL gone ' + id); continue; }
  set(gl.findOne(x => x.name === 'Label' && x.type === 'INSTANCE'), { '↳ label': label, slotLeft: 'false' }, 'GL Label');
  gl = await F(); set(gl, { slotRight: 'true' }, 'GroupLabel');
  gl = await F(); set(gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'IconButton'), { size: 'md', variant: 'ghost' }, 'GL IconButton');
  gl = await F(); await writeIcon(gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'Icon'), 'plus', 'GL right');
  gl = await F(); if (a) ann(gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'IconButton'), GA[a], '20041:0', a);
  gls.push(vis(await F()).join('/'));
}
DONE.push(['gls', gls.join(',')]);
// D/E. annotations on nodes with new ids
ann(await figma.getNodeByIdAsync('I24087:26649;25284:14055;24223:26088;29891:101595;28588:58429;25443:13634;24524:39189'), '**"Recall" RadioItem**\n[Documentation ->](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=17205-69747&t=yaisgmip8w3UFg0g-11)', '20041:2', 'recall radio');
{ const items = (await figma.getNodeByIdAsync('I23817:13361;25251:14693;23817:13352')).children.find(x => x.name === 'Items').children; ann(items[0], '**Copy**[ Documentation ->](https://www.figma.com/design/ArSNpC1K8KiEvjCRHTzaLd/Design-System?node-id=27172-49095&t=ZFUGmWIGvqHjYXwZ-4)', '21392:0', 'contact item'); DONE.push(['item0', vis(items[0]).join('/')]); }
// F. empty Equipment DM 24338:19107: clone the twin DM 24338:17735 body (same rows in the snapshot)
// (24338:19107 is an orphan id; the real DM I23965:16327;25284:14055;24338:19107 kept its body)
// G. standalone rows
const R_EL = { instance: 'iconButton', icon: 'ellipsis', size: 'md', variant: 'ghost' }, OPEN = { instance: 'iconOpenInSeparateTab', icon: 'arrow-up-right' };
const JOBR = (status, title, caption, right) => ({ avatar: { variant: 'job', wrapP: { size: 'xl', status }, img: null }, textVariant: 'titleCaption', title, caption, right });
const J1 = 'JOB-10001  ·  Standard labor', FIN = 'Finalized on Jan 1, 2027 by Lorne R.', J3 = 'JOB-10003  ·  Standard labor', HOLD = 'On hold on Jan 1, 2027 by Lorne R.';
const ROWS = [
  ['24092:27635', null, 'isClickable=true, isDraggable=false, isAccordion=false', { avatar: { variant: 'generic', icon: 'clipboard-list-check' }, textVariant: 'titleCaption', title: 'Form name', caption: 'Required for "Service name"', right: [R_EL] }],
  ['24092:27771', null, 'isClickable=true, isDraggable=false, isAccordion=false', { avatar: { variant: 'generic', icon: 'clipboard-list-check' }, textVariant: 'titleCaption', title: 'Form name', caption: 'Required for "Equipment name"', right: [R_EL] }],
  ['24094:31662', 'job', 'isClickable=true, isDraggable=false, isAccordion=false', JOBR('finalized', J1, FIN, [{ instance: 'button', icon: 'clock-rotate-left', size: 'lg', variant: 'subtle', label: 'Set as recall' }, OPEN]), ['Button', '**"Set As Recall"**\n1. Flips the "Type" radio to "Recall"\n2. Fills the "Recall To" input with this job\n3. Marks the row as chosen', '20041:0']],
  ['24094:31706', 'job', 'isClickable=true, isDraggable=false, isAccordion=false', JOBR('finalized', J1, FIN, [{ instance: 'button', icon: 'circle-check', size: 'lg', variant: 'ghost', label: 'Selected' }, OPEN]), ['Button', '**Selected As Recall**\n1. When the user clicks on "Set as recall", the button changes to this. The button is read-only\n2. Selecting another job, resets the button\n3. Selecting the "New" type resets the button', '20041:2']],
  ['24094:31849', 'job', 'isClickable=true, isDraggable=false, isAccordion=false', JOBR('finalized', J1, FIN, [{ instance: 'iconButton', icon: 'clock-rotate-left', size: 'lg', variant: 'subtle' }, OPEN]), ['IconButton', '**"Set As Recall" IconButton**\nThe button turns into an IconButton on mobile', '20041:2']],
  ['24094:31850', 'job', 'isClickable=true, isDraggable=false, isAccordion=false', JOBR('finalized', J1, FIN, [{ instance: 'iconButton', icon: 'circle-check', size: 'lg', variant: 'ghost' }, OPEN])],
  ['24086:24389', 'job', 'isClickable=true, isDraggable=false, isAccordion=false', JOBR('onHold (External)', J3, HOLD, [OPEN])],
  ['24086:24460', 'job', 'isClickable=false, isDraggable=false, isAccordion=false', JOBR('onHold (External)', J3, HOLD, [])],
];
for (const [id, tpl, v, R, a] of ROWS) {
  const n0 = await figma.getNodeByIdAsync(id); const liId = tpl ? n0.findOne(x => x.type === 'INSTANCE' && x.name === 'ListItem').id : id;
  await writeRow(liId, R, v, tpl ? await tplDefault(tpl) : null);
  if (a) { const n = await figma.getNodeByIdAsync(liId); ann(find(find(find(n, 'Slot Right'), 'Slot ' + R.right.length), a[0]), a[1], a[2], 'row ann ' + id); }
  DONE.push([id, vis(await figma.getNodeByIdAsync(id)).join('|')]);
}
const annNow = figma.currentPage.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).length;
const res = { DONE, problems, icons: log.length, annNow };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
