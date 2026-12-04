// Schedule page (23805:30337): 22 InputGroups -> new InputGroup (segments=2) written per segment from the snapshot,
// 40 chips (`↳ label` + slotLeft=false), 2 annotations on parts inside InputGroups. Prepend `const DRY = true|false;`.
const page = await figma.getNodeByIdAsync('23805:30337');
await figma.setCurrentPageAsync(page);
const problems = [], out = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node for ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; const kk = key(n, k); if (!kk) { problems.push(where + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = n.componentProperties[kk].type === 'BOOLEAN' ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
const ann = (n, md, cat, where) => { if (!n) { problems.push('no node for ann ' + where); return; } n.annotations = [{ labelMarkdown: md, categoryId: cat }]; };
const PUB = await figma.importComponentSetByKeyAsync('89badf8f35f0d6828c91c4f471187c25f4b62b60');
const P1 = 'I23856:14513;25131:36419;25284:9614;24101:39426;25284:14055;24225:', P2 = 'I23856:14565;25145:12953;25284:9623;23856:14552;25284:14055;24225:', P3 = 'I23856:14618;25131:36419;25284:9614;24104:14819;25284:14055;24225:', P4 = 'I23856:18875;25131:36419;25284:9614;24104:14894;25284:14055;24225:', P5 = 'I23856:14636;25145:12953;25284:9623;24104:14705;25284:14055;24225:', P6 = 'I23856:18877;25145:12953;25284:9623;24104:15012;25284:14055;24225:';
const T = ';28582:21594;28588:49685';
const DE = [['date', 'false', 'true', 'default', null, 'true', null], ['select', 'false', 'true', 'default', null, 'false', null]];
const DU = [['text', 'false', 'true', 'default', null, 'true', 'hr'], ['select', 'true', 'true', 'default', '00', 'true', 'min']];
const RO = d => ['date', 'true', 'true', 'readOnly', d, 'false', null], SV = (st, v) => ['select', 'true', v || 'true', st, 'Value', 'false', null];
const SPECS = [
  [P1 + '32466' + T, 'true', null, DE, 'calendar|angles-up-down'],
  [P1 + '32468' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  [P2 + '32367' + T, 'true', null, DE, 'calendar|angles-up-down'],
  [P2 + '32369' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  [P3 + '32437' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  [P4 + '32442' + T, 'true', null, [RO('Monday, January 1, 2026'), DE[1]], 'Monday, January 1, 2026|angles-up-down'],
  [P4 + '32444' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  [P5 + '32395' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  [P6 + '32449' + T, 'true', null, [RO('Mon, Jan 1, 2026'), DE[1]], 'Mon, Jan 1, 2026|angles-up-down'],
  [P6 + '32451' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  ['I24104:13842' + T, 'false', 'Provide Scheduled for', [['date', 'false', 'false', 'default', null, 'true', null], SV('default', 'false')], 'calendar|Value|angles-up-down|circle-xmark|Provide Scheduled for'],
  ['I24104:13909' + T, 'false', 'Choose time', [RO('Monday, January 1, 2027'), SV('default', 'false')], 'Monday, January 1, 2027|Value|angles-up-down|circle-xmark|Choose time'],
  ['I24224:31092;29891:101595;28588:49685', 'true', null, [RO('Mon, Jan 1, 2026'), SV('default')], 'Mon, Jan 1, 2026|Value|angles-up-down'],
  ['I24104:14046' + T, 'true', null, [['date', 'false', 'true', 'active', null, 'true', null], SV('default')], 'calendar|Value|angles-up-down'],
  ['I24104:14308' + T, 'true', null, [DE[0], SV('active')], 'calendar|Value|angles-up-down'],
  ['I24104:13710' + T, 'true', null, DE, 'calendar|angles-up-down'],
  ['I24104:13712' + T, 'true', null, DU, 'hr|00|min|angles-up-down'],
  ['I24104:14402' + T, 'true', null, [['text', 'true', 'true', 'default', '1', 'true', 'hr'], ['select', 'true', 'true', 'default', '30', 'true', 'min']], '1|hr|30|min|angles-up-down'],
  ['I24104:14478' + T, 'false', 'Provide Est. duration', [['text', 'false', 'false', 'default', null, 'true', 'hr'], DU[1]], 'hr|00|min|angles-up-down|circle-xmark|Provide Est. duration'],
  ['I24225:72241' + T, 'true', null, [['text', 'true', 'true', 'default', '1', 'true', 'hr'], DU[1]], '1|hr|00|min|angles-up-down'],
  ['I24225:72335' + T, 'true', null, [['text', 'true', 'true', 'default', '2', 'true', 'hr'], ['select', 'true', 'true', 'default', '30', 'true', 'min']], '2|hr|30|min|angles-up-down'],
  ['I24104:14643' + T, 'true', null, [DU[0], ['select', 'true', 'true', 'active', '00', 'true', 'min']], 'hr|00|min|angles-up-down'],
];
async function fieldOf(rid) { const segs = rid.replace(/^I/, '').split(';'); for (let i = segs.length - 1; i >= 1; i--) { const id = (i === 1 ? '' : 'I') + segs.slice(0, i).join(';'); const n = await figma.getNodeByIdAsync(id); if (n && n.name === '#️⃣ Field') return n; } return null; }
const igIds = {};
for (const [rid, valid, help, segs, want] of SPECS) {
  const field = await fieldOf(rid); if (!field) { problems.push('no field ' + rid); continue; }
  const fid = field.id; const G = async () => (await figma.getNodeByIdAsync(fid)).children.find(c => c.type === 'INSTANCE');
  let g = await G(); const m = await g.getMainComponentAsync();
  if (m.parent.key.startsWith('4d2f4be2')) { const sh = g.layoutSizingHorizontal, sv = g.layoutSizingVertical; g.swapComponent(PUB.children.find(c => c.name === 'segments=2, isValid=' + valid + ', state=default')); g = await G(); g.layoutSizingHorizontal = sh; g.layoutSizingVertical = sv; }
  else if (m.parent.key.startsWith('89badf')) set(g, { segments: '2', isValid: valid, state: 'default' }, 'IG');
  else { problems.push('unknown IG main ' + m.parent.name); continue; }
  for (const [name, s] of [['First', segs[0]], ['Last', segs[1]]]) {
    const [fld, filled, v, state, value, sr, suffix] = s;
    g = await G(); set(g.findOne(x => x.name === name), { field: fld, isFilled: filled, isValid: v, state }, name);
    g = await G(); let S = g.findOne(x => x.name === name);
    if (sr !== null) set(S.findOne(x => x.type === 'INSTANCE' && key(x, 'slotRight')), { slotRight: sr }, name + ' body');
    g = await G(); S = g.findOne(x => x.name === name);
    if (filled === 'true') set(S.findOne(x => x.type === 'INSTANCE' && key(x, '↳ value')), { '↳ value': value }, name + ' value');
    else { const p = S.findOne(x => x.type === 'INSTANCE' && 'placeholder' in x.componentProperties); if (p) p.setProperties({ placeholder: 'false' }); else problems.push(name + ' no placeholder ' + rid.slice(-30)); }
    if (suffix) { g = await G(); S = g.findOne(x => x.name === name); set(S.findOne(x => x.type === 'INSTANCE' && key(x, '↳ suffix')), { '↳ suffix': suffix }, name + ' suffix'); }
  }
  if (help) { g = await G(); set(g.findOne(x => x.type === 'INSTANCE' && key(x, '↳ text')), { '↳ text': help }, 'help'); }
  g = await G(); igIds[rid] = g.id; const got = vis(g).join('|');
  out.push(got === want ? 'ok' : rid.slice(-36) + ' WANT ' + want + ' GOT ' + got);
}
// annotations that sat on parts of two old InputGroups
{ const g = await figma.getNodeByIdAsync(igIds['I24104:13842' + T]); ann(g && g.findOne(x => x.name === 'Last'), '**SelectField**\nMin width is --size-24.', '20041:2', 'min width'); }
{ const g = await figma.getNodeByIdAsync(igIds['I24224:31092;29891:101595;28588:49685']); const t = g && g.findOne(x => x.name === 'First').findAll(x => x.type === 'TEXT' && x.visible).find(x => x.characters === 'Mon, Jan 1, 2026'); ann(t, '**Mobile Data Format**\nThe date field uses the compact data version on mobile', '21392:0', 'mobile format'); }
// chips
const LBL = ['30m', '1h', '1h 30m', '2h', '2h 30m'];
const ROOTS = [P1 + '32469', P2 + '32370', P3 + '32438', P4 + '32445', P5 + '32396', P6 + '32452', '24104:13719', '24104:14409'];
const chips = [];
for (const r of ROOTS) { const n = await figma.getNodeByIdAsync(r); if (!n) { problems.push('chip root gone ' + r); continue; } const ids = n.findAll(x => x.type === 'INSTANCE' && x.name === 'Chip').map(c => c.id); if (ids.length !== 5) problems.push('chips ' + ids.length + ' in ' + r);
  for (let i = 0; i < ids.length; i++) set(await figma.getNodeByIdAsync(ids[i]), { '↳ label': LBL[i], slotLeft: 'false' }, 'chip');
  chips.push(n.findAll(x => x.type === 'INSTANCE' && x.name === 'Chip').map(c => vis(c).join('/')).join(',')); }
const annNow = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).length;
const res = { ok: out.filter(o => o === 'ok').length, bad: out.filter(o => o !== 'ok'), chips: [...new Set(chips)], problems, annNow };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
