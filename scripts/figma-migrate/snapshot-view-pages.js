// Snapshot one page of the View · Next file before the 2026-12 library update. Replace PAGE_ID.
// Records: TopBarNav title tabs (cloned), desktop TopBarViews (search-off ones cloned for the swap),
// old InputGroups (full visible state, for the swap), field texts + AvatarVendor props (for checking),
// every annotated node. Stores JSON as text layers in a locked frame far right.
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const NAME = '⚠️ Migration snapshot — ' + page.name.replace(/[↳\s]+/, '').trim() + ' 2026-12-01 (do not edit)';
if (page.children.some(c => c.name.startsWith('⚠️ Migration snapshot'))) return { abort: 'snapshot already exists on ' + page.name };
const insts = page.findAllWithCriteria({ types: ['INSTANCE'] });
const topName = n => { let c = n; while (c.parent && c.parent.type !== 'PAGE') c = c.parent; return c.name; };
const props = n => Object.fromEntries(Object.entries(n.componentProperties).map(([k, v]) => [k, v.value]));
const ann = n => ('annotations' in n && n.annotations.length) ? n.annotations.map(a => ({ labelMarkdown: a.labelMarkdown, properties: a.properties, categoryId: a.categoryId })) : null;
const tabRec = t => ({ id: t.id, props: props(t), label: (t.findOne(x => x.type === 'TEXT' && x.name === 'Label') || {}).characters, ann: ann(t), sizing: t.layoutSizingHorizontal });
const texts = n => n.findAll(x => x.type === 'TEXT' && x.visible).map(x => x.name + '=' + x.characters);
function state(root) { const out = []; function walk(n, p) { const r = { p, t: n.type, v: n.visible }; if (n.type === 'TEXT') r.c = n.characters; if (n.type === 'INSTANCE') r.cp = props(n); const a = ann(n); if (a) r.ann = a; out.push(r); if ('children' in n) n.children.forEach((c, i) => walk(c, p + '/' + i + ':' + c.name)); } walk(root, ''); return out; }
let maxX = 0; for (const c of page.children) maxX = Math.max(maxX, c.x + c.width);
let root = null; const created = [];
function ensureRoot() { if (root) return root; root = figma.createAutoLayout('VERTICAL', { name: NAME, itemSpacing: 24 }); root.x = maxX + 4000; root.y = 0; root.fills = [{ type: 'SOLID', color: { r: 1, g: 0.95, b: 0.85 } }]; root.paddingTop = root.paddingBottom = root.paddingLeft = root.paddingRight = 40; created.push(root.id); return root; }
function park(slot, label) { const box = figma.createAutoLayout('HORIZONTAL', { name: label + ' ← ' + slot.id, itemSpacing: slot.itemSpacing }); ensureRoot().appendChild(box); created.push(box.id); const copies = []; for (const c of slot.children) { const cl = c.clone(); box.appendChild(cl); copies.push(cl.id); } return { boxId: box.id, copies }; }
const tbn = [], tbv = [], inputGroups = [], fields = [], vendors = [];
for (const i of insts) {
  const mc = await i.getMainComponentAsync(); if (!mc || !mc.remote) continue;
  const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc;
  if (o.name === '#️⃣ TopBarNavTitleSlotRight') {
    const title = i.parent; const tg = i.findOne(x => x.type === 'INSTANCE' && x.name === 'TabGroup'); const slot = tg && tg.findOne(x => x.type === 'SLOT');
    if (!slot) { tbn.push({ frame: topName(i), srId: i.id, variant: mc.name, noSlot: true }); continue; }
    tbn.push({ frame: topName(i), srId: i.id, srProps: props(i), titleId: title.id, title: (title.findOne(x => x.type === 'TEXT' && x.name === 'Title') || {}).characters, tgId: tg.id, tgProps: props(tg), slotId: slot.id, slotLayout: { pad: [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft], gap: slot.itemSpacing }, kids: slot.children.map(tabRec), park: park(slot, 'TBN tabs'), ann: [ann(i), ann(tg)] });
  } else if (o.name === 'TopBarView' && mc.name.startsWith('breakpoint=desktop')) {
    const tg = i.findOne(x => x.type === 'INSTANCE' && x.name === 'TabGroup'); const slot = tg && tg.findOne(x => x.type === 'SLOT'); const ctrls = i.findOne(x => x.name === 'View Controls');
    tbv.push({ frame: topName(i), id: i.id, variant: mc.name, parentId: i.parent.id, idx: i.parent.children.findIndex(c => c.id === i.id), sizing: [i.layoutSizingHorizontal, i.layoutSizingVertical], ann: ann(i), tgProps: tg && props(tg), slotId: slot && slot.id, slotLayout: slot && { pad: [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft], gap: slot.itemSpacing }, tabs: slot ? slot.children.map(tabRec) : null, park: (slot && mc.name.endsWith('false')) ? park(slot, 'TBV tabs') : null, controls: ctrls ? ctrls.children.map(c => ({ name: c.name, id: c.id, props: c.type === 'INSTANCE' ? props(c) : null, ann: ann(c), state: c.type === 'INSTANCE' && c.name === 'SearchField' ? state(c) : undefined })) : null });
  } else if (o.key.startsWith('4d2f4be2')) {
    const field = i.parent; let input = field; while (input && !(input.type === 'INSTANCE' && input.name === 'Input') && input.parent && input.parent.type !== 'PAGE') input = input.parent;
    inputGroups.push({ frame: topName(i), id: i.id, variant: mc.name, fieldId: field.id, fieldProps: field.type === 'INSTANCE' ? props(field) : null, inputId: input && input.id, inputProps: input && input.type === 'INSTANCE' ? props(input) : null, inputTexts: input ? texts(input) : null, sizing: [i.layoutSizingHorizontal, i.layoutSizingVertical], state: state(i) });
  } else if (['TextField', 'DateField', 'SelectField'].includes(o.name)) {
    fields.push({ id: i.id, set: o.name, variant: mc.name, texts: texts(i), ann: ann(i) });
  } else if (o.name === 'AvatarVendor') vendors.push({ id: i.id, variant: mc.name, props: props(i) });
}
const annotated = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).map(n => ({ id: n.id, n: n.annotations.length, l: (n.annotations[0].labelMarkdown || n.annotations[0].label || '').slice(0, 50) }));
const fpBad = [];
for (const r of tbn.concat(tbv).filter(x => x.park)) { const src = r.kids || r.tabs; for (let k = 0; k < src.length; k++) { const cp = await figma.getNodeByIdAsync(r.park.copies[k]); const lab = (cp.findOne(x => x.type === 'TEXT' && x.name === 'Label') || {}).characters; if (lab !== src[k].label || JSON.stringify(props(cp)) !== JSON.stringify(src[k].props)) fpBad.push(r.park.copies[k]); } }
const snap = { file: '54dNq5bLwhXf3fXwts0Jvx', page: page.id, pageName: page.name, takenAt: '2026-12-01', tbn, tbv, inputGroups, fields, vendors, annotated, annTotal: annotated.length };
const json = JSON.stringify(snap);
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const r0 = ensureRoot(); const chunks = [];
for (let s = 0, k = 0; s < json.length; s += 40000, k++) { const t = figma.createText(); t.name = 'snapshot-json-' + k; t.characters = json.slice(s, s + 40000); t.fontSize = 4; r0.appendChild(t); t.layoutSizingHorizontal = 'FIXED'; t.resize(2000, t.height); t.textAutoResize = 'HEIGHT'; chunks.push(t.id); }
r0.locked = true;
// re-check originals untouched
const bad = []; for (const r of tbn.filter(x => x.slotId)) { const s = await figma.getNodeByIdAsync(r.slotId); if (!s || s.children.length !== r.kids.length) bad.push(r.slotId); } for (const r of tbv.filter(x => x.slotId)) { const s = await figma.getNodeByIdAsync(r.slotId); if (!s || s.children.length !== r.tabs.length) bad.push(r.slotId); }
return { page: page.name, rootId: r0.id, bytes: json.length, chunks: chunks.length, tbn: tbn.length, tbnNoSlot: tbn.filter(x => x.noSlot).length, tbnTabs: tbn.reduce((a, r) => a + (r.kids ? r.kids.length : 0), 0), tbv: tbv.map(x => x.variant.split(', ')[1]).join(','), tbvSwapTabs: tbv.filter(x => x.park).reduce((a, r) => a + r.park.copies.length, 0), inputGroups: inputGroups.map(g => g.variant), fields: fields.length, emptyFieldTexts: fields.filter(f => !f.texts.length).length, vendors: vendors.length, annotated: annotated.length, fpBad, originalsChanged: bad };
