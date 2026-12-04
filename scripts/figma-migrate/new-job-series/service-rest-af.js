const page = await figma.getNodeByIdAsync('23805:30335');
await figma.setCurrentPageAsync(page);
const log = [], problems = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node for ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; const kk = key(n, k); if (!kk) { problems.push((where || n.name) + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = (n.componentProperties[kk].type === 'BOOLEAN') ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const find = (n, name) => n && n.findOne(x => x.type === 'INSTANCE' && x.name === name);
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
let iconCol = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === '⚙ migration icons');
const iconVars = {};
async function iconVar(name) { if (!iconCol) iconCol = figma.variables.createVariableCollection('⚙ migration icons'); if (!iconVars[name]) { const all = await figma.variables.getLocalVariablesAsync('STRING'); iconVars[name] = all.find(v => v.variableCollectionId === iconCol.id && v.name === name); if (!iconVars[name]) { const v = figma.variables.createVariable(name, iconCol, 'STRING'); v.setValueForMode(iconCol.modes[0].modeId, name); v.scopes = ['TEXT_CONTENT']; iconVars[name] = v; } } return iconVars[name]; }
async function writeIcon(iconInst, name, where) { if (!iconInst || !name) return; const t = iconInst.type === 'TEXT' ? iconInst : iconInst.findOne(x => x.type === 'TEXT'); if (!t) { problems.push('no glyph ' + where); return; } if (t.characters === name) return; t.setBoundVariable('characters', await iconVar(name)); log.push(name + ' @' + where); }
const ann = (n, md, cat, where) => { if (!n) { problems.push('no node for ann ' + where); return; } n.annotations = [{ labelMarkdown: md, categoryId: cat }]; };
// old template defaults (old set still in the file)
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
const annNow = figma.currentPage.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).length;
const res = { DONE, problems, icons: log.length, annNow };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
