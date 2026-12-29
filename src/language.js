// This view shares all world links and their occurrence bits with the picture.
// Any relation can be read as an assertion, or used as a stroke of a sign.
// Joint denial N is sufficient to build every finite Boolean expression (5.5, 6.001).
const atomCount=edges.length;
const hasAtom=i=>Number.isInteger(i)&&i>=0&&i<atomCount;

const localMasks=closure.layers.slice(1).flat();
// Keep the two whole pictures and their conjunction in the very same
// vocabulary as p and q. An added NOR term can cite any of the three.
const firstPicture=atomCount+localMasks.length;
const firstExtra=firstPicture+3;
const pictureId=level=>firstPicture+level-1;
const pictureTitles=['','A','B','A ∧ B'];
const freshLanguage=(p,q,mask=8)=>({basis:[p,q],extra:[],focus:idFor(mask,[p,q]),witness:[]});
// Records are persistent values. This keeps Back, the saved book and diagram in sync.
function validateLanguage(raw){
  const fallback=freshLanguage(24,9);
  if(!Array.isArray(raw?.basis)||raw.basis.length!==2||!raw.basis.every(hasAtom)||raw.basis[0]===raw.basis[1])return fallback;
  const good=(a,limit)=>Array.isArray(a)&&[1,2].includes(a.length)&&a.every(i=>Number.isInteger(i)&&i>=0&&i<limit);
  if(!Array.isArray(raw.extra)||!raw.extra.every((a,i)=>good(a,firstExtra+i)))return fallback;
  const limit=firstExtra+raw.extra.length;
  if(!good([raw.focus],limit))return fallback;
  return {basis:raw.basis,extra:raw.extra,focus:raw.focus,witness:good(raw.witness,firstExtra)?raw.witness:[]};
}
// pending is an uncommitted gesture. It never changes the world or a formula.
let pending='';
const shortFact=i=>endNames(edges[i]);
const conditionFor=(id,basis)=>id===basis[0]?12:id===basis[1]?10:localMasks[id-atomCount];
const idFor=(m,basis)=>m===pMask?basis[0]:m===qMask?basis[1]:atomCount+localMasks.indexOf(m);
// The directed acyclic graph contains the whole basis, the selected complete
// two-variable fragment and any further terms the reader has actually expanded.
// Only material strokes are drawn. The calculation supplies the reading.
function construction(){
  const {basis,extra,focus,witness}=state.lang;
  const nodes=edges.map((_,id)=>({id,args:[],label:id===basis[0]?'p':id===basis[1]?'q':atomTerse(id),value:state.bits[id]}));
  const scope=currentScope();
  const append=(args,label)=>{
    const all=args.map(i=>nodes[i]);
    // A missing projection leaves no operand. Never coerce it to false.
    const value=all.some(a=>a.value===null)?null:!all.some(a=>a.value);
    nodes.push({id:nodes.length,args,label,value});
  };
  // The operands are the starting vertices of the world's incoming arrows.
  // The mask names the condition, never the operands or its current truth.
  for(const m of localMasks){
    const args=incoming.get(m).map(i=>idFor(maskAt.get(edges[i].a),basis));
    append(args,maskNames[m]);
  }
  // A and B are evaluated by the full correspondence. Only their
  // conjunction has immediate operands in this finite vocabulary.
  for(const level of [1,2,3]){
    const args=level===3?[pictureId(1),pictureId(2)]:[];
    const entry=level===3?scope.join:scope.pictures[level];
    nodes.push({id:pictureId(level),args,label:pictureTitles[level],value:entry.truth,level});
  }
  for(const [i,args] of extra.entries())append(args,'s'+subscript(i+1));
  const selected=nodes[focus];
  return {nodes,basis,scope,selected,args:witness.length?witness:selected.args};
}
function subscript(i){return String(i).split('').map(s=>'₀₁₂₃₄₅₆₇₈₉'[+s]).join('')}
const boolWord=value=>value===null?tr('no-proposition'):value?tr('true'):tr('false');

