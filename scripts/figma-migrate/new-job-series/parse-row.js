// Shared: turn an old-structure ListItem `full` record (snapshot format) into a semantic row.
const kidsOf = (full, i) => { const d = i.split('.').length + 1; return full.filter(x => x.i.startsWith(i + '.') && x.i.split('.').length === d); };
const subOf = (full, i) => full.filter(x => x.i.startsWith(i + '.'));
const glyph = (full, e) => { const t = subOf(full, e.i).find(x => x.n === 'icon' && x.tx !== undefined); return t ? { name: t.tx, key: t.txv || null, style: e.p && e.p.style } : { name: e.p && e.p.iconName, style: e.p && e.p.style }; };
function parseRow(full) {
  if (!full || !full.some(x => x.n === '#️⃣ Item')) return null;
  const by = n => full.find(x => x.n === n && !x.hid);
  const item = by('#️⃣ Item'), body = by('#️⃣ Body'), content = by('#️⃣ Content');
  const R = { state: (item && item.p && item.p.state) || 'default', slotRight: !!(body && body.p && body.p['⚙️ slotRight'] === 'true') };
  if (content && content.p && content.p.avatar === 'true') {
    const av = by('#️⃣ Avatar');
    const wrap = av && kidsOf(full, av.i).find(x => x.t === 'I' && !x.hid);
    const base = wrap && (wrap.n === 'Avatar' ? wrap : subOf(full, wrap.i).find(x => x.n === 'Avatar' && x.t === 'I'));
    const img = base && [base, ...subOf(full, base.i)].find(x => x.fills && x.fills.some(f => f.type === 'IMAGE'));
    const ic = base && subOf(full, base.i).find(x => x.n === 'Icon' && x.t === 'I' && !x.hid);
    R.avatar = { variant: av && av.p.variant, wrap: wrap && wrap.n, wrapP: wrap && wrap.p, baseP: base && base.p, img: img ? img.fills.filter(f => f.type === 'IMAGE').map(f => f.imageHash)[0] : null, icon: ic ? glyph(full, ic) : null };
  }
  const tl = by('#️⃣ Content Text Left'); R.textVariant = tl && tl.p.variant;
  const ct = by('#️⃣ Content Text'); R.textRight = !!(ct && ct.p && ct.p.textRight === 'true');
  const ti = by('#️⃣ Title'); R.title = ti && ti.p && ti.p['↳ title'];
  const ca = by('#️⃣ Caption');
  if (ca && R.textVariant !== 'title') { R.caption = ca.p['↳ caption']; if (ca.p['⚙️ slotLeft'] === 'true') { const ic = subOf(full, ca.i).find(x => x.n === 'Icon' && x.t === 'I'); R.capIcon = ic ? glyph(full, ic) : null; } }
  R.right = [];
  const bsr = by('#️⃣ Body Slot Right');
  if (R.slotRight && bsr) for (const s of full.filter(x => x.n === '#️⃣ Slot Right Instance' && x.i.startsWith(bsr.i + '.') && !x.hid)) {
    const k = kidsOf(full, s.i).find(x => !x.hid); const o = { instance: s.p.instance, child: k && k.n };
    if (k && k.t === 'I') { o.childP = Object.fromEntries(Object.entries(k.p || {}).filter(([a]) => !/iconName|↳/.test(a) || a.startsWith('↳'))); }
    if (k && k.n === 'Icon') o.icon = glyph(full, k);
    else if (k) { const ic = subOf(full, k.i).find(x => (x.n === 'Icon' || x.n === 'Left Icon') && x.t === 'I' && !x.hid); if (ic) o.icon = glyph(full, ic); const tx = subOf(full, k.i).filter(x => x.t === 'T' && x.n !== 'icon' && x.tx !== undefined); if (tx.length) o.label = tx[0].tx; }
    R.right.push(o);
  }
  return R;
}
