// Read-only per-page inventory (View · Next file). Replace PAGE_ID.
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page); page.findAll(() => true);
const insts = page.findAllWithCriteria({ types: ['INSTANCE'] });
const sets = {};
for (const i of insts) { const mc = await i.getMainComponentAsync(); if (!mc || !mc.remote) continue; const o = mc.parent && mc.parent.type === 'COMPONENT_SET' ? mc.parent : mc; const e = sets[o.key] || (sets[o.key] = { n: o.name, m: {}, u: 0, v: {} }); e.u++; e.m[o.id] = o.type === 'COMPONENT_SET' ? o.children.length : 1; e.v[mc.name] = (e.v[mc.name] || 0) + 1; }
const ann = page.findAll(n => 'annotations' in n && n.annotations && n.annotations.length > 0).length;
return { page: page.name, insts: insts.length, ann, sets };