// One input negates a sentence. Two inputs give joint denial. Reusing a
// truth condition does not create an artificial second copy of that condition.
function joinSentences(a,b=a){
  const {basis,extra}=state.lang,args=a===b?[a]:[a,b];
  const nodes=construction().nodes;
  if(args.some(i=>nodes[i]?.value==null||(!state.used&&vertexOf.has(conditionFor(i,basis))))){pending='';render();return}
  const masks=args.map(i=>conditionFor(i,basis));
  let focus,added=extra,witness=[];
  if(masks.every(Number.isInteger)){
    focus=idFor((~(masks[0]|(masks[1]??0)))&15,basis);
    const canonical=nodes[focus].args;
    if(!samePath(canonical,args)&&!samePath(canonical,[...args].reverse()))witness=args;
  }else{
    const exists=extra.findIndex(inputs=>samePath(inputs,args)||samePath(inputs,[...args].reverse()));
    if(exists<0)added=[...extra,args];
    focus=firstExtra+(exists<0?extra.length:exists);
  }
  recordLanguage({...state.lang,focus,extra:added,witness});
}
function recordLanguage(next,chosen=next.focus){
  remember();pending='';state.lang=next;
  state.pin=hasAtom(chosen)?factAddress(state.path,chosen):'';
  if(overview()){
    const mask=conditionFor(next.focus,next.basis);
    if(vertexOf.has(mask))state.traceMask=mask;
  }
  render();save();
}
// Any relation can be a new argument, whether or not it obtains, and any
// result can be used again. Rebinding p or q parametrizes the same construction.
function selectSentence(id){
  if(!Number.isInteger(id)||id<0||id>=firstExtra+state.lang.extra.length)return;
  const l=state.lang;
  if(pending==='join')return joinSentences(l.focus,id);
  if(pending==='p'||pending==='q'){
    if(!hasAtom(id))return;
    const slot=pending==='p'?0:1,basis=l.basis.slice();
    if(id===basis[1-slot])basis.reverse();else basis[slot]=id;
    const focus=l.basis.includes(l.focus)?basis[l.basis.indexOf(l.focus)]:l.focus;
    return recordLanguage({...l,basis,focus,witness:[]},id);
  }
  recordLanguage({...l,focus:id,witness:[]});
}
// A click in the unlabelled world opens the same vertex in the construction.
function openDepictions(){
  const mask=conditionFor(state.lang.focus,state.lang.basis);
  if(!vertexOf.has(mask))return show('2.1514');
  return traceObject(vertexOf.get(mask));
}
// Each lower figure is one operand, including all its descendants.
// A pending join consumes the same term ID.
function selectPicture(level){
  if(![1,2,3].includes(level))return;
  const id=pictureId(level);
  if(overview()||pending==='join')return selectSentence(id);
  remember();state.lang={...state.lang,focus:id,witness:[]};
  show('4.001',null,false);
}
function enterMark(mask){
  if(!vertexOf.has(mask))return;
  if(languageView())return selectSentence(idFor(mask,state.lang.basis));
  remember();
  state.lang={...state.lang,focus:idFor(mask,state.lang.basis),witness:[]};
  show('3.14',null,false);
}
// Moving from a sign to the graph uses its actual referents as the basis.
function languageFromPicture(){
  const links=marked(),p=links[0];
  const q=links[1]??edges.findIndex((e,i)=>i!==p&&e.a===edges[p].b);
  const mask=state.line==='not'?3:state.line==='and'?8:state.line==='or'?14:12;
  return freshLanguage(p,q,mask);
}
// Show a basic assertion back in the picture of the world and retain its sign
// if it was one of the two assertions carried by the current path.
function followAssertion(i){
  if(!hasAtom(i))return;
  const j=marked().indexOf(i),carrier=state.sign[j];
  remember();state.e=i;state.q=-1;state.n=pEdge().a;state.used=true;state.chain=[];selectLine('p');
  if(j>=0&&state.bits[carrier])bindSign([carrier]);else bindSign(choices([i])[0]);
  show('4.21',null,false);
}
// Accumulate the incoming strokes once, even for terms with common premises.
function traceInputs(mask,trace,path){
  if(trace.has(mask)||!incoming.has(mask))return;
  trace.add(mask);
  for(const id of incoming.get(mask)){
    path.add(id);
    traceInputs(edges[id].wire.from,trace,path);
  }
}
// A notation is the subgraph obtained by following real incoming arrows.
// Evaluate intactness separately from truth. Losing a premise stroke damages
// every construction using it, even if the truth condition itself is unchanged.
function inspectNetwork(focusMask){
  const g=construction(),mask=focusMask??conditionFor(g.selected.id,g.basis);
  // A passage may study a different term. Keep the reader's last construction
  // in state.lang, including any alternative derivation they made by hand.
  if(vertexOf.has(focusMask)){
    g.selected=g.nodes[idFor(focusMask,g.basis)];g.args=g.selected.args;
  }
  const intact=new Map(),trace=new Set(),path=new Set();
  for(const [m,links] of incoming){
    intact.set(m,links.every(i=>state.bits[i]&&intact.get(edges[i].wire.from)));
  }
  traceInputs(mask,trace,path);
  const gaps=[...path].filter(i=>!state.bits[i]);
  const active=new Set(g.basis.flatMap(i=>[edges[i].a,edges[i].b]));
  const status=gaps.length?tr('incomplete-sign'):!state.used&&vertexOf.has(mask)?tr('no-projection'):boolWord(g.selected.value);
  return {...g,mask,trace,path,gaps,intact,active,status};
}
// A quotation takes one actual branch ending at the selected junction.
// The original two-link picture remains readable when it depicts p and q.
function branchOf(mask){
  const last=incoming.get(mask)?.[0];
  if(last===undefined)return [];
  const prior=incoming.get(edges[last].wire.from);
  return prior.length===1?[prior[0],last]:[last];
}
function quoteMark(){
  const {basis,mask,gaps}=inspectNetwork(),ref=branchOf(mask);
  if(!ref.length||gaps.length)return;
  const next=choices(ref,basis).find(path=>occurs(path)&&disjoint(path,basis));
  if(!next)return;
  remember();state.e=ref[0];state.q=ref[1]??-1;state.n=pEdge().a;
  state.chain=state.used&&byForm(...basis)&&mask===8&&disjoint(ref,basis)?[{sign:ref.slice(),ref:basis.slice(),op:'and'}]:[];
  state.used=true;selectLine(ref.length===2?'and':'p');bindSign(next);
  show('2.141',null,false);
}
// Each group records its world identity for both readings of the same map.
function identityOf(e,i){
  const type=e.wire?'construction':e.depicts!=null?'picture':junctionLinks.includes(i)?'conjunction':'world';
  return 'data-address="'+factAddress(state.path,i)+'" data-edge="'+i+'" data-from="'+e.a+'" data-to="'+e.b+'" data-kind="'+type+'" data-present="'+state.bits[i]+'"';
}
// Describe a link by its endpoints. The thicker route is the selected term's
// ancestry. Inputs point to their result, even when its truth value is false.
function wireGlyph(view,i,geometry,r){
  const e=edges[i],on=state.bits[i],ref=state.used&&view.basis.includes(i);
  const traced=view.path.has(i),wire=e.wire,marked=traced||ref;
  const light=view.light,part=light?.route.has(i),adjacent=light?.near.has(i);
  const tone=ref?red:!state.used?muted:part&&asks('iterate')?tones[light.rank.get(wire.to)]:
    wire?teal:light&&!on&&asks('gaps')?tones[2]:muted;
  const foreground=light&&(adjacent||(on?asks('facts'):asks('gaps'))||asks('all'));
  const focused=light?(foreground?.78:wire?.35:.19):null;
  const alpha=marked?1:focused??(wire?.76:on?.48:.36);
  const weight=Math.max(1,r*(part&&asks('sign')?.69:marked?.47:adjacent?.32:wire?.254:.176));
  const heading=clamp(r*(marked?1.69:wire?1.41:1.17),3.8,15);
  const op=wire?maskNames[wire.from]+' → '+maskNames[wire.to]+'　':'';
  const hint=(state.labels&&state.used?op:'')+shortFact(i)+'　'+(on?tr('cut'):tr('rejoin'));
  const [x,y]=geometry.center;
  const glyph='<g class="stroke" '+identityOf(e,i)+' data-in-language="'+!!(state.used&&wire&&view.intact.get(wire.to))+'" data-atom="'+i+'" data-x="'+x+'" data-y="'+y+'" opacity="'+alpha+'">'+
    arrowGlyph(geometry,tone,weight,!on,heading,true)+'</g>';
  return {order:marked?3:wire?2:on?1:0,html:wrap('worldbit'+i,hint,glyph)};
}
// Formulae can be removed completely. All vertices, shafts, and hit targets
// remain in place. Nonterminals carry their labels beside incoming routes.
function termLabel(x,y,m,selected,r){
  if(!state.labels||!state.used)return '';
  // At phone widths leave room for the arrows. Selecting a point reveals
  // its complete formula in place and in the reading margin.
  if(outline<242&&!selected&&m!==pMask&&m!==qMask)return '';
  const slim=outline<330;
  const size=slim?11:clamp(outline*.038,12,14);
  const name=maskNames[m].replaceAll(' ','');
  const w=Array.from(name).reduce((n,c)=>n+(c===' '?.25:'il()'.includes(c)?.36:.66),0)*size+4;
  // Keep lettering out of the arrival cone of each node's input arrows.
  const side=({12:-1,10:1,3:-1,5:1,0:-1,14:1})[m];
  const gap=r+(selected?7:4);
  const dy=side?0:gap+size*.53+(m===7&&outline<310?6:0);
  if(side)x+=side*(gap+w*.5);
  else if(m===4||m===2||m===8||m===1)x+=size*({4:-.7,2:.76,8:-.46,1:-.72})[m];
  const t=selected?teal:ink;
  return '<g class="formula"><rect x="'+(x-w/2)+'" y="'+(y+dy-size*.58)+'" width="'+w+'" height="'+size*1.16+'" rx="3" fill="'+bg+'" opacity=".94"/>'+
    '<text x="'+x+'" y="'+(y+dy)+'" style="fill:'+t+';font:italic '+(selected?600:400)+' '+size+'px var(--num)">'+esc(name)+'</text></g>';
}
// The two sources are diamonds. A ring locates the selected junction,
// a slash marks a physically incomplete construction. No node is cloned.
function networkVertex(view,i,x,y,r){
  const m=maskAt.get(i),object=letters[i],ref=state.used&&view.active.has(i);
  const attrs='data-vertex="'+i+'"';
  if(m===undefined){
    const tone=ref?red:muted;
    const dot=circle(x,y,Math.max(5,r+2),'transparent')+circle(x,y,r+1,bg)+circle(x,y,r*(ref?1:.78),tone,'class="tint"');
    const name=ref&&state.labels?numText(x,y+r+10,object,outline<205?12:16,tone):'';
    return wrap('node'+i,tr('object')+' '+object,'<g '+attrs+'>'+dot+name+'</g>');
  }
  const id=idFor(m,view.basis),chosen=view.mask===m,seen=view.trace.has(m);
  const source=m===12||m===10,complete=view.intact.get(m);
  const tone=!state.used?muted:seen?teal:view.light?muted:'color-mix(in srgb,'+teal+' 82%,'+ink+')';
  const value=view.nodes[id].value;
  const fill=state.used&&complete&&value?tone:bg;
  const s=source?r*1.23:r;
  const stroke='stroke="'+tone+'" stroke-width="'+clamp(r*.28,1.45,2.6)+'"';
  const mark=source?'<path d="M'+x+','+(y-s)+'l'+s+','+s+' -'+s+','+s+' -'+s+',-'+s+'Z" fill="'+fill+'" '+stroke+'/>':circle(x,y,s,fill,stroke);
  const ring=chosen?circle(x,y,s+4,'none','stroke="'+teal+'" stroke-width="1.7"'):'';
  const slash=complete?'':line([x-s,y+s],[x+s,y-s],red,2.2);
  // The notation can be set aside without erasing any of its material links.
  const annotation=view.light&&state.labels&&state.used?operationLabel(view,m,x,y,r):null;
  const label=annotation??(view.light&&(asks('bare')&&!asks('marks')||
    (!chosen&&!source&&!seen&&!asks('marks')&&!asks('all')))?'':termLabel(x,y,m,chosen,s));
  const hint=object+'　'+(state.used&&state.labels?maskNames[m]+'　':'')+(complete?state.used?boolWord(view.nodes[id].value):tr('no-projection'):tr('incomplete-sign'));
  return wrap('site'+m,hint,'<g class="expression" '+attrs+' data-term="'+id+'" data-args="'+view.nodes[id].args.join(',')+'" data-mask="'+m+'" data-intact="'+complete+'" data-selected="'+chosen+'" data-truth="'+(complete&&state.used?value:'')+'" data-x="'+x+'" data-y="'+y+'">'+
    circle(x,y,clamp(r*1.4,5.6,13),'transparent')+circle(x,y,s+1.5,bg)+ring+mark+slash+label+'</g>');
}
// Dotted leaders pair each diamond with the midpoint of the relation it
// asserts. They have no world edge ID, and do not enter the fact inventory.
function assignments(view,coords,shapes,r){
  if(!state.used)return '';
  return view.basis.map((i,k)=>{
    const a=coords[vertexOf.get(k?qMask:pMask)],b=shapes[i].center;
    if(mDist(a,b)<r*3)return '';
    const from=xy(r*1.5,delta(a,b),...a),to=xy(4,delta(b,a),...b);
    return wrap('project',tr('projection-reference'),line(from,to,tones[2],1.65,'stroke-dasharray="1 5" stroke-linecap="round"')+circle(...to,2,tones[2]));
  }).join('');
}
// 3.14 follows a selected formula in the upper part of the larger network.
function languageCaption(view){
  const total=[...view.intact.values()].filter(Boolean).length;
  $('key').hidden=!$('outer').hidden;$('reading').hidden=false;
  $('reading').innerHTML='<div class="termLegend"><span class="scriptRead">'+(state.used?tr('truth-legend'):tr('no-projection'))+'</span><span>'+tr('readable-signs')+'　'+total+' / '+vertexOf.size+'</span><span>'+tr('links-present')+'　'+state.bits.filter(Boolean).length+' / '+edges.length+'</span></div>';
  $('legend').innerHTML=(state.used?btn(state.labels?tr('hide-formulas'):tr('show-formulas'),'labels'):'')+
    '<span class="tiny'+(pending?' targeting':'')+'">'+(pending?tr('hint-joint-negation'):tr('hint-inputs'))+'</span>'+
    (frameModified()?ghost(tr('reset-level'),'reset'):'');
  $('caption').innerHTML=ghost(tr('relation-reference'),'traceMark')+ghost(tr('world-reference'),'go.1.1')+ghost(tr('picture-reference'),'go.2.141')+ghost(tr('language-reference'),'go.4.001');
}
// The reading margin follows the same incoming and outgoing incidence lists
// used by the arrows. The two-variable graph has one witness per condition.
function languagePlate(g){
  const {basis,nodes,selected:n,mask,gaps}=g;
  const link=i=>btn(esc(nodes[i].label),'term.'+i,'aria-label="'+tr('select')+' '+esc(nodes[i].label)+'"');
  const term=m=>link(idFor(m,basis));
  const present=vertexOf.has(mask);
  const name=present?'<a class="objectName" href="#p-2.02" data-do="object.'+vertexOf.get(mask)+'">'+tr('object')+' <i>'+letters[vertexOf.get(mask)]+'</i></a>':hasAtom(n.id)?tr('topic-elementary-proposition'):tr('other-combinations');
  const heading='<div class="linehead"><span class="kicker"><span class="swatch pic"></span>'+name+'</span><span class="status">'+g.status+'</span></div>';
  const nor=args=>'N('+args.map(i=>esc(nodes[i].label)).join(', ')+')';
  const formula='<div class="expressionName">'+esc(n.label)+(n.level?'':n.args.length?' = '+nor(n.args):'')+'</div>';
  const note=state.lang.witness.length?'<div class="tiny">'+tr('equivalent-formula',nor(g.args))+'</div>':'';
  const fix=gaps.length?actions(gaps.map(i=>btn(tr('rejoin')+' '+shortFact(i),'bit.'+i)).join('')):'';
  const follow=(label,items)=>items.length?'<div class="neighbor"><span>'+label+'</span>'+items.map(term).join('')+'</div>':'';
  const into=n.level?'':present?follow(tr('inputs'),incoming.get(mask).map(i=>edges[i].wire.from)):actions(n.args.map(link).join(''));
  const away=present?follow(tr('leads-to'),outgoing.get(mask).map(i=>edges[i].wire.to)):'';
  const branches=present?incoming.get(mask).map(id=>{
    const j=edges[id].wire.from,prior=incoming.get(j);
    return prior.length===1?[prior[0],id]:[id];
  }):[];
  const shared=branches.length?'<div class="commonInk">'+branches.map(route=>'<i>'+pathName(route)+'</i>').join('　')+'</div>':'';
  const ref='<div class="which"><span class="swatch obj"></span>'+tr('described-links')+'</div>'+basis.map((i,k)=>
    '<div class="variable"><span><i>'+(k?'q':'p')+'</i>　'+shortFact(i)+'</span><span>'+boolWord(state.bits[i])+'</span>'+btn(state.bits[i]?tr('cut'):tr('rejoin'),'bit.'+i)+'</div>').join('');
  const branch=branchOf(mask);
  const quote=branch.length?btn(tr('depict')+' '+pathName(branch),'quoteMark',!gaps.length&&choices(branch,basis).some(p=>occurs(p)&&disjoint(p,basis))?'':'disabled'):'';
  const edit=actions(quote+(overview()?'':btn(state.used?tr('remove-mapping'):tr('restore-mapping'),'use')));
  if(!state.used&&!overview()&&present)return '<div class="langScope">'+heading+shared+edit+'</div>';
  const select=(v,i)=>'<label>'+v+'<select class="form-select" id="warg'+i+'" aria-label="'+tr('topic-elementary-proposition')+' '+v+'">'+
    edges.map((_,j)=>'<option value="'+j+'" '+(j===basis[i]?'selected':'')+'>'+esc(shortFact(j))+'</option>').join('')+'</select></label>';
  const unavailable=n.value===null||present&&(!state.used||gaps.length);
  const draft=actions((hasAtom(n.id)?btn(tr('show-state'),'refer.'+n.id):'')+btn(tr('negate'),'norOne',unavailable?'disabled':'')+btn(pending==='join'?tr('cancel'):tr('negate-with'),'norTwo','aria-pressed="'+(pending==='join')+'" '+(unavailable?'disabled':'')))+
    (pending?'<div class="tiny">'+tr('hint-combine')+'</div>':'')+
    (!present&&!n.level?'<div class="tiny">'+tr('outside-combinations')+'</div>':'');
  const all='<details><summary>'+tr('elementary-at-level',atomCount)+'</summary><div class="row">'+select('p',0)+select('q',1)+'</div><div class="vocabulary">'+
    edges.map((_,i)=>'<a href="#p-4.001" data-do="term.'+i+'" class="word'+(n.id===i?' chosen':'')+'"><i>'+atomTerse(i)+'</i><span>'+boolWord(state.bits[i])+'</span></a>').join('')+'</div></details>';
  const extra=state.lang.extra.length?'<details><summary>'+tr('other-combinations')+'</summary><div class="vocabulary">'+nodes.slice(firstExtra).map(x=>link(x.id)).join('')+'</div></details>':'';
  const nested='<details><summary>'+tr('sixteen-conditions')+'</summary>'+actions(Array.from(vertexOf.keys(),term).join(''))+'</details>';
  // Both picture-terms can be negated, joined to p or q, or used again.
  // A false assertion remains selectable. Unreadable signs cannot be operands.
  const selected=n.level?overview()?'':'<div class="linehead"><span class="expressionName">'+esc(n.label)+'</span><span class="status">'+g.status+'</span></div>':
    heading+formula+shared+note+fix+into+away;
  // Only the upper fragment uses the p,q assignment. The conjunction
  // instead takes the two whole assertions as its immediate arguments.
  const operands=n.level===3?'<div class="neighbor"><span>'+tr('conjunction')+'</span>'+n.args.map(id=>link(id)+' '+boolWord(nodes[id].value)).join(' ')+'</div>':'';
  const subject=present?ref+edit:operands;
  const constructionTools=selected+subject+draft;
  if(overview())return '<details class="scopeTerms" '+(pending||n.id>=firstPicture?'open':'')+'><summary>'+tr('compound-proposition')+'　'+esc(n.label)+'　'+g.status+'</summary>'+constructionTools+'</details>'+nested+all+extra;
  return '<div class="langScope" aria-live="polite">'+selected+subject+'</div><div class="termDetail">'+draft+'</div>'+nested+all+extra;
}

