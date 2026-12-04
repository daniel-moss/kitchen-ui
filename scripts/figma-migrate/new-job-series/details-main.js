// ---- Details page: 9 Card bodies + 3 warning banners ----
const page = await figma.getNodeByIdAsync('18594:94273');
await figma.setCurrentPageAsync(page);
await sets();
const RH = {"state":"default","slotRight":true,"avatar":{"variant":"client","wrap":"AvatarClient","wrapP":{"size":"xl","status":"none","type":"business","logo":"true"},"baseP":{"size":"xl","shape":"square","content":"image","addOn":"none"},"img":"b8fe7f95a11d1f365b3824b95b52514203d69841","icon":null},"textVariant":"titleCaption","textRight":false,"title":"McDonald's","caption":"Headquarters","right":[{"instance":"iconOpen","child":"Icon","icon":{"name":"angle-right","key":null,"style":"regular"}}]};
const RA = JSON.parse(JSON.stringify(RH)); RA.caption = '123 Main Street, Suite 45, San Francisco, CA 98765';
const LIV = 'isClickable=false, isDraggable=false, isAccordion=false';
const CAP1 = [{ labelMarkdown: "**Caption**\nIf the location has a name, only the name is shown within the caption", categoryId: "21392:0" }, { labelMarkdown: "**Caption**\nWraps", categoryId: "20041:2" }];
const CAP2 = [{ labelMarkdown: "**Caption**\nIf the location does not have a name, the full location address is shown within the caption", categoryId: "21392:0" }];
const P = 'I22389:';
const CARDS = [
  { id: 'I22382:31345;25145:12953;25284:9623;22382:31347;25284:14055;24524:7862', row: RH },
  { id: 'I22382:36795;25131:36419;25284:9614;22382:36797;25284:14055;24524:7867', row: RH },
  { id: '24121:8004', row: RH, banner: true, reviewAnn: 'Location' },
  { id: '24121:7948', row: RH },
  { id: '24140:22973', row: RH, capAnn: CAP1 },
  { id: '24140:23005', row: RA, capAnn: CAP2 },
  { id: 'I22389:30851;25443:12896;25443:12892;24121:8123', tpl: true },
  { id: 'I22389:39970;25443:12896;25443:12892;24121:8306', tpl: true, banner: true, reviewAnn: 'Client' },
  { id: 'I24069:36510;25443:12966;25443:12892;24121:8465', tpl: true, banner: true },
];
// Review annotation copy from the snapshot (link target kept as in the old note)
const REVIEW = { Location: [{"labelMarkdown": "**\"Review\" LinkButton**\nOpens [the \"Location\" SidePanel](https://www.figma.com/design/zT3RZgrgCoDtVfDNQqjqVl/%22Location%22-Side-Panel---Next-Update?node-id=13019-11186)", "categoryId": "20041:0"}], Client: [{"labelMarkdown": "**\"Review\" LinkButton**\nOpens [the \"Client\" SidePanel](https://www.figma.com/design/9g2KQTjs1ihb4Fh8wyZ3SD/%22Client%22-Side-Panel---Next-Update?node-id=18594-94279)", "categoryId": "20041:0"}] };
const TPLROW = await tplDefault('client');
const res = [];
for (const C of CARDS) {
  let card = await figma.getNodeByIdAsync(C.id); if (!card) { problems.push('card gone ' + C.id); continue; }
  const annBefore = (card.annotations || []).length;
  if (C.banner) {
    set(card, { alertRing: 'true', banner: 'true', status: 'warning' }, 'Card');
    card = await figma.getNodeByIdAsync(C.id);
    const ab = card.findOne(x => x.type === 'INSTANCE' && x.name === 'AlertBanner');
    set(ab, { '↳ copy': 'Some details require your attention!', CTA: 'true' }, 'AlertBanner');
    card = await figma.getNodeByIdAsync(C.id);
    const ab2 = card.findOne(x => x.type === 'INSTANCE' && x.name === 'AlertBanner');
    const lb = ab2.findOne(x => x.type === 'INSTANCE' && /L.nkButton|Button/.test(x.name) && x.name !== 'IconButton');
    if (!lb) problems.push('no CTA button ' + C.id); else {
      const lk = Object.keys(lb.componentProperties).find(k => lb.componentProperties[k].type === 'TEXT');
      if (lk) lb.setProperties({ [lk]: 'Review' }); else problems.push('CTA has no text prop');
      if (C.reviewAnn) applyAnn(lb, REVIEW[C.reviewAnn]);
    }
  }
  card = await figma.getNodeByIdAsync(C.id);
  const slot = card.findAllWithCriteria({ types: ['SLOT'] }).find(s => s.name === 'body');
  for (const k of [...slot.children]) k.remove();
  [slot.paddingTop, slot.paddingRight, slot.paddingBottom, slot.paddingLeft] = [4, 4, 4, 4]; slot.itemSpacing = 0;
  const inst = await buildRow(slot, C.tpl ? { kind: 'ListItem Template', v: 'variant=client', innerV: LIV, row: TPLROW } : { kind: 'ListItem', v: LIV, row: C.row }, ['FILL', 'HUG']);
  if (C.capAnn) { const f = await figma.getNodeByIdAsync(inst.id); const cap = find(find(f, 'Text Left'), 'Caption'); applyAnn(cap, C.capAnn); }
  card = await figma.getNodeByIdAsync(C.id);
  res.push([C.id.slice(-11), card.componentProperties && Object.entries(card.componentProperties).filter(([k]) => /alertRing|banner|status/.test(k)).map(([k, v]) => v.value).join(','), vis(card).join('|'), annBefore + '->' + (card.annotations || []).length]);
}
if (DRY) throw new Error('DRY ' + JSON.stringify({ res, problems, log }));
return { res, problems, log };
