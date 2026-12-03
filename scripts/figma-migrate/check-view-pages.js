// Read-only: compare one page with its snapshot after the update. Replace PAGE_ID.
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const root = page.children.find(c => c.name.startsWith('⚠️ Migration snapshot'));
const snap = JSON.parse(root.children.filter(c => c.type === 'TEXT').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map(t => t.characters).join(''));
const props = n => Object.fromEntries(Object.entries(n.componentProperties).map(([k, v]) => [k, v.value]));
const setOf = async n => { const mc = await n.getMainComponentAsync(); if (!mc) return {}; const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; return { mc, o, key: o.key, variants: o.type === 'COMPONENT_SET' ? o.children.length : 1 }; };
const label = t => (t.findOne(x => x.type === 'TEXT' && x.name === 'Label') || {}).characters;
const res = { page: page.name.trim() };
// TopBarNav tabs
const tbn = { n: snap.tbn.length, missing: 0, variants: {}, tabsOk: 0, tabsLost: 0, tabsChanged: 0 };
for (const r of snap.tbn) {
  const sr = await figma.getNodeByIdAsync(r.srId); if (!sr) { tbn.missing++; continue; }
  const s = await setOf(sr); tbn.variants[s.mc.name] = (tbn.variants[s.mc.name] || 0) + 1;
  const tg = sr.findOne(x => x.type === 'INSTANCE' && x.name === 'TabGroup'); const slot = tg && tg.findOne(x => x.type === 'SLOT');
  const now = slot ? slot.children.map(label) : [];
  if (!now.length) tbn.tabsLost++; else if (JSON.stringify(now) === JSON.stringify(r.kids.map(k => k.label))) tbn.tabsOk++; else tbn.tabsChanged++;
}
res.tbn = tbn;
// TopBarView desktop
const tbv = { n: snap.tbv.length, missing: 0, mains: {}, tabsOk: 0, tabsBad: 0 };
for (const r of snap.tbv) {
  const i = await figma.getNodeByIdAsync(r.id); if (!i) { tbv.missing++; continue; }
  const s = await setOf(i); const k = s.mc.name + ' | setVariants ' + s.variants + ' | remote ' + s.mc.remote; tbv.mains[k] = (tbv.mains[k] || 0) + 1;
  const tg = i.findOne(x => x.type === 'INSTANCE' && x.name === 'TabGroup'); const slot = tg && tg.findOne(x => x.type === 'SLOT');
  const now = slot ? slot.children.map(label) : [];
  if (JSON.stringify(now) === JSON.stringify((r.tabs || []).map(t => t.label))) tbv.tabsOk++; else tbv.tabsBad++;
  const ctrls = i.findOne(x => x.name === 'View Controls');
  const btnNow = ctrls ? ctrls.children.filter(c => c.type === 'INSTANCE' && c.name === 'Button').map(c => props(c)['↳ text#2279:0']) : [];
  const btnWas = (r.controls || []).filter(c => c.name === 'Button' && c.props['↳ text#2279:0'] !== 'Search').map(c => c.props['↳ text#2279:0']);
  const bk = JSON.stringify(btnWas) + '→' + JSON.stringify(btnNow); tbv.buttons = tbv.buttons || {}; tbv.buttons[bk] = (tbv.buttons[bk] || 0) + 1;
  const sf = ctrls && ctrls.children.find(c => c.name === 'SearchField'); if (sf) { const sk = JSON.stringify(props(sf)); tbv.search = tbv.search || {}; tbv.search[sk] = (tbv.search[sk] || 0) + 1; }
}
res.tbv = tbv;
// InputGroups
if (snap.inputGroups && snap.inputGroups.length) { const ig = { n: snap.inputGroups.length, missing: 0, keys: {} }; for (const r of snap.inputGroups) { const i = await figma.getNodeByIdAsync(r.id); if (!i) { ig.missing++; continue; } const s = await setOf(i); const k = s.o.name + ' ' + s.key.slice(0, 8) + ' ' + s.mc.name; ig.keys[k] = (ig.keys[k] || 0) + 1; } res.inputGroups = ig; }
// fields
if (snap.fields && snap.fields.length) { const f = { n: snap.fields.length, missing: 0, same: 0, diff: [] }; for (const r of snap.fields) { const i = await figma.getNodeByIdAsync(r.id); if (!i) { f.missing++; continue; } const t = i.findAll(x => x.type === 'TEXT' && x.visible).map(x => x.name + '=' + x.characters); const a = r.texts.map(x => x.split('=').slice(1).join('=')).sort().join('|'), b = t.map(x => x.split('=').slice(1).join('=')).sort().join('|'); if (a === b) f.same++; else if (f.diff.length < 6) f.diff.push(r.set + ': [' + a + '] → [' + b + ']'); else f.diff.push('…'); } res.fields = f; }
// vendors
if (snap.vendors && snap.vendors.length) { const v = { n: snap.vendors.length, now: {} }; for (const r of snap.vendors) { const i = await figma.getNodeByIdAsync(r.id); const k = i ? (await setOf(i)).mc.name : 'missing'; v.now[k] = (v.now[k] || 0) + 1; } res.vendors = v; }
// annotations
const annNow = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0 && !(function inSnap(x) { while (x) { if (x.id === root.id) return true; x = x.parent; } return false; })(n));
const before = snap.annotated ? snap.annotated.length : Object.values(snap.annBySection || {}).reduce((a, b) => a + b, 0);
const nowIds = new Set(annNow.map(n => n.id));
res.ann = { before, now: annNow.length, missingIds: snap.annotated ? snap.annotated.filter(a => !nowIds.has(a.id)).map(a => a.id + ' ' + a.l.slice(0, 30)).slice(0, 8) : 'n/a (first page: counts only)' };
return res;