// Capture a new argument from a native select using the same rule as a graph click.
root.addEventListener('change',ev=>{
  if(!languageView()||!['warg0','warg1'].includes(ev.target.id))return;
  pending=ev.target.id==='warg0'?'p':'q';selectSentence(Number(ev.target.value));
});

// Directly join two readings. Only the temporary stroke exists while the
// pointer is down. Dropping outside a term leaves the graph untouched.
let connection=null;
function beginConnection(ev){
  const term=ev.target.closest('[data-term],[data-atom],[data-picture-id]');
  if(!term||ev.button!==0||!ev.isPrimary||!state.used&&term.hasAttribute('data-term'))return;
  const source=Number(term.dataset.pictureId??term.dataset.term??term.dataset.atom);
  connection={id:ev.pointerId,source,x:ev.clientX,y:ev.clientY,
    anchor:[+term.dataset.x,+term.dataset.y],stroke:null};
}
// Pointer capture makes the SVG itself the event target. Resolve the endpoint
// from its real screen position so even a bare shaft can receive a wire.
function termUnder(ev){
  const el=document.elementFromPoint(ev.clientX,ev.clientY)?.closest('[data-term],[data-atom],[data-picture-id]');
  return el&&surface.contains(el)?el:null;
}
function moveConnection(ev){
  const drag=connection;
  if(!drag||drag.id!==ev.pointerId)return;
  if(!languageView()||(!surface.hasPointerCapture(ev.pointerId)&&!ev.buttons)){
    drag.stroke?.remove();connection=null;return;
  }
  if(!drag.stroke){
    if(Math.hypot(ev.clientX-drag.x,ev.clientY-drag.y)<5)return;
    suppress=true;
    surface.setPointerCapture(ev.pointerId);
    $('hint').hidden=true;
    drag.stroke=document.createElementNS('http://www.w3.org/2000/svg','g');
    drag.stroke.setAttribute('pointer-events','none');
    // Gesture endpoints and world links use the same centred coordinates.
    drag.stroke.setAttribute('transform','translate('+origin.join(' ')+')');
    surface.append(drag.stroke);
  }
  const pt=new DOMPoint(ev.clientX,ev.clientY).matrixTransform(drag.stroke.getScreenCTM().inverse());
  const dest=termUnder(ev);
  const lineTo=dest===null?[pt.x,pt.y]:[+dest.dataset.x,+dest.dataset.y];
  drag.stroke.innerHTML=line(drag.anchor,lineTo,teal,2,'stroke-dasharray="3 4"')+
    (dest===null?'':circle(...lineTo,12,'none','stroke="'+teal+'" stroke-width="1.7"'));
}
function endConnection(ev){
  const drag=connection;
  if(!drag||drag.id!==ev.pointerId)return;
  connection=null;
  if(!drag.stroke||!drag.stroke.isConnected)return;
  drag.stroke.remove();
  const dest=ev.type==='pointerup'&&languageView()?termUnder(ev):null;
  if(dest!==null)joinSentences(drag.source,Number(dest.dataset.pictureId??dest.dataset.term??dest.dataset.atom));
}

