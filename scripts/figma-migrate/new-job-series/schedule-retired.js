// ---- Schedule page (23805:30337): swap the 4 RETIRED DisplayModules (cc66fa8d, local "Series Preview" body)
// and the 3 standalone RETIRED ListItems (f2d3d499) to the new DisplayModule / ItemGroup / ListItem.
// Rows are read LIVE from the old nodes (content intact), rebuilt, compared, then the old node is removed.
// Old "visit" avatar has no AvatarPicker variant now -> generic + calendar icon (FLAG: "day" exists).
const DRY = true; // set false to commit
const page = await figma.getNodeByIdAsync('23805:30337');
await figma.setCurrentPageAsync(page);
const LI_KEY = 'cf991cac0139ddf5075933229014e5d92458d906', IG_KEY = '6e2a7e317ec0905fd4e8e8fb43ca97dd72102fc9', DM_KEY = '52ffee91fdd5bbbca1aff2280e869a6a7af1adea';
const DMS = ['I23856:14618;25131:36419;25284:9614;23856:17242;25284:14055;24225:32440', 'I23856:14636;25145:12953;25284:9623;23856:18101;25284:14055;24225:32460', '18604:52060', '24104:15245'];
const SOLO = ['21172:42611', '21172:42633', '21172:42656'];
const problems = [], log = [];
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
function set(n, o, where) { if (!n) { problems.push('no node for ' + where); return; } const x = {}; for (const [k, v] of Object.entries(o)) { if (v === undefined || v === null) continue; const kk = key(n, k); if (!kk) { problems.push((where || n.name) + ': no prop ' + k); continue; } if (String(n.componentProperties[kk].value) === String(v)) continue; x[kk] = (n.componentProperties[kk].type === 'BOOLEAN') ? (v === true || v === 'true') : v; } if (Object.keys(x).length) n.setProperties(x); }
const find = (n, name) => n && n.findOne(x => x.type === 'INSTANCE' && x.name === name);
let iconCol = (await figma.variables.getLocalVariableCollectionsAsync()).find(c => c.name === '⚙ migration icons');
const iconVars = {};
async function iconVar(name) { if (!iconCol) iconCol = figma.variables.createVariableCollection('⚙ migration icons'); if (!iconVars[name]) { const all = await figma.variables.getLocalVariablesAsync('STRING'); iconVars[name] = all.find(v => v.variableCollectionId === iconCol.id && v.name === name); if (!iconVars[name]) { const v = figma.variables.createVariable(name, iconCol, 'STRING'); v.setValueForMode(iconCol.modes[0].modeId, name); v.scopes = ['TEXT_CONTENT']; iconVars[name] = v; } } return iconVars[name]; }
async function writeIcon(iconInst, name, where) { if (!iconInst || !name) { problems.push('no icon ' + where); return; } const t = iconInst.findOne(x => x.type === 'TEXT'); if (!t) { problems.push('no glyph ' + where); return; } if (t.characters === name) return; t.setBoundVariable('characters', await iconVar(name)); log.push(name + ' @' + where); }
const idx = n => n.parent.children.findIndex(c => c.id === n.id);
// ---- read an old row live ----
function readRow(r) {
  const t = r.findOne(x => x.type === 'TEXT' && x.name === 'Title'), c = r.findOne(x => x.type === 'TEXT' && x.name === 'Caption');
  const el = r.findOne(x => x.name === '#SlotRight_Element'); const slot = el && el.componentProperties[key(el, 'slot')].value;
  const right = el && el.children.find(x => x.visible);
  const imgs = right ? right.findAll(x => x.visible && 'fills' in x && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')).map(x => x.fills.find(f => f.type === 'IMAGE').imageHash) : [];
  const ic = r.findOne(x => x.type === 'TEXT' && x.name === 'icon');
  return { title: t && t.characters, caption: c && c.characters, slot, imgs, icon: ic && ic.characters, ann: r.annotations || [] };
}
const LI_SET = await figma.importComponentSetByKeyAsync(LI_KEY), IG_SET = await figma.importComponentSetByKeyAsync(IG_KEY), DM_SET = await figma.importComponentSetByKeyAsync(DM_KEY);
const LI_COMP = LI_SET.children.find(c => /isClickable=false/.test(c.name) && /isDraggable=false/.test(c.name) && /isAccordion=false/.test(c.name) && /state=default/.test(c.name) && /size=default/.test(c.name) && /slotBottom=false/.test(c.name) && /isLoading=false/.test(c.name) && /open=false/.test(c.name)) || LI_SET.defaultVariant;
async function buildRow(parent, at, R) {
  const inst = LI_COMP.createInstance(); if (at == null) parent.appendChild(inst); else parent.insertChild(at, inst);
  inst.layoutSizingHorizontal = 'FILL'; const id = inst.id; const fresh = async () => await figma.getNodeByIdAsync(id);
  let n = await fresh(); set(find(n, 'Body'), { slotLeft: 'true', slotRight: 'true' }, 'Body');
  n = await fresh(); set(find(n, 'AvatarPicker'), { variant: 'generic', size: 'xl' }, 'AvatarPicker');
  n = await fresh(); await writeIcon(find(find(n, 'AvatarPicker'), 'Icon'), R.icon || 'calendar', 'avatar');
  n = await fresh(); set(find(n, 'ItemText'), { textRight: 'false' }, 'ItemText');
  n = await fresh(); set(find(n, 'Text Left'), { variant: 'titleCaption' }, 'Text Left');
  n = await fresh(); const tl = find(n, 'Text Left'); set(find(tl, 'Title'), { '↳ label': R.title }, 'Title'); set(find(tl, 'Caption'), { '↳ label': R.caption }, 'Caption');
  n = await fresh(); set(find(n, 'Slot Right'), { slots: '1' }, 'Slot Right');
  n = await fresh(); set(find(find(n, 'Slot Right'), 'Slot 1'), { instance: R.slot === 'avatarStack' ? 'avatarGroup' : 'avatar' }, 'Slot 1');
  n = await fresh(); const s1 = find(find(n, 'Slot Right'), 'Slot 1');
  if (R.slot === 'avatarStack') {
    const users = s1.findAll(x => x.type === 'INSTANCE' && x.name === 'AvatarUser' && x.visible);
    if (users.length !== R.imgs.length) problems.push('group size ' + users.length + ' vs ' + R.imgs.length);
    users.forEach((u, i) => { const h = u.findOne(x => 'fills' in x && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')); if (h && R.imgs[i]) h.fills = [{ type: 'IMAGE', imageHash: R.imgs[i], scaleMode: 'FILL' }]; else problems.push('group img ' + i); });
  } else if (R.imgs.length) {
    const h = s1.findOne(x => 'fills' in x && Array.isArray(x.fills) && x.fills.some(f => f.type === 'IMAGE')); if (h) h.fills = [{ type: 'IMAGE', imageHash: R.imgs[0], scaleMode: 'FILL' }]; else problems.push('no avatar img');
  } else {
    const u = find(s1, 'AvatarUser'); const m = await u.getMainComponentAsync(); const opts = m.parent.componentPropertyDefinitions[key(u, 'content')].variantOptions;
    const ph = opts.find(o => /placeholder|icon/.test(o)); if (ph) set(u, { content: ph }, 'AvatarUser placeholder'); else problems.push('no placeholder option: ' + opts.join('/'));
  }
  if (R.ann.length) (await fresh()).annotations = R.ann.map(a => ({ labelMarkdown: a.labelMarkdown || a.label, categoryId: a.categoryId }));
  return id;
}
const labels = n => { const tl = find(n, 'Text Left'); return tl ? tl.findAll(x => x.type === 'TEXT').map(x => x.characters).join('/') : '?'; };
const out = [];
// ---- DisplayModules ----
for (const id of DMS) {
  const old = await figma.getNodeByIdAsync(id); if (!old) { problems.push('DM gone ' + id); continue; }
  const rows = old.children[0].children.filter(c => c.visible).map(readRow);
  const parent = old.parent, at = idx(old), lh = old.layoutSizingHorizontal, w = old.width;
  const dm = DM_SET.defaultVariant.createInstance(); parent.insertChild(at, dm);
  if (lh === 'FILL') dm.layoutSizingHorizontal = 'FILL'; else { dm.resize(w, dm.height); dm.layoutSizingHorizontal = 'FIXED'; }
  set(dm, { variant: 'bodyOnly' }, 'DM'); const dmId = dm.id;
  let d = await figma.getNodeByIdAsync(dmId); const slot = d.findAllWithCriteria({ types: ['SLOT'] }).find(s => s.name === 'body');
  for (const k of [...slot.children]) k.remove();
  [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft] = [0, 0, 0, 0]; slot.itemSpacing = 0;
  const ig = IG_SET.defaultVariant.createInstance(); slot.appendChild(ig); ig.layoutSizingHorizontal = 'FILL'; set(ig, { header: 'false' }, 'ItemGroup');
  const g = await figma.getNodeByIdAsync(ig.id); const bl = g.findOne(x => x.type === 'SLOT' && x.name === 'bodyList');
  for (const k of [...bl.children]) k.remove();
  [bl.paddingTop, bl.paddingRight, bl.paddingBottom, bl.paddingLeft] = [4, 4, 4, 4]; bl.itemSpacing = 0;
  for (const R of rows) await buildRow(bl, null, R);
  const nd = await figma.getNodeByIdAsync(dmId);
  const now = nd.findAll(x => x.type === 'INSTANCE' && x.name === 'ListItem').map(labels).join('|');
  const was = rows.map(r => r.title + '/' + r.caption).join('|');
  if (now === was) old.remove(); else problems.push('DM text differs ' + id + ' :: ' + was.slice(0, 120) + ' :: ' + now.slice(0, 120));
  out.push([dmId, rows.length, now === was]);
}
// ---- standalone rows ----
for (const id of SOLO) {
  const old = await figma.getNodeByIdAsync(id); if (!old) { problems.push('row gone ' + id); continue; }
  const R = readRow(old); const parent = old.parent, at = idx(old);
  const nid = await buildRow(parent, at, R);
  const n = await figma.getNodeByIdAsync(nid);
  const ok = labels(n) === R.title + '/' + R.caption && (n.annotations || []).length === R.ann.length;
  if (ok) old.remove(); else problems.push('row differs ' + id);
  out.push([nid, R.slot, R.imgs.length, ok]);
}
const res = { out, problems, icons: log.length };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
