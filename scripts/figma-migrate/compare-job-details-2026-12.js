// Read-only compare vs published. Job Details file 2026-12-04. Replace PAGE_ID.
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const insts = page.findAllWithCriteria({ types: ['INSTANCE'] });
const sets = {};
for (const i of insts) { const mc = await i.getMainComponentAsync(); if (!mc || !mc.remote) continue; const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; const e = sets[o.key] || (sets[o.key] = { o, n: 0, variants: {} }); e.n++; e.variants[mc.name] = (e.variants[mc.name] || 0) + 1; }
async function fp(v) { const parts = []; async function walk(n, t) { if (!('children' in n)) return; for (const c of n.children) { const tt = t.concat([c.name]); if (c.type === 'INSTANCE') { const m = await c.getMainComponentAsync(); const s = m && (m.parent && m.parent.type === 'COMPONENT_SET' ? m.parent : m); parts.push(tt.join('/') + ':I:' + (s ? s.key.slice(0, 8) : '?') + ':' + (m ? m.name : '')); } else if (c.type === 'SLOT') parts.push(tt.join('/') + ':SLOT'); else { parts.push(tt.join('/') + ':' + c.type); await walk(c, tt); } } } await walk(v, []); return parts; }
const out = []; let same = 0;
for (const [key, e] of Object.entries(sets)) {
  let p = null; try { p = await figma.importComponentSetByKeyAsync(key); } catch (er) { try { p = await figma.importComponentByKeyAsync(key); } catch (e2) {} }
  if (!p) { out.push({ name: e.o.name, uses: e.n, status: 'NOT PUBLISHED' }); continue; }
  const lv = e.o.type === 'COMPONENT_SET' ? e.o.children : [e.o]; const pv = p.type === 'COMPONENT_SET' ? p.children : [p];
  const lD = Object.keys(e.o.componentPropertyDefinitions).sort().join('|'), pD = Object.keys(p.componentPropertyDefinitions).sort().join('|');
  const diffs = [];
  if (lD !== pD) diffs.push('props: -[' + lD.split('|').filter(x => !pD.split('|').includes(x)) + '] +[' + pD.split('|').filter(x => !lD.split('|').includes(x)) + ']');
  const gone = Object.keys(e.variants).filter(n => !pv.some(x => x.name === n)); if (gone.length) diffs.push('used variants gone: ' + gone.map(g => g + ' ×' + e.variants[g]).join(' ; '));
  if (lv.length !== pv.length) diffs.push('variants ' + lv.length + '→' + pv.length);
  for (const vn of Object.keys(e.variants)) { const a = lv.find(x => x.name === vn), b = pv.find(x => x.name === vn); if (!a || !b) continue; const A = await fp(a), B = await fp(b); const r = A.filter(x => !B.includes(x)), ad = B.filter(x => !A.includes(x)); if (r.length || ad.length) diffs.push('struct [' + vn + '] -' + r.slice(0, 4).join(' , ') + ' +' + ad.slice(0, 4).join(' , ')); }
  if (diffs.length) out.push({ name: e.o.name, key: key.slice(0, 10), uses: e.n, diffs: diffs.map(d => d.slice(0, 400)).slice(0, 4) }); else same++;
}
return { page: page.name, insts: insts.length, sets: Object.keys(sets).length, same, changed: out };