// The four single-assignment conditions already have places in the world.
// From the least significant bit upwards they mean FF, FT, TF, TT.
const grounds=[1,2,4,8];
const groundCount=mask=>grounds.filter(bit=>mask&bit).length;

// Identify a result and any other terms a passage compares it with. A
// Boolean result is evaluated by construction(), even when the passage
// spells it differently from its canonical expression in the graph.
function operationForReading(){
  const focus=conditionFor(state.lang.focus,state.lang.basis);
  // A, B, and newly composed terms belong to the language too. They have
  // no two-argument mask. Leave them selected whenever language is in view.
  if(!operated())return {mask:undefined,roots:[],formula:''};
  const term=(mask,roots=[],formula=maskNames[mask],note='')=>({mask,roots,formula,note});
  const chosen=focus??8;
  const count=state.op;
  const expression='Ω'+String(count).replace(/\d/g,n=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[n])+'p';
  switch(state.id){
    case '4.211':case '4.28':case '4.3':case '4.31':case '5.01':
      return term(12,[10],'p , q',state.id==='4.28'?'2² = 4':'');
    case '4.42':case '4.45':case '5.101':
      return term(chosen,[],maskNames[chosen],'2² = 4　·　2⁴ = 16');
    case '4.465':return term(12,[15],'p ∧ ⊤ = p');
    case '5.1241':return term(8,[12,10],'p ∧ q','p ∧ q ⊨ p　·　p ∧ q ⊨ q');
    case '5.1311':return term(10,[14,3,2],'q','p ∨ q , ¬p ⊨ q');
    case '5.134':case '5.1362':case '6.37':
      return term(12,[10,2,4],'p , q','p ⊭ q　·　q ⊭ p');
    case '5.141':return term(8,[3,5],'p ∧ q = ¬(¬p ∨ ¬q)');
    case '5.142':return term(15,[12],'⊤','p ⊨ ⊤');
    case '5.2341':return term(8,[3,14]);
    case '5.41':return term(14,[1],'N(N(p, q)) = p ∨ q');
    case '5.42':return term(11,[3,14],'p → q = ¬p ∨ q');
    case '5.441':return term(8,[3,5],'¬(¬p ∨ ¬q) = p ∧ q');
    case '5.451':return term(1,[3,14],'¬(p ∨ q)');
    case '5.46':return term(2,[5,14],'¬(p ∨ ¬q)');
    case '5.474':case '5.476':return term(14,[1],'N(N(p, q)) = p ∨ q');
    case '5.5351':return term(15,[12],'p → p');
    case '6.12':return term(15,[8,7],'(p ∧ q) ∨ ¬(p ∧ q)');
    case '6.1201':return term(15,[11,12,8,10],'((p → q) ∧ p) → q','p → q , p ⊨ q');
    case '6.1203':return term(15,[0,3,12],'¬(p ∧ ¬p)');
    case '6.1221':case '6.1224':return term(15,[8,12],'(p ∧ q) → p','p ∧ q ⊨ p');
    case '6.1271':return term(15,[12,10,3,5],'(p ∨ ¬p) ∧ (q ∨ ¬q)');
    case '5.253':return term(12,[3],'Ω²p = p','Ωx = ¬x');
    case '6.24':return term(12,[3],'Ω(¬p) = Ω(Ωp)','Ωx = ¬x');
    case '6.241':return term(12,[3],'Ω²(Ω²p) = Ω⁴p','Ωx = ¬x');
  }
  if(asks('taut')&&asks('contradiction')){
    return term(state.inverse?0:15,[state.inverse?15:0],state.inverse?'p ∧ ¬p':'p ∨ ¬p',
      asks('chance')?'P(⊥) = 0　·　P(⊤) = 1':'');
  }
  if(asks('taut'))return term(15,[],'p ∨ ¬p');
  if(asks('contradiction'))return term(0,[],'p ∧ ¬p');
  if(asks('chance')){
    // Count equally weighted cases conditional on q. For 5.154 there
    // is no additional information, so the denominator is all four cases.
    const given=asks('q')?10:15;
    const probability='P('+(given===10?'p | q':'p')+') = '+groundCount(12&given)+' / '+groundCount(given)+' = ½';
    return term(12,given===10?[10,8]:[],probability,asks('entail')?'P(p | p ∧ q) = 1':'');
  }
  if(asks('entail'))return term(12,[8],'p ∧ q ⊨ p',asks('count')?'|T(p ∧ q)| = 1　·　|T(p)| = 2':'');
  if(asks('equal'))return term(12,[3],'¬¬p = p');
  if(asks('iterate')&&(asks('p')&&!asks('q')||kind()==='iterate'||kind()==='math')){
    return {...term(count%2?3:12,count?[3,12]:[],expression+' = '+(count%2?'¬p':'p'),'Ωx = ¬x'),repeated:true};
  }
  if(asks('nor'))return term(1,[],'N(p, q) = ¬(p ∨ q)');
  if(asks('disjunction'))return term(14,asks('negate')?[3]:asks('conjunction')?[8]:[]);
  if(asks('conjunction'))return term(8);
  if(asks('negate'))return term(3,[12]);
  return term(chosen);
}

