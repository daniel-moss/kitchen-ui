// AFTER the update: swap frozen old InputGroups (key 4d2f4be2, textSelect) to the new InputGroup segments=2
// and write the values back. Replace PAGE_ID, ROOT_ID (snapshot root) and __DRY__ (true/false).
const DRY = __DRY__;
const page = await figma.getNodeByIdAsync('PAGE_ID');
await figma.setCurrentPageAsync(page);
const root = await figma.getNodeByIdAsync('ROOT_ID');
const rec = JSON.parse(root.findOne(n => n.name === 'data').children.filter(c => c.name.startsWith('chunk ')).sort((a, b) => +a.name.slice(6) - +b.name.slice(6)).map(c => c.characters).join(''));
const vis = n => n.findAllWithCriteria({ types: ['TEXT'] }).filter(t => { let p = t; while (p && p !== n) { if (!p.visible) return false; p = p.parent; } return true; }).map(t => t.characters);
const key = (n, name) => Object.keys(n.componentProperties).find(k => k.replace(/#.*$/, '') === name);
const set = (n, o) => { const x = {}; for (const [k, v] of Object.entries(o)) { const kk = key(n, k); if (!kk) throw new Error('no prop ' + k + ' on ' + n.name); x[kk] = v; } n.setProperties(x); };
const pubSet = await figma.importComponentSetByKeyAsync('89badf8f35f0d6828c91c4f471187c25f4b62b60');
const OLD = '4d2f4be2';
const out = [], skipped = [];
for (const r of rec.items.filter(r => r.kind === 'InputGroup' && !r.box)) {
  // owner = the nearest recorded ancestor instance that still exists
  const segs = r.id.replace(/^I/, '').split(';');
  let owner = null;
  for (let i = segs.length - 1; i >= 1 && !owner; i--) { const id = (i === 1 ? '' : 'I') + segs.slice(0, i).join(';'); const n = await figma.getNodeByIdAsync(id); if (n && n.name === '#️⃣ Field') owner = n; }
  if (!owner) { skipped.push([r.id, 'no field']); continue; }
  const fieldId = owner.id;
  const getG = async () => (await figma.getNodeByIdAsync(fieldId)).children.find(c => c.type === 'INSTANCE');
  let g = await getG();
  const m = await g.getMainComponentAsync();
  if (!m.parent.key.startsWith(OLD)) { skipped.push([r.id, 'not old: ' + m.parent.name]); continue; }
  const pv = Object.fromEntries(r.v.split(', ').map(s => s.split('=')));
  if (pv.variant !== 'textSelect') { skipped.push([r.id, 'variant ' + pv.variant]); continue; }
  const inputNode = owner.parent;
  const before = vis(inputNode).join('|');
  const recTx = r.full.filter(x => x.tx !== undefined).map(x => x.tx);
  const filled = pv.isFilled === 'true', valid = pv.isValid !== 'false';
  const sh = g.layoutSizingHorizontal, sv = g.layoutSizingVertical;
  g.swapComponent(pubSet.children.find(c => c.name === 'segments=2, isValid=' + valid + ', state=default'));
  g = await getG(); g.layoutSizingHorizontal = sh; g.layoutSizingVertical = sv;
  set(g.findOne(x => x.name === 'First'), { isFilled: String(filled) });
  g = await getG(); set(g.findOne(x => x.name === 'Last'), { isFilled: String(filled) });
  g = await getG();
  if (filled) {
    const vals = recTx.slice(0, 2);
    const vn = side => g.findOne(x => x.name === side).findAll(x => x.type === 'INSTANCE' && key(x, '↳ value'))[0];
    set(vn('First'), { '↳ value': vals[0] }); set(vn('Last'), { '↳ value': vals[1] });
  } else {
    for (const p of g.findAll(x => x.type === 'INSTANCE' && key(x, 'placeholder'))) set(p, { placeholder: false });
  }
  const after = vis(await figma.getNodeByIdAsync(inputNode.id)).join('|');
  out.push([inputNode.id, before === after, before === after ? '' : before + ' => ' + after]);
}
const res = { n: out.length, ok: out.filter(o => o[1]).length, bad: out.filter(o => !o[1]), skipped };
if (DRY) throw new Error('DRY ' + JSON.stringify(res));
return { mutatedNodeIds: out.map(o => o[0]), ...res };
