// NOTE: new ListItem Slot 1 is the RIGHTMOST slot; old right list is left-to-right, so old k -> Slot (len - k).
// ---- Service page (23805:30335): 11 DM bodies + 4 Card bodies. Expects DRY. ----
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
async function buildGroup(slot, g) {
  const ig = IG_SET.defaultVariant.createInstance(); slot.appendChild(ig); ig.layoutSizingHorizontal = 'FILL';
  set(ig, { header: String(!!g.header) }, 'ItemGroup');
  if (g.truncated) set(ig, { isTruncated: 'true' }, 'ItemGroup');
  let f = await figma.getNodeByIdAsync(ig.id); const bl = f.findOne(x => x.type === 'SLOT' && x.name === 'bodyList');
  for (const k of [...bl.children]) k.remove();
  [bl.paddingTop, bl.paddingRight, bl.paddingBottom, bl.paddingLeft] = [4, 4, 4, 4]; bl.itemSpacing = 0;
  const built = []; for (const r of g.rows) built.push(await buildRow(bl, r));
  if (g.header) {
    f = await figma.getNodeByIdAsync(ig.id); const gl = f.findOne(x => x.name === 'GroupLabel'); const glId = gl.id;
    set(gl.findOne(x => x.name === 'Label' && x.type === 'INSTANCE'), { '↳ label': g.header[0], slotLeft: 'true' }, 'GL Label');
    let g2 = await figma.getNodeByIdAsync(glId); set(g2.findOne(x => x.name === 'Slot Left'), { instance: 'icon' }, 'GL Slot Left');
    g2 = await figma.getNodeByIdAsync(glId); set(g2.findOne(x => x.name === 'Slot Left').findOne(x => x.name === 'Icon'), { style: 'regular', size: '14px' }, 'GL icon');
    g2 = await figma.getNodeByIdAsync(glId); await writeIcon(g2.findOne(x => x.name === 'Slot Left').findOne(x => x.name === 'Icon'), g.header[1], 'GL');
  }
  if (g.ann) ann(ig, g.ann[0], g.ann[1], 'group');
  return { ig, built };
}
// ---------- data ----------
const A_FORM = ['**"Form" ListItem**\nOpens the Dialog with the form. Preview only – all inputs are read-only', '20041:0'];
const A_REQ = ['**"Required Form" ListItem**\n[Documentation →](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23837-19048&t=9CPzuq1Aoxe5MAFw-11)', '20041:2'];
const A_CTX = ['**"Context Menu" iconButton**\n1. Removes the forms from the list\n2. Triggers [the Tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23837-19051&t=6LXmWJlX2lDBw6nl-4)', '20041:0'];
const A_RMF = ['**"Remove" iconButton**\n1. Removes the forms from the list\n2. Triggers [the Tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23837-19051&t=6LXmWJlX2lDBw6nl-4)', '20041:0'];
const A_GRP = ['**ItemGroup**\nOnly shown if there are forms', '20041:2'];
const A_RMC = ['**"Remove" IconButton**\n1. Clears the SelectField\n2. Triggers [the Tooltip](https://www.figma.com/design/QtcqFYKY3rwgAS9QTxEHlU/%22New-Job%22-Form---Next-Update?node-id=23818-13083&t=6LXmWJlX2lDBw6nl-4)', '20041:0'];
const A_REV = ['**"Review" LinkButton**\nOpens [the "Contact" SidePanel](https://www.figma.com/design/yHAKtZA0xLw4AqxooiOHYI/%22Contact%22-Side-Panel---Next-Update?node-id=21874-10859)', '20041:0'];
const FORM = (title, caption, right, a) => ({ v: 'isClickable=true, isDraggable=true, isAccordion=false', ann: a, row: { avatar: { variant: 'generic', icon: 'clipboard-list-check' }, textVariant: caption ? 'titleCaption' : 'title', title, caption, right } });
const R_EL = { instance: 'iconButton', icon: 'ellipsis', size: 'md', variant: 'ghost' }, R_XM = { instance: 'iconButton', icon: 'xmark', size: 'md', variant: 'muted' };
const OPEN = { instance: 'iconOpenInSeparateTab', icon: 'arrow-up-right' };
const RECALL = { instance: 'button', icon: 'clock-rotate-left', size: 'lg', variant: 'subtle', label: 'Set as recall' }, RECALL_IB = { instance: 'iconButton', icon: 'clock-rotate-left', size: 'lg', variant: 'subtle' };
const JOB = (n, status, caption, right, clickable = true) => ({ tpl: 'job', v: 'isClickable=' + clickable + ', isDraggable=false, isAccordion=false', row: { avatar: { variant: 'job', wrapP: { size: 'xl', status }, img: null }, textVariant: 'titleCaption', title: 'JOB-1000' + n + '  ·  Standard labor', caption, right } });
const FIN = 'Finalized on Jan 1, 2027 by Lorne R.';
const RECALLS = r => [1, 2, 3].map(n => JOB(n, 'finalized', FIN, r));
const SIMILAR = () => [JOB(1, 'upcoming', 'Scheduled on Jan 1, 2027 by Lorne R.', [OPEN]), JOB(2, 'active', 'Active on Jan 1, 2027 by Lorne R.', [OPEN]), JOB(3, 'onHold (External)', 'On hold on Jan 1, 2027 by Lorne R.', [OPEN])];
const CONTACT = { tpl: 'contact', v: 'isClickable=false, isDraggable=false, isAccordion=false', row: { avatar: { variant: 'user', wrapP: { size: 'xl', content: 'image' }, img: '216871ebf3ec4759c4c7489e623ad5e863dcf1bc' }, textVariant: 'titleCaption', title: 'Lorne Riddle', caption: '(987) 654-3210  ·  email@account.com', right: [R_XM] } };
const HDR_RECALL = ['titleCaption', 'Possible recalls', 'Match the selected service and/or the equipment'], HDR_SIMILAR = ['title', 'Similar jobs'];
const SLOTS = [
  { id: '24338:15110', dm: 'bodyOnly', gap: 16, groups: [{ rows: [{ tpl: 'equipment', eq: 'default' }, { tpl: 'equipment', eq: 'warning' }] }] },
  { id: 'I23838:13112;25284:14055;24181:34799', dm: 'bodyOnly', gap: 0, forms: true, groups: [{ header: ['Public', 'globe'], rows: [FORM('Form name', null, [R_EL, R_XM], A_FORM), FORM('Form name', 'Required for "Service name"', [R_EL], A_REQ)] }, { header: ['Private', 'lock'], ann: A_GRP, rows: [FORM('Form name', null, [R_EL, R_XM]), FORM('Form name', null, [R_EL, R_XM])] }] },
  { id: 'I24087:26649;25284:14055;24090:26903', hdr: HDR_RECALL, gap: 16, groups: [{ rows: RECALLS([RECALL, OPEN]) }] },
  { id: '24094:31321', hdr: HDR_RECALL, gap: 16, groups: [{ rows: RECALLS([RECALL, OPEN]) }] },
  { id: '24094:31474', hdr: HDR_RECALL, gap: 16, groups: [{ rows: RECALLS([RECALL_IB, OPEN]) }] },
  { id: '24084:22561', hdr: HDR_RECALL, gap: 16, groups: [{ truncated: true, rows: RECALLS([OPEN]) }] },
  { id: '24155:23368', hdr: HDR_SIMILAR, gap: 16, groups: [{ rows: SIMILAR() }] },
  { id: '24086:23786', hdr: HDR_SIMILAR, gap: 16, groups: [{ rows: SIMILAR() }] },
  { id: '24086:23788', hdr: HDR_SIMILAR, gap: 16, groups: [{ truncated: true, rows: SIMILAR() }] },
  { id: 'I24087:26683;25443:12896;25443:12892;24087:26686', card: true, rows: [JOB(1, 'finalized', 'Finalized on Jan 1, 2025 by Lorne R.', [OPEN], false)] },
  { id: '24121:18438', card: true, rows: [CONTACT], rmAnn: true },
  { id: '24121:18570', card: true, banner: true, rows: [CONTACT] },
  { id: '24121:18757', card: true, rows: [CONTACT] },
];
const out = [];
for (const S of SLOTS) {
  let h = await figma.getNodeByIdAsync(S.id); if (!h) { problems.push('holder gone ' + S.id); continue; }
  if (S.dm) set(h, { variant: S.dm }, 'DM');
  if (S.hdr) { h = await figma.getNodeByIdAsync(S.id); const tl = find(find(h, 'Header'), 'Text Left'); set(tl, { variant: S.hdr[0] }, 'DM Text Left'); h = await figma.getNodeByIdAsync(S.id); const tl2 = find(find(h, 'Header'), 'Text Left'); set(find(tl2, 'Title'), { '↳ label': S.hdr[1] }, 'DM Title'); if (S.hdr[2]) set(find(tl2, 'Caption'), { '↳ label': S.hdr[2] }, 'DM Caption'); }
  if (S.banner) {
    set(h, { alertRing: 'true', banner: 'true', status: 'warning' }, 'Card'); h = await figma.getNodeByIdAsync(S.id);
    set(find(h, 'AlertBanner'), { '↳ copy': 'Some details require your attention!', CTA: 'true' }, 'AlertBanner'); h = await figma.getNodeByIdAsync(S.id);
    const lb = find(h, 'AlertBanner').findOne(x => x.type === 'INSTANCE' && /L.nkButton/.test(x.name)); set(lb, { _copy: 'Review' }, 'LinkButton'); ann(lb, A_REV[0], A_REV[1], 'review');
  }
  h = await figma.getNodeByIdAsync(S.id);
  const slot = h.findAllWithCriteria({ types: ['SLOT'] }).find(s => s.name === 'body');
  for (const k of [...slot.children]) k.remove();
  if (S.card) { [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft] = [4, 4, 4, 4]; slot.itemSpacing = 0; for (const r of S.rows) { const b = await buildRow(slot, r); if (S.rmAnn) { const n = await figma.getNodeByIdAsync(b.liId); ann(find(find(n, 'Slot Right'), 'IconButton'), A_RMC[0], A_RMC[1], 'contact remove'); } } }
  else { [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft] = [0, 0, 0, 0]; slot.itemSpacing = S.gap; for (const g of S.groups) { const r = await buildGroup(slot, g); if (S.forms && g.header[0] === 'Public') { const n = await figma.getNodeByIdAsync(r.built[0].liId); const sr = find(n, 'Slot Right'); ann(find(find(sr, 'Slot 2'), 'IconButton'), A_CTX[0], A_CTX[1], 'ctx'); ann(find(find(sr, 'Slot 1'), 'IconButton'), A_RMF[0], A_RMF[1], 'rm form'); } } }
  out.push([S.id.slice(-11), vis(await figma.getNodeByIdAsync(S.id)).join('|').slice(0, 400)]);
}
const res = { out, problems, icons: log.length };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