// Start from the result's real incoming wires. A second expression being
// compared shares every common ancestor with the first. The extra routes
// are visual context only and never affect intactness or truth.
function traceOperation(net,op){
  if(overview()||state.inScript)return;
  const roots=new Set(op.roots);
  if(vertexOf.has(net.mask))roots.add(net.mask);
  if(asks('nor'))roots.add(1);
  if(asks('negate'))roots.add(3);
  if(asks('taut'))roots.add(15);
  if(asks('p'))roots.add(12);
  if(asks('q'))roots.add(10);
  if(asks('all'))for(const m of vertexOf.keys())roots.add(m);
  // A condition gets its unique shortest construction depth. These
  // same depths determine the visible order of successive operations.
  const rank=new Map();
  closure.layers.forEach((row,n)=>row.forEach(m=>rank.set(m,n)));
  const near=new Set(),inputs=new Set(),outputs=new Set();
  for(const m of roots){
    traceInputs(m,net.trace,net.path);
    for(const i of incoming.get(m))inputs.add(edges[i].wire.from);
    for(const i of outgoing.get(m)){
      if(asks('context')||asks('outputs'))near.add(i);
      outputs.add(edges[i].wire.to);
    }
  }
  if(asks('inputs')){
    inputs.add(pMask);
    if(asks('q')||!asks('p'))inputs.add(qMask);
  }
  net.light={op,roots,route:net.path,near,rank,inputs,outputs};
}

