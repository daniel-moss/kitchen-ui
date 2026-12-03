// Read-only, after the update: per page — TopBarView button annotations vs snapshot,
// stale (not updated) mains per library key, AvatarVendor by value. PAGE_IDS list.
const out = [];
for (const PID of PAGE_IDS) {
  const page = await figma.getNodeByIdAsync(PID);
  await figma.setCurrentPageAsync(page); page.findAll(() => true);
  const root = page.children.find(c => c.name.startsWith('⚠️ Migration snapshot'));
  const inSnap = n => { let x = n; while (x) { if (x.id === root.id) return true; x = x.parent; } return false; };
  const snap = JSON.parse(root.children.filter(c => c.type === 'TEXT').sort((a, b) => a.name.localeCompare(b.name, undefined, { numeric: true })).map(t => t.characters).join(''));
  const lab = a => a ? a.map(x => (x.labelMarkdown || '').split('\n')[0]).join('+') : '-';
  const res = { page: page.name.trim(), annShift: [], annOk: 0 };
  for (const r of snap.tbv) {
    const i = await figma.getNodeByIdAsync(r.id); const ctrls = i.findOne(x => x.name === 'View Controls');
    const was = (r.controls || []).filter(c => c.name === 'Button' && c.props['↳ text#2279:0'] !== 'Search').map(c => c.props['↳ text#2279:0'] + '=' + lab(c.ann));
    const now = ctrls.children.filter(c => c.type === 'INSTANCE' && c.name === 'Button').map(c => c.componentProperties['↳ text#2279:0'].value + '=' + lab(c.annotations.length ? c.annotations : null));
    const barWas = lab(r.ann), barNow = lab(i.annotations.length ? i.annotations : null);
    if (JSON.stringify(was) === JSON.stringify(now) && barWas === barNow) res.annOk++; else res.annShift.push({ id: r.id, frame: r.frame || r.section, was, now, barWas, barNow });
  }
  const keys = {};
  for (const i of page.findAllWithCriteria({ types: ['INSTANCE'] })) { if (inSnap(i)) continue; const mc = await i.getMainComponentAsync(); if (!mc || !mc.remote) continue; const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; const e = keys[o.key] || (keys[o.key] = { name: o.name, sets: {} }); e.sets[o.id] = (e.sets[o.id] || 0) + 1; }
  res.twoMains = Object.values(keys).filter(e => Object.keys(e.sets).length > 1).map(e => e.name + ' ' + JSON.stringify(e.sets));
  if (snap.vendors && snap.vendors.length) { const now = {}; for (const i of page.findAllWithCriteria({ types: ['INSTANCE'] })) { if (inSnap(i)) continue; const mc = await i.getMainComponentAsync(); if (!mc) continue; const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; if (o.name === 'AvatarVendor') now[mc.name] = (now[mc.name] || 0) + 1; } res.vendors = { before: snap.vendors.map(v => v.variant), now }; }
  out.push(res);
}
return out;
