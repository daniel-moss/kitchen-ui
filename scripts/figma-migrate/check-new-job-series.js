// Read-only, AFTER the update: compare one page with its snapshot. Replace PAGE_ID + ROOT_ID.
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const root = await figma.getNodeByIdAsync('ROOT_ID');
const data = root.findOne(n => n.name === 'data');
const rec = JSON.parse(data.children.filter(c => c.name.startsWith('chunk ')).sort((a, b) => +a.name.slice(6) - +b.name.slice(6)).map(c => c.characters).join(''));
const inRoot = n => { let p = n; while (p && p.type !== 'PAGE') { if (p.id === root.id) return true; p = p.parent; } return false; };
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
const recTx = r => (r.full || []).filter(x => x.tx !== undefined).map(x => x.tx);
// slots
const slots = [];
for (const e of rec.slots) {
  const own = e.ownerId && await figma.getNodeByIdAsync(e.ownerId);
  let s = null;
  if (own) { const m = await own.getMainComponentAsync(); const so = m && (m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : m); s = { ownerNow: so && so.name, v: m && m.name, slots: own.findAllWithCriteria({ types: ['SLOT'] }).filter(x => { let p = x.parent; while (p && p !== own) { if (p.type === 'INSTANCE' && p !== own) return false; p = p.parent; } return true; }).map(x => x.name + ':' + x.children.length) }; }
  slots.push([e.ownerKind, e.outerSlot ? 'nested' : 'top', own ? 'owner ok' : 'owner GONE', s]);
}
// items (originals only)
const byKind = {};
for (const r of rec.items) {
  if (r.box) continue;
  const k = byKind[r.kind] || (byKind[r.kind] = { n: 0, gone: 0, same: 0, diff: 0, newMain: {}, ex: [] }); k.n++;
  const n = await figma.getNodeByIdAsync(r.id);
  if (!n) { k.gone++; continue; }
  const m = await n.getMainComponentAsync(); const so = m && (m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : m);
  const key = (so ? so.name + '@' + so.key.slice(0, 6) + (so.remote ? '' : '(local)') : '?');
  k.newMain[key] = (k.newMain[key] || 0) + 1;
  if (!r.full) continue;
  const a = recTx(r).filter(t => t !== '').join('|'), b = vis(n).filter(t => t !== '').join('|');
  if (a === b) k.same++; else { k.diff++; if (k.ex.length < 4) k.ex.push([r.id, a.slice(0, 80), b.slice(0, 80)]); }
}
const annNow = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0 && !inRoot(n));
let annIdOk = 0; for (const a of rec.ann) { const n = await figma.getNodeByIdAsync(a.id); if (n && n.annotations && n.annotations.length) annIdOk++; }
return { page: page.name, slots, byKind, annSnap: rec.ann.length, annNow: annNow.length, annIdOk };