// Rings denote a second reading of existing junctions. An outer ring
// distinguishes the current assignment. A filled/hollow centre still
// says what the expression itself asserts in this one world.
function operationMarks(coords,shapes,r,net){
  if(!net.light||!state.used)return '';
  const {op,roots,route,inputs,outputs}=net.light;
  const [p,q]=net.basis.map(i=>state.bits[i]);
  const here=1<<(+p*2+ +q),mask=net.mask;
  const halo=(m,offset,color,broken=false,width=1.7)=>{
    const [x,y]=coords[vertexOf.get(m)];
    return circle(x,y,r+offset,'none','stroke="'+color+'" stroke-width="'+width+'"'+(broken?' stroke-dasharray="2 3"':''));
  };
  let markup='';
  if(asks('shape')||asks('nor')||asks('iterate')){
    // Follow only genuine strokes and leave a cut wire visibly dashed.
    for(const i of route){
      if(!state.bits[i])continue;
      const {start,ctrl,end}=shapes[i];
      const d='M'+start+' Q'+ctrl+' '+end;
      const bright=asks('nor')&&[1,3,5].includes(edges[i].wire.to);
      markup+=inkPath(d,bright?tones[2]:teal,r*(bright?2.5:1.6),'stroke-linecap="round" opacity=".22"');
    }
  }
  for(const m of roots)if(m!==mask&&(!asks('all')||m===15&&asks('taut'))){
    markup+=halo(m,4,asks('negate')&&m===3?tones[2]:teal);
  }
  // 6.02 begins from p. 6.021 leaves only the exponent in focus.
  if(op.repeated&&asks('p'))markup+=halo(pMask,8,red,true,2.2);
  if(asks('inputs'))for(const m of inputs)markup+=halo(m,6.5,red,true,2.2);
  if(asks('outputs')){
    for(const m of outputs)markup+=halo(m,4,tones[2],true);
    if(vertexOf.has(mask))markup+=halo(mask,7,teal);
  }
  if(asks('conditions')||asks('chance')||asks('count')&&!op.repeated||asks('space')||asks('entail')){
    // Singletons 1,2,4,8 are existing signs for the four possible worlds.
    // For conditional probability use q as the sample space. For a
    // consequence, show the grounds of the premises inside the conclusion.
    const given=asks('chance')&&asks('q')?qMask:15;
    const premise=state.id==='5.1311'?2:['5.142','5.5351'].includes(state.id)?12:8;
    for(const m of grounds){
      const inside=!!(given&m),accept=inside&&!!(mask&m);
      // Ring the conditions of the two independent arguments separately.
      if(op.formula==='p , q'&&m&qMask)markup+=halo(m,7,tones[2]);
      markup+=halo(m,5,accept?teal:inside?muted:pale,!accept,accept?2.8:1.4);
      if((asks('entail')&&state.id!=='5.42'&&(m&premise))||
        (asks('chance')&&inside))markup+=halo(m,8,tones[2],false,2);
      if(m===here&&!asks('bare')&&!asks('chance'))markup+=halo(m,10,red,false,2);
    }
  }
  if(asks('compare')||asks('equal')){
    const compare=asks('equal')?[mask]:[mask,here];
    for(const m of compare)if(vertexOf.has(m))markup+=halo(m,8,tones[2],!asks('equal'),2.4);
  }
  if(asks('count')||asks('marks')){
    // Tick marks count either applications or satisfied assignments. They
    // are not extra nodes. Large exponents stay in the reading margin.
    const targets=asks('marks')?grounds:vertexOf.has(mask)?[mask]:[];
    for(const m of targets){
      const [x,y]=coords[vertexOf.get(m)];
      const n=state.id==='6.241'?4:op.repeated?Math.min(state.op,8):asks('marks')?+(!!(m&mask)):groundCount(m);
      for(let j=0;j<n;j++){
        const a=-pi/2+(j-(n-1)/2)*.35;
        markup+=line(xy(r+6,a,x,y),xy(r+11,a,x,y),teal,2.1);
      }
    }
  }
  return '<g pointer-events="none">'+markup+'</g>';
}

