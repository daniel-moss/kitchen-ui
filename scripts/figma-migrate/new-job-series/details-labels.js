// Details: 13 GroupLabels, 4 EmptyState icons, 11 annotations whose nodes got new ids. DRY ends in a throw.
const page = await figma.getNodeByIdAsync('18594:94273');
await figma.setCurrentPageAsync(page);
const problems = [], log = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { const kk = key(n, k); if (!kk) { problems.push(where + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = n.componentProperties[kk].type === 'BOOLEAN' ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
let iconCol = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === '⚙ migration icons');
const iconVars = {};
async function iconVar(name) { if (!iconCol) iconCol = figma.variables.createVariableCollection('⚙ migration icons'); if (!iconVars[name]) { const all = await figma.variables.getLocalVariablesAsync('STRING'); iconVars[name] = all.find(v => v.variableCollectionId === iconCol.id && v.name === name); if (!iconVars[name]) { const v = figma.variables.createVariable(name, iconCol, 'STRING'); v.setValueForMode(iconCol.modes[0].modeId, name); v.scopes = ['TEXT_CONTENT']; iconVars[name] = v; } } return iconVars[name]; }
async function writeIcon(icon, name, where) { if (!icon) { problems.push('no icon ' + where); return; } const t = icon.findOne(x => x.type === 'TEXT'); if (t.characters === name) return; t.setBoundVariable('characters', await iconVar(name)); log.push(name + ' @' + where); }
const ann = (n, md, cat, where) => { if (!n) { problems.push('no node for ann ' + where); return; } n.annotations = [{ labelMarkdown: md, categoryId: cat }]; };
const IMG = 'b8fe7f95a11d1f365b3824b95b52514203d69841';
const G = [
  ['I23808:19018;25251:14693;23808:19020', 'client', "McDonald's", 'plus'], ['I23808:19018;25251:14693;23808:19549', 'client', 'Taco Bell', 'plus'], ['I23808:19018;25251:14693;23808:19021', 'client', 'KFC', null, 'Inactive'],
  ['I23808:18777;25251:14685;23808:19687', 'client', "McDonald's", 'plus'], ['I23808:18777;25251:14685;23808:19688', 'client', 'Taco Bell', 'plus'],
  ['I23810:12583;25251:14685;23810:12865', 'active'], ['I23810:12583;25251:14685;24116:25766', 'inactive'],
  ['I23810:12990;25251:14695;23810:12993', 'active'], ['I23810:12990;25251:14695;23810:12994', 'inactive'],
  ['I22389:38915;25251:14685;24116:27075', 'active'], ['I22389:38915;25251:14685;24116:27076', 'inactive'],
  ['I22389:38939;25251:14693;22389:38934', 'active'], ['I22389:38939;25251:14693;22389:38938', 'inactive'],
];
const res = [];
for (const [gid, kind, label, right, caption] of G) {
  const grp = await figma.getNodeByIdAsync(gid); if (!grp) { problems.push('group gone ' + gid); continue; }
  const glId = grp.findOne(x => x.name === 'GroupLabel').id;
  const fresh = async () => await figma.getNodeByIdAsync(glId);
  let gl = await fresh();
  const lab = kind === 'active' ? 'Active' : kind === 'inactive' ? 'Inactive' : label;
  set(gl.findOne(x => x.name === 'Label' && x.type === 'INSTANCE'), { '↳ label': lab, slotLeft: 'true' }, 'Label');
  gl = await fresh();
  if (kind === 'client') {
    set(gl.findOne(x => x.name === 'Slot Left'), { instance: 'avatar' }, 'Slot Left');
    gl = await fresh(); set(gl.findOne(x => x.name === 'Slot Left').findOne(x => x.type === 'INSTANCE'), { variant: 'client', size: 'sm' }, 'AvatarPicker');
    gl = await fresh(); const pk = gl.findOne(x => x.name === 'Slot Left').findOne(x => x.type === 'INSTANCE'); const w = pk.children.find(c => c.type === 'INSTANCE');
    set(w, { status: 'none', type: 'business', content: 'image' }, 'AvatarClient ' + w.name);
    gl = await fresh(); const holder = gl.findOne(x => x.name === 'Slot Left').findOne(x => 'fills' in x && x.type !== 'TEXT' && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE'));
    if (holder) holder.fills = [{ type: 'IMAGE', imageHash: IMG, scaleMode: 'FILL' }]; else problems.push('no image layer ' + gid);
    if (right) { set(gl, { slotRight: 'true' }, 'GroupLabel'); gl = await fresh(); const ib = gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'IconButton'); set(ib, { size: 'md', variant: 'ghost' }, 'IconButton'); gl = await fresh(); await writeIcon(gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'Icon'), right, 'GL right'); }
    if (caption) { set(gl.findOne(x => x.name === 'Content'), { caption: 'true' }, 'Content'); gl = await fresh(); set(gl.findOne(x => x.name === 'Caption' && x.type === 'INSTANCE'), { '↳ caption': caption }, 'Caption'); }
  } else {
    set(gl.findOne(x => x.name === 'Slot Left'), { instance: 'icon' }, 'Slot Left');
    gl = await fresh(); const ic = gl.findOne(x => x.name === 'Slot Left').findOne(x => x.name === 'Icon');
    set(ic, { style: 'solid', size: '14px', rotation: kind === 'active' ? '90' : '0' }, 'GL icon');
    gl = await fresh(); await writeIcon(gl.findOne(x => x.name === 'Slot Left').findOne(x => x.name === 'Icon'), kind === 'active' ? 'circle-minus' : 'ban', 'GL left');
  }
  gl = await fresh(); res.push(vis(gl).join('|'));
}
// GroupLabel "Add Location" IconButton annotation (McDonald's group, desktop list)
{ const gl = (await figma.getNodeByIdAsync('I23808:19018;25251:14693;23808:19020')).findOne(x => x.name === 'GroupLabel'); ann(gl.findOne(x => x.name === 'Slot Right').findOne(x => x.name === 'IconButton'), "**Add Location**\n1. Opens [the \"New location\" form](https://www.figma.com/design/YS6a5CL3rjnN3LpSNLhx7h/%22New-Location%22-Form---Current-Version?node-id=13019-11186) for a related client\n2. When the user creates a location, the location is being selected automatically. The user is taken back to \"New Job\" flow.\n3. Triggers [the tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23817-13534&t=6LXmWJlX2lDBw6nl-4)", '20041:0', 'GL iconbutton'); }
// items in the new Items slots (old ids gone; placed on the first items)
const items = async gid => (await figma.getNodeByIdAsync(gid)).findOne(x => x.type === 'SLOT' && x.name === 'Items').children;
{ const it = await items('I23808:19018;25251:14693;23808:19020'); ann(it[0], "**Copy**\n[Documentation ->](https://www.figma.com/design/ArSNpC1K8KiEvjCRHTzaLd/Design-System?node-id=27216-22097&t=J1auwa3QXpWVkQjK-4)", '21392:0', 'loc item'); }
{ const it = await items('I23810:12990;25251:14695;23810:12993'); ann(it[0], "**SelectListItem Copy**\n[Documentation ->](https://www.figma.com/design/ArSNpC1K8KiEvjCRHTzaLd/Design-System?node-id=28279-21163&t=J1auwa3QXpWVkQjK-4)", '21392:0', 'client item 1'); ann(it[1], "**SelectListItem**\nOpens [the \"New location\" form](https://www.figma.com/design/YS6a5CL3rjnN3LpSNLhx7h/%22New-Location%22-Form---Current-Version?node-id=13019-11186)", '20041:0', 'client item 2'); }
{ const it = await items('I23810:17758;25251:14330;23810:17806'); const t = it[0].findAll(x => x.type === 'TEXT' || x.type === 'INSTANCE'); const title = it[0].findOne(x => x.name === 'Title'), cap = it[0].findOne(x => x.name === 'Caption'); ann(title, "**Title**\n1. Format: [branch\\_name];\n2. Truncates, if doesn't for 1 line;", '21392:0', 'branch title'); ann(cap, "**Caption**\n1. Format: [branch\\_address];\n2. Truncates, if doesn't for 1 line;", '21392:0', 'branch caption'); log.push('branch item0 ' + vis(it[0]).join('|')); }
{ const it = await items('I23811:12328;25251:14693;23811:12333'); ann(it[0], "**Default Selection**\n\"Direct\" is a default", '20041:2', 'source item'); log.push('source item0 ' + vis(it[0]).join('|')); }
{ const it = await items('I23811:12330;25251:14685;23811:12339'); ann(it[0].findOne(x => x.name === 'Title'), "**Abbreviation**\nIf provided, we add it after the name, in parentheses.", '21392:0', 'source mobile title'); log.push('source m item0 ' + vis(it[0]).join('|')); }
// HintTriggers in the Billing Intention mobile radio items (new ids, same order)
const HT = ['24524:38721;25443:12896;26910:21365', '24524:38722;26910:21484', '24524:38723;26910:21484'];
const HTL = ['24069-35768', '24069-35769', '24069-35789'];
for (let i = 0; i < 3; i++) { const n = await figma.getNodeByIdAsync('I22382:38706;25284:14055;24223:24810;29891:101595;28588:58429;25443:13634;' + HT[i] + ';26910:21131;26421:32798;26242:60388'); ann(n, "**HintTrigger**\nTriggers [the Tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=" + HTL[i] + "&t=OjGlEPErhow4UREj-4)", '20041:0', 'hint ' + i); }
// EmptyState icons: building-user (override lost)
for (const id of ['I23810:13524;25251:14688;23810:14387', 'I23810:13527;25251:14692;23810:14761', 'I22389:38925;25251:14688;22389:38924', 'I22389:38949;25251:14330;22389:38948']) await writeIcon(await figma.getNodeByIdAsync(id + ';27164:1900;27161:140253;23352:62460;23352:62293'), 'building-user', 'empty ' + id.slice(1, 12));
const annNow = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).length;
if (DRY) throw new Error('DRY ' + JSON.stringify({ res, problems, log, annNow }));
return { res, problems, log, annNow };
