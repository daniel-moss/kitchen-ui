// Snapshot one page of the "New Job · Series" file before the 2026-12 library update.
// Replace PAGE_ID and __DRY__. DRY run ends in a throw (nothing committed).
// 1. Every SLOT whose content the update deletes (top-down survival test) is CLONED into a parking box.
// 2. Full visible state of every at-risk instance (originals + instances inside the copies).
// 3. Every annotated node outside the copies, with owner + index path.
const DRY = __DRY__;
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const TAG = '⚠️ Migration snapshot — ' + page.name.replace(/[↳\s"]+/g, ' ').trim() + ' 2026-12-04 (do not edit)';
if (page.children.some(c => c.name.startsWith('⚠️ Migration snapshot'))) return { abort: 'snapshot already exists on ' + page.name };
const strip = k => k.replace(/#[^#]*$/, '');
// ---------- survival test (same as survey-new-job-series.js) ----------
const pubCache = {};
function pathsOf(root) { const res = {}; function walk(node, trail) { if (!('children' in node)) return; for (const c of node.children) { const t = trail.concat([c.name]); const p = t.join(' / '); if (c.type === 'INSTANCE') { res[p] = res[p] || 'I'; } else { res[p] = c.type; if (c.type !== 'SLOT') walk(c, t); } } } walk(root, []); return res; }
async function pub(key) { if (key in pubCache) return pubCache[key]; let n = null; try { n = await figma.importComponentSetByKeyAsync(key); } catch (e) { try { n = await figma.importComponentByKeyAsync(key); } catch (e2) {} } if (!n) return (pubCache[key] = null); const u = {}; const vs = n.type === 'COMPONENT_SET' ? n.children : [n]; for (const v of vs) Object.assign(u, pathsOf(v)); return (pubCache[key] = u); }
const mainKey = {};
async function ownerKey(inst) { if (inst.id in mainKey) return mainKey[inst.id]; const mc = await inst.getMainComponentAsync(); let k = null, nm = null; if (mc) { const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; k = o.key; nm = o.name; } return (mainKey[inst.id] = { k, nm, remote: mc && mc.remote }); }
async function classify(n) { const segs = []; let trail = []; let cur = n; while (cur && cur.type !== 'PAGE') { const p = cur.parent; if (!p || p.type === 'PAGE') break; if (p.type === 'SLOT') break; if (p.type === 'INSTANCE') { segs.push({ owner: p, path: [cur.name].concat(trail), child: cur }); trail = []; cur = p; continue; } trail = [cur.name].concat(trail); cur = p; } const top = segs.length ? segs[segs.length - 1].owner : (n.type === 'INSTANCE' ? n : null); return { segs, top }; }
async function verdict(n) { const { segs, top } = await classify(n); let sl = (top || n).parent; while (sl && sl.type !== 'PAGE' && sl.type !== 'SLOT') sl = sl.parent; if (sl && sl.type === 'SLOT') { const sv = await verdict(sl); if (sv.v === 'break') return { v: 'break', top: sv.top, at: 'SLOT LOST in ' + sv.at, outer: sl.id }; if (sv.v === 'frozen') return sv; } if (!top) return { v: 'local' }; const topInfo = await ownerKey(top); if (!topInfo.remote) return { v: 'local', top }; if (!(await pub(topInfo.k))) return { v: 'frozen', top, at: topInfo.nm }; const chain = segs.filter(s => s.child).reverse(); for (const s of chain) { const oi = await ownerKey(s.owner); const P = await pub(oi.k); if (!P) return { v: 'break', top, at: oi.nm + ' (deleted part)' }; const p = s.path.join(' / '); let slot = false; for (let i = 1; i < s.path.length; i++) if (P[s.path.slice(0, i).join(' / ')] === 'SLOT') slot = true; if (slot) return { v: 'survive', top }; if (!(p in P)) return { v: 'break', top, at: oi.nm + ' › ' + p }; } return { v: 'survive', top }; }
// ---------- readers ----------
const varKey = {};
async function vk(id) { if (!(id in varKey)) { const v = await figma.variables.getVariableByIdAsync(id); varKey[id] = v ? v.key : null; } return varKey[id]; }
async function paints(p) { if (!Array.isArray(p)) return 'mixed'; const o = []; for (const x of p) { const r = { type: x.type }; if (x.color) r.color = x.color; if (x.opacity !== undefined && x.opacity !== 1) r.opacity = x.opacity; if (x.visible === false) r.visible = false; if (x.boundVariables && x.boundVariables.color) r.vkey = await vk(x.boundVariables.color.id); if (x.type === 'IMAGE') r.imageHash = x.imageHash; o.push(r); } return o; }
function anns(n) { return (n.annotations || []).map(a => { const r = {}; if (a.labelMarkdown) r.labelMarkdown = a.labelMarkdown; else if (a.label) r.label = a.label; if (a.properties && a.properties.length) r.properties = a.properties; if (a.categoryId) r.categoryId = a.categoryId; return r; }); }
async function propVals(inst) { const o = {}, pv = {}; for (const [k, v] of Object.entries(inst.componentProperties)) { o[strip(k)] = v.value; if (v.boundVariables && v.boundVariables.value) { const key = await vk(v.boundVariables.value.id); if (key) pv[strip(k)] = key; } } return { o, pv }; }
async function setOf(i) { const m = await i.getMainComponentAsync(); if (!m) return null; const s = m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : m; return { m, s }; }
// full visible state, stops at SLOTs (their content is either cloned or recorded on its own)
async function full(inst) {
  const out = [];
  async function walk(n, path) {
    if (!('children' in n)) return;
    for (let i = 0; i < n.children.length; i++) {
      const x = n.children[i]; const pth = path.concat([i]);
      const r = { i: pth.join('.'), n: x.name, t: x.type[0] };
      if (!x.visible) { r.hid = 1; out.push(r); continue; }
      if (x.type === 'TEXT') { r.tx = x.characters; if (x.boundVariables && x.boundVariables.characters) r.txv = await vk(x.boundVariables.characters.id); const f = await paints(x.fills); if (f !== 'mixed' && f.some(p => p.vkey)) r.fill = f.map(p => p.vkey || null); else if (f !== 'mixed' && f.length) r.fillRaw = f; }
      if (x.type === 'INSTANCE') { const so = await setOf(x); if (so) { r.c = so.s.name; r.k = so.s.key; r.v = so.m.name; } const pv = await propVals(x); r.p = pv.o; if (Object.keys(pv.pv).length) r.pv = pv.pv; }
      if (x.type !== 'INSTANCE' && x.type !== 'TEXT' && 'fills' in x) { const f = await paints(x.fills); if (f !== 'mixed' && f.some(p => p.type === 'IMAGE' || p.vkey)) r.fills = f; }
      if (x.annotations && x.annotations.length) r.ann = anns(x);
      if (x.type === 'SLOT') { r.slot = x.children.length; r.slotId = x.id; out.push(r); continue; }
      out.push(r);
      await walk(x, pth);
    }
  }
  await walk(inst, []);
  return out;
}
function fp(nodes) { let t = 0, tl = 0, inst = 0, ann = 0, pl = 0; for (const n of nodes) { const all = [n, ...('findAll' in n ? n.findAll(() => true) : [])]; for (const x of all) { if (x.type === 'TEXT') { t++; tl += x.characters.length; } if (x.type === 'INSTANCE') { inst++; pl += JSON.stringify(Object.values(x.componentProperties).map(v => v.value)).length; } if (x.annotations) ann += x.annotations.length; } } return [t, tl, inst, ann, pl]; }
function idxPath(n, stop) { const p = []; let c = n; while (c && c !== stop && c.parent && c.parent.type !== 'PAGE') { p.unshift(c.parent.children.findIndex(x => x.id === c.id)); c = c.parent; if (c === stop) break; } return p; }
function namePath(n, stop) { const p = []; let c = n; while (c && c !== stop && c.type !== 'PAGE') { p.unshift(c.name); c = c.parent; } return p.join(' / '); }
const ownerInst = s => { let p = s.parent; while (p && p.type !== 'INSTANCE' && p.type !== 'PAGE') p = p.parent; return p && p.type === 'INSTANCE' ? p : null; };
// ---------- 1. clone every lost slot ----------
let maxX = 0; for (const c of page.children) maxX = Math.max(maxX, c.x + c.width);
const root = figma.createAutoLayout('HORIZONTAL', { name: TAG, itemSpacing: 200 });
page.appendChild(root); root.x = maxX + 20000; root.y = 0; root.fills = [{ type: 'SOLID', color: { r: 1, g: 0.95, b: 0.85 } }];
root.paddingTop = root.paddingBottom = root.paddingLeft = root.paddingRight = 80;
const rec = { v: 1, file: 'QtcqFYKY3rwgAS9QTxEHlU', pageId: page.id, pageName: page.name, takenAt: '2026-12-04', slots: [], items: [], ann: [] };
const lostSlots = new Set();
for (const sl of page.findAllWithCriteria({ types: ['SLOT'] })) {
  if (!sl.children.length) continue;
  const r = await verdict(sl); if (r.v !== 'break') continue;
  const own = ownerInst(sl); const so = own && await setOf(own);
  lostSlots.add(sl.id);
  const kids = [...sl.children];
  const e = { slotId: sl.id, slotName: sl.name, ownerId: own && own.id, ownerKind: so && so.s.name, ownerV: so && so.m.name, ownerPath: own && namePath(own), at: r.at, outerSlot: r.outer || null, ownerIdxInOuter: (r.outer && own) ? idxPath(own, await figma.getNodeByIdAsync(r.outer)) : null,
    w: sl.width, gap: sl.itemSpacing, pad: [sl.paddingTop, sl.paddingRight, sl.paddingBottom, sl.paddingLeft], dir: sl.layoutMode, wrap: sl.layoutWrap,
    sizing: kids.map(k => [k.layoutSizingHorizontal, k.layoutSizingVertical]), kidIds: kids.map(k => k.id), fp: fp(kids) };
  const box = figma.createAutoLayout(sl.layoutMode === 'HORIZONTAL' ? 'HORIZONTAL' : 'VERTICAL', { name: 'slot:' + sl.id + ' owner:' + (own && own.id) });
  root.appendChild(box);
  if (box.layoutMode === 'VERTICAL') { box.counterAxisSizingMode = 'FIXED'; box.resize(Math.max(sl.width, 1), box.height); box.primaryAxisSizingMode = 'AUTO'; }
  box.itemSpacing = sl.itemSpacing || 0;
  for (const k of kids) { const c = k.clone(); box.appendChild(c); try { c.layoutSizingHorizontal = k.layoutSizingHorizontal; } catch (er) {} }
  e.box = box.id; rec.slots.push(e);
}
for (const e of rec.slots) { const b = await figma.getNodeByIdAsync(e.box); const ch = []; for (const c of b.children) ch.push(await figma.getNodeByIdAsync(c.id)); e.copyIds = ch.map(c => c.id); e.fpCopy = fp(ch); }
const inLost = n => { let p = n.parent; while (p && p.type !== 'PAGE') { if (p.type === 'SLOT' && lostSlots.has(p.id)) return true; p = p.parent; } return false; };
const boxOf = n => { let p = n; while (p && p.parent && p.parent !== root) p = p.parent; return p && p.parent === root ? p : null; };
// ---------- 2. at-risk instances: full state ----------
const KINDS = new Set(['DisplayModule', 'Card', 'ItemGroup', 'ListItemGroup', 'GroupLabel', 'SelectListItemGroup', 'Chip', 'ListItem', 'ListItem Template', 'InputGroup', 'DateField', 'SelectField', 'TextField', 'Input', 'Toast', 'AvatarClient', 'AvatarUser', 'User Avatar Template', 'Avatar', 'AvatarStack', 'User AvatarStack Template', 'Badge', 'EmptyState Template', 'SelectList']);
const FULLK = new Set(['DisplayModule', 'Card', 'ItemGroup', 'ListItemGroup', 'GroupLabel', 'Chip', 'ListItem', 'ListItem Template', 'InputGroup', 'DateField', 'SelectField', 'TextField', 'Toast', 'Badge', 'User AvatarStack Template']);
const scan = [...page.findAllWithCriteria({ types: ['INSTANCE'] }).filter(i => !inLost(i) && !boxOf(i)), ...root.findAllWithCriteria({ types: ['INSTANCE'] })];
for (const i of scan) {
  const so = await setOf(i); if (!so || !so.m.remote || !KINDS.has(so.s.name)) continue;
  const box = boxOf(i);
  const pv = await propVals(i);
  const r = { kind: so.s.name, k: so.s.key.slice(0, 10), id: i.id, v: so.m.name, p: pv.o, path: namePath(i, box ? root : null), parentId: i.parent.id, idxInParent: i.parent.children.findIndex(c => c.id === i.id), sizing: [i.layoutSizingHorizontal, i.layoutSizingVertical] };
  if (Object.keys(pv.pv).length) r.pv = pv.pv;
  if (box) { r.box = box.name; r.idx = idxPath(i, box); }
  if (i.annotations && i.annotations.length) r.ann = anns(i);
  if (FULLK.has(so.s.name)) r.full = await full(i);
  else if (so.s.name === 'Input' || so.s.name === 'SelectList' || so.s.name === 'EmptyState Template') r.texts = i.findAllWithCriteria({ types: ['TEXT'] }).filter(t => t.visible).map(t => [t.name, t.characters]);
  rec.items.push(r);
}
// ---------- 3. annotations outside the copies ----------
for (const n of page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0)) {
  if (boxOf(n)) continue;
  let top = n, p = n.parent; while (p && p.type !== 'PAGE') { if (p.type === 'INSTANCE') top = p; if (p.type === 'SLOT') break; p = p.parent; }
  rec.ann.push({ id: n.id, t: n.type, name: n.name, inLost: inLost(n), top: top.id, topName: top.name, idx: idxPath(n, top), path: namePath(n), txt: n.type === 'TEXT' ? n.characters : undefined, ann: anns(n) });
}
// ---------- store ----------
await figma.loadFontAsync({ family: 'Inter', style: 'Regular' });
const json = JSON.stringify(rec);
const data = figma.createAutoLayout('VERTICAL', { name: 'data' });
root.insertChild(0, data);
for (let o = 0, n = 0; o < json.length; o += 40000, n++) { const t = figma.createText(); t.name = 'chunk ' + n; t.characters = json.slice(o, o + 40000); t.fontSize = 4; data.appendChild(t); t.resize(1200, t.height); t.textAutoResize = 'HEIGHT'; }
root.locked = true;
// ---------- checks ----------
const kinds = {}; for (const e of rec.items) { const k = e.kind + (e.box ? ' (copy)' : ''); kinds[k] = (kinds[k] || 0) + 1; }
const slotKinds = {}; for (const e of rec.slots) { const k = e.ownerKind + (e.outerSlot ? ' (nested)' : ''); slotKinds[k] = (slotKinds[k] || 0) + 1; }
const fpBad = rec.slots.filter(e => JSON.stringify(e.fp) !== JSON.stringify(e.fpCopy)).map(e => [e.slotId, e.fp, e.fpCopy]);
const lbl = k => [...new Set(rec.items.filter(e => e.kind === k).map(e => (e.full || []).filter(x => x.tx !== undefined).map(x => x.tx).join('|')))];
const origChanged = []; for (const e of rec.slots) { const s = await figma.getNodeByIdAsync(e.slotId); if (!s || s.children.length !== e.kidIds.length) origChanged.push(e.slotId); }
const res = { page: page.name, root: root.id, bytes: json.length, chunks: data.children.length, slotKinds, copies: rec.slots.reduce((a, e) => a + e.kidIds.length, 0), fpBad, origChanged, kinds, ann: rec.ann.length, annInLost: rec.ann.filter(a => a.inLost).length, annInCopies: rec.slots.filter(e => !e.outerSlot).reduce((a, e) => a + e.fp[3], 0),
  chipLabels: lbl('Chip').slice(0, 25), groupLabels: lbl('GroupLabel').slice(0, 15), dateFields: lbl('DateField').slice(0, 10), inputGroups: lbl('InputGroup').slice(0, 10), pads: rec.slots.map(e => e.ownerKind + ':' + e.pad.join('/') + ' g' + e.gap) };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return res;