// A label belongs to an existing truth condition. Repeated negation returns
// to the same two vertices. Nothing is added to the inventory on a turn.
function operationLabel(view,m,x,y,r){
  const op=view.light.op;
  const repeated=op.repeated||['5.253','5.254','6.24','6.241'].includes(state.id);
  const index=grounds.indexOf(m);
  const cases=asks('conditions')||asks('chance')||asks('entail')||state.id==='4.28';
  let label='',side=0;
  if(repeated&&(m===12||m===3)){
    // Adjacent applications alternate between p and its negation. The
    // sequence always starts with the actual selected basis, even at Ω⁰.
    const power=n=>String(n).replace(/[0-9]/g,k=>'⁰¹²³⁴⁵⁶⁷⁸⁹'[k]);
    const n=op.repeated?state.op:state.id==='6.241'?4:2;
    const last=n-(m===(n%2?3:12)?0:1);
    if(last<0)return null;
    const stage=k=>'Ω'+power(k);
    if(state.id==='6.021')label=String(last);
    else if(state.id==='5.253')label=m===12?'Ω²p':'Ωp';
    else if(state.id==='5.254')label=m===12?'¬¬p':'¬p';
    else if(state.id==='5.251')label=m===12?'p':'Ωp';
    else if(state.id==='5.2522')label=last===n?'Ωx':'x';
    else if(state.id==='5.2523')label=stage(last)+'…';
    else if(state.id==='5.252'||state.id==='5.43')label=m===12?'p':'¬p';
    else if(asks('count')&&last>=2)label=stage(last-2)+'·'+stage(last);
    else label=stage(last)+'p';
    side=-1;
  }else if(index>=0&&cases&&!asks('bare')){
    const allowed=!asks('chance')||!asks('q')||!!(m&qMask);
    if(!allowed)return '';
    if(state.id==='5.151')label=m===8?'② ✓':'① ×';
    else if(state.id==='4.28')label=String(index+1);
    else if(asks('entail')&&asks('inputs'))label=maskNames[m].replaceAll(' ','');
    else label=truthLetter(!!(m&pMask))+truthLetter(!!(m&qMask));
    if(outline<210&&label.length>3)label=truthLetter(!!(m&pMask))+truthLetter(!!(m&qMask));
  }else return null;
  const size=outline<230?11:14;
  const w=label.length*size*(eastAsian()&&cases&&!repeated?.99:.66)+6;
  const dx=side?-(r+8+w/2):m===2?size*.5:m===4?-size*.5:0;
  // FF lies between the two input diamonds. Put its label above it
  // so even a 320px view leaves the ring around TT completely exposed.
  const dy=side?0:m===1?-(r+size*.65+5):r+size*.66+6;
  return '<g class="formula" pointer-events="none"><rect x="'+(x+dx-w/2)+'" y="'+(y+dy-size*.6)+'" width="'+w+'" height="'+(size*1.24)+'" fill="'+bg+'" opacity=".96"/>'+
    text(x+dx,y+dy,label,size,view.mask===m?teal:ink,'font-weight="600"')+'</g>';
}

// Read the visible rings beside the graph, using the same four assignment
// marks and truth letters as the junctions. The centre still shows truth.
function logicLegend(net){
  if(!state.used)return tr('no-projection');
  const ring=(tone,label,dashed=false)=>'<span><span class="logicKey" style="color:'+tone+(dashed?';border-style:dashed':'')+'"></span>'+label+'</span>';
  const parts=['<span class="scriptRead">'+tr('truth-legend')+'</span>'];
  if(asks('conditions')||asks('entail')||asks('chance')){
    if(asks('chance')&&asks('q'))parts.push(ring(tones[2],'q'));
    else if(!asks('bare'))parts.push(ring(red,'p, q　'+net.basis.map(i=>truthLetter(state.bits[i])).join('')));
    parts.push(ring(teal,tr('topic-truth-grounds')));
  }else{
    if(asks('inputs'))parts.push(ring(red,tr('inputs'),true));
    if(asks('outputs'))parts.push(ring(tones[2],tr('leads-to'),true));
  }
  return '<div class="focusLegend">'+parts.join('')+'</div>';
}

// The reading margin contains controls for the very two world links
// highlighted by assignments(). No duplicate truth bits or virtual graph.
function operationStudy(net,op){
  const {mask,basis,nodes,intact,gaps}=net;
  const result=m=>intact.get(m)?boolWord(nodes[idFor(m,basis)].value):tr('incomplete-sign');
  const change=basis.map((id,k)=>{
    const name=k?'q':'p';
    return '<div class="variable"><span><i>'+name+'</i>　'+shortFact(id)+'</span><span>'+boolWord(state.bits[id])+
      '</span>'+btn(k?tr('toggle-q'):tr('toggle-p'),k?'second':'switch')+'</div>';
  }).join('');
  if(!state.used)return actions(btn(tr('restore-mapping'),'use'));
  const both=asks('taut')&&asks('contradiction');
  const two=op.formula==='p , q';
  // A false instance of p does not make the equality ¬¬p = p false.
  // Report the value of the shared expression rather than of the equation.
  const value=both?'⊤ '+result(15)+'　⊥ '+result(0):two||asks('chance')||op.formula.includes('⊨')?'':(op.formula.includes('=')?maskNames[mask]+'　':'')+net.status;
  const detail=op.note||((asks('conditions')||asks('count'))&&!two?tr('topic-truth-grounds')+'　'+groundCount(mask)+' / 4':'');
  const formula='<div class="expressionName">'+esc(op.formula)+'</div>';
  const fix=gaps.map(i=>btn(tr('rejoin')+' '+shortFact(i),'bit.'+i)).join('');
  const tools=op.repeated?btn(tr('negate-again'),'negate',state.op>=99?'disabled':'')+ghost('Ω⁰','repeatStart'):
    both?btn(state.inverse?tr('tautology'):tr('contradiction'),'opposite'):'';
  return '<div class="langScope" aria-live="polite"><div class="linehead">'+formula+'<span class="status">'+value+'</span></div>'+
    (detail?'<div class="tiny">'+esc(detail)+'</div>':'')+change+(tools||fix?actions(tools+fix):'')+'</div>';
}
