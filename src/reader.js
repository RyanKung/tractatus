// All text and geometry are in this file. The graph is a reading of the book.
const root=document.getElementById('welt526');
const $=key=>root.querySelector('#w'+key);
const surface=$('map');
const esc=value=>String(value).replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch]));
/*I18N*/
const ids=paragraphs.map(row=>row[0]);
const book=Object.fromEntries(paragraphs.map(([id,cn,de,key,scene,focus],i)=>[id,{
  id,cn,de,key,i,scene,lens:new Set(focus),topic:topics[key],children:[],reading:'',german:plainGerman(de)
}]));
// Each reading has its own full-text index, including the original German.
let search=[];
const mainNames=()=>['',tr('topic-world'),tr('state-of-affairs'),tr('topic-thought'),tr('topic-proposition'),tr('topic-truth-functions'),tr('topic-general-form'),tr('topic-silence')];
// The hierarchy uses the longest existing strict prefix, never a decimal conversion.
for(const id of ids){
  const entry=book[id];let k=id.slice(0,-1);
  while(k&&!book[k])k=k.slice(0,-1);
  entry.parent=k;if(k)book[k].children.push(id);
}
const indexByTopic=Object.fromEntries(Object.keys(topics).map(k=>[k,ids.filter(id=>book[id].key===k)]));
const tones=['var(--verm)','var(--sea)','var(--violet)','var(--gold)'];
const muted='var(--mut)',pale='var(--pale)',ink='var(--fg)',red=tones[0],teal=tones[1],bg='var(--bg)';
const pi=Math.PI,tau=2*pi;
const clamp=(x,a,b)=>Math.min(b,Math.max(a,x));
const text=(x,y,t,size=13,fill=ink,extra='')=>'<text x="'+x+'" y="'+y+'" style="fill:'+fill+';font-size:'+size+'px" '+extra+'>'+esc(t)+'</text>';
const circle=(x,y,r,fill,attrs='')=>'<circle cx="'+x+'" cy="'+y+'" r="'+r+'" fill="'+fill+'" '+attrs+'/>';
const line=(a,b,c,w=1,extra='')=>'<path d="M'+a+' L'+b+'" stroke="'+c+'" stroke-width="'+w+'" fill="none" '+extra+'/>';
const inkPath=(d,c,w,more='')=>'<path d="'+d+'" fill="none" stroke="'+c+'" stroke-width="'+w+'" '+more+'/>';
const wrap=(hit,title,inside)=>'<g class="cursor-interaction" data-hit="'+hit+'" aria-label="'+esc(title)+'">'+inside+'</g>';
const numText=(x,y,s,sz,c)=>'<text x="'+x+'" y="'+y+'" class="tint" style="font:italic '+sz+'px var(--num);fill:'+c+'">'+esc(s)+'</text>';
const btn=(label,act,options='')=>'<button type="button" class="btn" data-do="'+act+'" '+options+'>'+label+'</button>';
const ghost=(label,act,options='')=>'<button type="button" class="btn btn-ghost" data-do="'+act+'" '+options+'>'+label+'</button>';
const goButton=id=>btn(id,'go.'+id,'aria-label="'+tr('read')+' '+id+' · '+tr(book[id].topic[1])+'"');
const xy=(r,theta,cx=0,cy=cx)=>[cx+r*Math.cos(theta),cy+r*Math.sin(theta)];
const avg=(a,b,u=.5)=>[a[0]+(b[0]-a[0])*u,a[1]+(b[1]-a[1])*u];
const delta=(a,b)=>Math.atan2(b[1]-a[1],b[0]-a[0]);
// Each edge has one identity and a mutable existence bit. Names are attached to points.
/*GRAPH*/
const endNames=e=>letters[e.a]+' → '+letters[e.b];
const triangleSets=[[0,1,6],[1,2,6],[2,5,6],[2,3,5],[3,4,5],[4,5,12],[0,6,7],[6,7,8],[5,6,8],[7,8,10],[7,9,10],[9,10,13],[8,10,11],[5,8,11],[5,11,12],[10,11,13],[11,13,14],[11,12,14]];
const regional=triangleSets.map(t=>edges.map((e,i)=>t.includes(e.a)&&t.includes(e.b)?i:-1).filter(i=>i>=0));
const chapters=()=>mainNames().slice(1).map((name,j)=>({id:String(j+1),name}));
// e and q identify a directed path being described. sign holds indices of actual
// world links used to describe it. pair is the traced vertex correspondence.
// No independent layer of truth values exists for the sign. chain records previous uses.
// A trace uses one shared slot or vertex mask across all three subgraphs.
// A and B independently project the complete arrangement adjacent to them.
// `path` is an address in the infinite graph. `archive` stores edits
// outside the current frame too. `toward` selects the next magnification.
// Both projections use the same chapter, camera and absolute relation address.
let state={id:'1',view:'network',pin:'',matrixLens:false,path:'',archive:{},toward:'A',projectA:true,projectB:true,traceSlot:10,traceMask:-1,allPairs:false,shortProjection:false,labels:true,inScript:false,lang:null,e:24,q:9,n:1,a:1,sign:[12,31],chain:[],used:true,pair:-1,part:-1,
  // Last selected stroke within this view, including its physical copy.
  orbitEdge:-1,
  // The default correspondence is a preview. Only an explicit selection
  // makes the highlighted strokes editable in place.
  traceOpen:false,
  // The inspected physical address survives changes of the viewport.
  tracePath:'',
  // Paired magnification keeps the camera at the root. The two branches
  // are A and B followed by the same suffix, derived from tracePath.
  paired:false,
  // Other utterances share the same edges and truth values, including one false statement.
  others:[{sign:[2],ref:[0],op:'p'},{sign:[4],ref:[32],op:'p'},{sign:[29],ref:[1],op:'p'}],
  line:'and',infix:false,focus:'all',zoom:1,px:0,py:0,bits:initial.slice(),grid:0,op:2,free:false,dim:-1,inverse:false};
let stack=[],filter=0,page=0,width=0,outline=0,origin=[0,0];
const selection=()=>book[state.id];
const kind=()=>selection().topic[0];
// A page chooses what to examine. It never supplies an alternative graph.
const scene=()=>state.shortProjection?'picture':selection().scene;
const asks=word=>selection().lens.has(word);
const operated=()=>scene()==='logic';
const fullFrame=()=>scene()==='picture';
const silent=()=>state.free||asks('silence');

const pEdge=()=>edges[state.e];
const qIndex=()=>byForm(state.e,state.q)?state.q:edges.findIndex((e,i)=>i!==state.e&&e.a===pEdge().b);
const pairTruth=()=>[state.bits[state.e],state.bits[qIndex()]];
const near=n=>edges.map((e,i)=>e.a===n||e.b===n?i:-1).filter(i=>i>=0);
// The written sentence and its logical picture share this one selection.
const lineKeys=['q','not','p','and','or'];
const compound=()=>['and','or'].includes(state.line);
const marked=()=>compound()?[state.e,qIndex()]:[state.line==='q'?qIndex():state.e];
const mainIndex=()=>marked()[0];
// These are two notations of the same displayed assertion (3.1432, 4.24).
function written(i,infix=state.infix,short=false){
  const a=letters[edges[i].a],b=letters[edges[i].b];
  return infix?a+' R '+b:'R('+a+(short?',':', ')+b+')';
}
const atomTerse=i=>written(i,state.infix,true);
// A thought fixes a possible situation. Changing the world only changes the verdict.
function sentence(key=state.line,short=false,infix=state.infix){
  const [a,b]=pairTruth(),p=written(state.e,infix,short),q=written(qIndex(),infix,short);
  const names={p,q,not:infix?'¬('+p+')':'¬'+p,and:p+' ∧ '+q,or:p+' ∨ '+q};
  return {form:names[key],truth:{p:a,q:b,not:!a,and:a&&b,or:a||b}[key]};
}
// Choose the meaning carried across both notations. No truth bit is modified.
function selectLine(key){
  if(!lineKeys.includes(key))return;
  state.line=key;
}
const snapshot=()=>({...state,bits:[...state.bits],sign:[...state.sign],chain:state.chain.slice()});
// Every entry in a depiction is an index into the same edges and the same truth vector.
// The two chains are disjoint in role, but are embedded in the ordinary neighbourhoods.
const nodesFor=links=>links.length?[edges[links[0]].a,...links.map(i=>edges[i].b)]:[];
const pathName=links=>nodesFor(links).map(v=>letters[v]).join(' → ');
const samePath=(a,b)=>a.length===b.length&&a.every((i,j)=>i===b[j]);
const occurs=links=>links.length>0&&links.every(i=>state.bits[i]);
const exists=()=>occurs(state.sign);
// When reading the sign as a proposition, display what each sign element names.
const naming=()=>readingPictured()&&(asks('names')||['3.12','3.21','4','4.01','4.21','4.24'].includes(state.id));
const languageView=()=>scene()==='language'||overview()||state.id==='3.12'&&state.inScript;
// 4.001 reads the same signs as 2.1514 while keeping all of them
// available as operands, including both full pictures and their conjunction.
const overview=()=>state.id==='4.001';
// Edits are written to the shared archive before drawing either scale.
const currentScope=()=>languageScope(state.archive,state.path);
// A local reset preserves infinite chains and clears only visible overrides.
function frameModified(){
  const baseline=defaultFrame(state.archive,state.path);
  return state.bits.some((bit,i)=>bit!==baseline.bits[i])||!state.used||!state.projectA||!state.projectB;
}
// Explicit pair tracing in the older two-arrow reading stays local.
const recursiveView=()=>scene()==='recursion'&&!overview();
const fractalView=()=>overview()||recursiveView();
const byForm=(a,b)=>a>=0&&b>=0&&edges[a]&&edges[b]&&edges[a].b===edges[b].a&&edges[a].a!==edges[b].b;
// Inventory the subgraphs of the two shapes used here. No clone vertices or edges are added.
const singles=edges.map((_,i)=>[i]);
const paths=singles.flatMap(([i])=>singles.flatMap(([j])=>byForm(i,j)?[[i,j]]:[]));
const candidates=links=>links.length===1?singles:paths;
const disjoint=(a,b)=>!nodesFor(a).some(n=>nodesFor(b).includes(n));
const compatible=(a,b)=>Array.isArray(a)&&a.length===b.length&&candidates(b).some(t=>samePath(t,a))&&disjoint(a,b);
// Prefer an existing, uncrossed, spatially distinct configuration of the same directed form.
function rankPath(link,ref,avoid){
  const a=nodesFor(link),b=nodesFor(ref);
  const separation=Math.min(...a.flatMap(i=>b.map(j=>mDist(worldCoords[i],worldCoords[j]))));
  const shape=a.slice(1).reduce((sum,n,j)=>{
    const diff=delta(worldCoords[a[j]],worldCoords[n])-delta(worldCoords[b[j]],worldCoords[b[j+1]]);
    return sum+Math.cos(diff);
  },0);
  return (occurs(link)?100:0)+(disjoint(link,avoid)?12:0)+separation*5+shape*1.6-link.filter(i=>!initial[i]).length*2;
}
function choices(ref,avoid=[]){
  return candidates(ref).filter(link=>disjoint(link,ref))
    .map(link=>({link,rank:rankPath(link,ref,avoid)})).sort((a,b)=>b.rank-a.rank).map(x=>x.link);
}
// Record the projection rule only. The existence of a sign is always read from live world edges.
function bindSign(links){
  state.sign=[...links];state.pair=-1;state.part=-1;
}
function ensureSign(){
  const ref=marked();
  if(!compatible(state.sign,ref))bindSign(choices(ref)[0]);
  if(state.chain.length&&!samePath(state.chain.at(-1).sign,ref))state.chain=[];
  if(!pictured()||state.pair>=ref.length+1)state.pair=-1;
  if(!edges[state.part])state.part=-1;
}
// A quotation keeps its old referent. The same edges become the subject of the new picture.
function depictAgain(){
  if(!pictured())return;
  remember();
  const subject=marked(),sign=state.sign.slice();
  const choicesHere=choices(sign,subject);
  const next=choicesHere.find(p=>occurs(p)&&disjoint(p,subject));
  if(!next){stack.pop();return}
  state.chain=[...state.chain,{ref:subject.slice(),sign,op:state.line}].slice(-8);
  state.e=sign[0];state.q=sign[1]??-1;state.n=pEdge().a;
  selectLine(sign.length===2?'and':'p');bindSign(next);
  bindReadingBasis();show('2.141',null,false);
}
// Follow an earlier reading without undoing any changes in the world.
function returnToPicture(){
  if(!state.chain.length)return;
  remember();
  const old=state.chain.at(-1);state.chain=state.chain.slice(0,-1);
  state.e=old.ref[0];state.q=old.ref[1]??-1;state.n=pEdge().a;
  selectLine(old.ref.length===1&&old.op==='q'?'p':old.op);bindSign(old.sign);
  bindReadingBasis();show('2.141',null,false);
}
// Explicitly choose one actual connection to depict another. The assignments are reversible.
function chooseSign(i){
  const ref=marked(),pool=choices(ref).filter(c=>occurs(c)&&c.includes(i));
  if(!pool.length){$('choice').textContent=tr('invalid-shape');return}
  remember();state.pin=factAddress(state.path,i);state.used=true;bindSign(pool[0]);state.chain=[];picking=false;
  show('2.141',null,false);
}
// Read the same fact from the other direction only if the new sign really exists.
function exchange(){
  if(!occurs(marked())||!exists())return;
  remember();
  const ref=marked(),sign=state.sign;
  state.e=sign[0];state.q=sign[1]??-1;state.n=pEdge().a;
  selectLine(sign.length===1?'p':'and');bindSign(ref);state.chain=[];
  bindReadingBasis();show('2.1514',['pairOnly'],false);
}
// The same correspondence can be removed without removing any material link.
function toggleUse(){
  remember();pending='';state.used=!state.used;state.pair=-1;state.part=-1;
  render();save();
}
const pictured=()=>state.used&&exists();
const verdict=()=>!state.used?tr('no-correspondence'):!exists()?tr('picture-broken'):sentence().truth?tr('true'):tr('false');
// In the absence of a projection these are simply two selected configurations.
const signLabel=()=>!state.used?tr('link-b'):readingPictured()?tr('topic-picture'):tr('picture-broken');
const refLabel=()=>!state.used?tr('link-a'):!readingPictured()?tr('original-subject'):occurs(readingSubject())?tr('fact-pictured'):tr('situation-pictured');
const roleOf=i=>state.sign.includes(i)?'sign':marked().includes(i)?'subject':
  state.chain.length&&state.chain.at(-1).ref.includes(i)?'earlier':'ordinary';
let picking=false;

function remember(){
  stack.push(snapshot());if(stack.length>50)stack.shift();
}
// Persist the current reading locally or in the embedding conversation.
function save(){
  // Replace a deep link after a turn. A reload must reopen the page the
  // reader reached, without growing browser history on every key repeat.
  if(location.protocol==='file:'&&/^#p-[0-9.]+(?:\/[AB]+)?$/.test(location.hash)){
    const hash='#p-'+state.id+(state.path?'/'+state.path:'');
    if(hash!==location.hash)try{history.replaceState(null,'',hash)}catch{}
  }
  try{
    if(window.openai?.setWidgetState){
      const modelContent={proposition:state.id,view:state.view,relation:currentRelation().key.slice(-60),focus:state.focus,depth:state.path.length,location:state.path.slice(-48)};
      if(fractalView()&&state.paired){
        const pair=selectedCorrespondences()?.pairs.find(p=>p.letter==='B');
        if(pair)modelContent.comparison={left:compactPath(pair.to.path),right:compactPath(pair.from.path),
          depth:pair.to.path.length,stroke:shortFact(state.orbitEdge),leftOn:pair.to.on,rightOn:pair.from.on};
      }
      window.openai.setWidgetState({modelContent,privateContent:portableFrame()}).catch(()=>{});
    }
    else if(location.protocol==='file:')localStorage.setItem('tlp-1922-locus',JSON.stringify(state));
  }catch{}
}
// Validate the saved address and its geometric indices before reusing the drawing.
function restore(raw){
  let r=raw?.privateContent||raw;
  // An earlier matrix kept changes in this same archive format. There
  // is no chapter in that format, so keep the book's starting passage.
  if(r?.kind==='fractal-1')return restoreMatrixReading(r);
  // New edges extend the old vocabulary. Composite IDs follow the last atom.
  if(Array.isArray(r?.bits)&&[oldEdgeCount,embeddedEdgeCount].includes(r.bits.length)){
    const oldSize=r.bits.length,shift=i=>i>=oldSize?i+edges.length-oldSize:i;
    const lang=r.lang;
    r={...r,bits:[...r.bits,...initial.slice(oldSize)],lang:lang&&{
      basis:lang.basis,focus:shift(lang.focus),witness:lang.witness?.map(shift),
      extra:lang.extra?.map(args=>args.map(shift))}};
  }
  // The three newly addressable sentences precede reader-created terms.
  // Move legacy term references once without changing any world indices.
  if(r?.lang&&r.projectA===undefined&&Array.isArray(r.lang.extra)){
    const shift=i=>i>=firstPicture?i+3:i;
    r={...r,lang:{...r.lang,focus:shift(r.lang.focus),
      extra:r.lang.extra?.map(args=>args.map(shift)),witness:r.lang.witness?.map(shift)}};
  }
  if(!r||!ids.includes(r.id)||!Array.isArray(r.bits)||r.bits.length!==edges.length||!edges[r.e]||!worldCoords[r.n]||!regional[r.a])return;
  // Keep local changes to the world when migrating from the earlier plate.
  if(!Array.isArray(r.sign)){state.bits=r.bits.map(Boolean);return true}
  for(const k of Object.keys(state))if(typeof r[k]===typeof state[k])state[k]=r[k];
  if(!r.lang){state.id='4.001';state.focus='all';state.free=false;state.zoom=1;state.dim=-1}
  state.lang=validateLanguage(state.lang);
  state.path=typeof r.path==='string'&&!/[^AB]/.test(r.path)?r.path:'';
  state.view=r.view==='matrix'?'matrix':'network';
  state.pin=relationAt(r.pin)?.key||'';
  state.archive=cleanArchive(r.archive);
  state.orbitEdge=edgeRole.has(r.orbitEdge)||junctionLinks.includes(r.orbitEdge)?r.orbitEdge:-1;
  state.traceOpen=r.traceOpen===true;
  state.tracePath=typeof r.tracePath==='string'&&!/[^AB]/.test(r.tracePath)?
    r.tracePath:strokeOwner(state.path,state.orbitEdge).path;
  state.paired=r.paired===true&&!state.path&&state.traceOpen&&!!state.tracePath;
  state.toward=r.toward==='B'?'B':'A';
  if(!Number.isInteger(state.traceSlot)||wires[state.traceSlot]===undefined)state.traceSlot=10;
  if(!vertexOf.has(state.traceMask))state.traceMask=-1;
  state.bits=state.bits.map(Boolean);state.zoom=clamp(state.zoom,1,4.5);
  if(!Number.isFinite(state.px+state.py+state.zoom)){state.px=state.py=0;state.zoom=1}
  limitPan();
  if(!byForm(state.e,state.q))state.q=-1;
  state.chain=Array.isArray(state.chain)?state.chain.filter(item=>item&&Array.isArray(item.ref)&&compatible(item.sign,item.ref)&&candidates(item.ref).some(t=>samePath(t,item.ref))).slice(-8):[];
  state.others=Array.isArray(state.others)?state.others.filter(u=>u&&Array.isArray(u.ref)&&
    (u.ref.length===2?['and','or']:['p','not']).includes(u.op)&&
    candidates(u.ref).some(path=>samePath(path,u.ref))&&compatible(u.sign,u.ref)).slice(0,4):[];
  state.free=state.free&&state.id==='6.54';
  state.op=clamp(Math.floor(state.op),0,99);
  selectLine(lineKeys.includes(state.line)?state.line:'p');ensureSign();
  return true;
}
// Resolve a passage to its visual focus, preserving the selected part where possible.
function show(id,specific=null,record=true,turning=false){
  if(!ids.includes(id))return;
  if(record){remember();if(!turning)state.part=-1}
  const wasLanguage=languageView();picking=false;pending='';
  state.inScript=!turning&&wasLanguage&&id==='3.12';
  state.id=id;state.free=false;
  state.shortProjection=specific?.[0]==='pairOnly';
  if(state.shortProjection)specific=null;
  if(specific){
    const [what,num]=specific;
    if(what==='element'){state.n=num}
    if(what==='node'){state.n=num;if(!near(num).includes(state.e))state.e=near(num)[0]}
    if(what==='edge'){state.e=num;state.n=pEdge().a}
    if(what==='area'){state.a=num;if(!regional[num].includes(state.e))state.e=regional[num][0];state.n=pEdge().a}
    // Only an explicit choice of a physical site supersedes a paired reading.
    if(['edge','area','node'].includes(what)){
      state.paired=false;state.traceOpen=false;state.pin=factAddress(state.path,state.e);
      selectLine('p');state.q=-1;state.chain=[];state.pair=-1;
      bindReadingBasis();
    }
    state.focus=what==='element'?'node':what;
  }else{
    state.focus=scene()==='local'?(asks('object')?'node':'edge'):operated()?'edge':'all';
    // A turn is a change of reading only. In particular 1.12 and 2.05
    // reveal all gaps, without replacing the chosen edge by the first gap.
    if(!turning){state.zoom=1;state.px=0;state.py=0}
    state.dim=-1;
  }
  if(recursiveView())state.focus='all';
  if(languageView()){
    state.focus='all';state.dim=-1;
    // Opening the connective follows this instance even after building branches.
    // Preserve those branches, which still use p and q as parameters.
    if(!wasLanguage&&specific?.[0]==='connective')syncConnective();
  }
  if(!turning&&!['2.13','2.02','2.1514','3.12'].includes(id))state.pair=-1;
  if(state.dim!==-1&&(fullFrame()||state.focus!=='all'))state.dim=-1;
  if(specific&&state.zoom>1)centreOnSelection();
  if(asks('triangles')||asks('grid'))state.grid=asks('triangles')?1:0;
  // A reader's expression survives changes of page. Only an explicit
  // choice of a term should replace it, even on a page about negation.
  $('nearby').open=false;$('branch').open=false;
  $('index').hidden=true;$('find').setAttribute('aria-expanded','false');$('extra').hidden=true;
  render();if(record||specific||stack.length)save();
  if(!turning&&record&&root.querySelector('.spread').getBoundingClientRect().top<0)alignReading();
}
// Turn the page with the same two DOM buttons, even when the title wraps.
// If the reader scrolled down, keep a docked bar docked at the same pixel.
function alignReading(){
  const top=root.querySelector('.mast').getBoundingClientRect().bottom;
  if(top<-.5)window.scrollBy({top,behavior:'instant'});
}
function turnPage(step){
  const next=ids[selection().i+step];
  if(!next)return;
  show(next,null,true,true);
  alignReading();
}
function updatePager(b){
  $('number').textContent=b.id;
  $('position').textContent=(b.i+1)+' / '+ids.length;
  $('topic').textContent=tr(b.topic[1]);
  for(const [name,offset,key] of [['prev',-1,tr('previous-proposition')],['next',1,tr('next-proposition')]]){
    const button=$(name),neighbor=ids[b.i+offset];
    button.disabled=!neighbor;
    button.querySelector('.turnId').textContent=neighbor||'';
    button.setAttribute('aria-label',neighbor?key+' '+neighbor+' · '+tr(book[neighbor].topic[1]):key);
  }
}

// Clip a quadratic curve at both object glyphs and compute its terminal tangent.
function curveGeometry(a,b,curve,r){
  const ang=delta(a,b),norm=[-Math.sin(ang),Math.cos(ang)];
  const ctrl=avg(a,b).map((v,i)=>v+curve*norm[i]);
  const start=xy(r+1,delta(a,ctrl),...a),end=xy(r+2,delta(b,ctrl),...b);
  const angle=delta(ctrl,end);
  const center=avg(avg(start,ctrl),avg(ctrl,end));
  return {ang:angle,start,end,ctrl,center};
}
// Build the selectable shaft and head for an actual or a possible relation.
function arrowGlyph(geometry,c,w,dotted,head,interactive=false,hitRatio=1){
  const {start,end,ctrl,ang}=geometry;
  const path='M'+start+' Q'+ctrl+' '+xy(head*.74,ang+pi,...end);
  const h=[end,xy(head,ang+pi-.397,...end),xy(head*.75,ang+pi,...end),xy(head,ang+pi+.397,...end)];
  const stroke=inkPath(path,c,w,'class="paint" stroke-linecap="round" '+(dotted?'stroke-dasharray="4.2 5.1"':''));
  return (interactive?inkPath('M'+start+' Q'+ctrl+' '+end,'transparent',clamp(outline*.029,4.3,10)*hitRatio,'stroke-linecap="round"'):'')+stroke+'<polygon class="tint" points="'+h.join(' ')+'" fill="'+c+'"/>';
}
// Bring the selected neighbourhood back into view on a chapter change.
function centreOnSelection(){
  const link=edges[mainIndex()];
  const pt=state.focus==='node'?worldCoords[state.n]:avg(worldCoords[link.a],worldCoords[link.b]);
  state.px=-pt[0]*(state.zoom-1);state.py=-pt[1]*(state.zoom-1);
}
// Keep the point under the pointer stationary when magnifying.
function changeZoom(z,anchor=[0,0]){
  if(languageView()&&state.zoom===1&&z>=1)return;
  const before=state.zoom;
  state.zoom=clamp(z,1,4.5);
  const delta=state.zoom/before;
  state.px=state.px*delta+anchor[0]*(1-delta);
  state.py=state.py*delta+anchor[1]*(1-delta);
  limitPan();paintMap();save();
}
// Constrain the viewport to the full diameter at the current scale.
function limitPan(){
  const k=state.zoom-1;
  state.px=clamp(state.px,-k,k);state.py=clamp(state.py,-k,k);
}
// The frame clips a single graph, including the paths serving as signs.
// Coordinates are centered in the disc. A narrow inner margin carries the reading labels.
const target=(x,y,w,h)=>'<rect x="'+x+'" y="'+y+'" width="'+w+'" height="'+h+'" fill="transparent"/>';
function layout(w){
  const inside=Math.min(w*.49,390);
  return {cx:w/2,cy:inside+8,inside,h:2*inside+16,w};
}
// Letter the active chains using their own vertices, with no duplicate glyphs for the picture.
function letterAt(i,coords,role,r){
  const [x,y]=coords[i],others=near(i).map(k=>edges[k].a===i?edges[k].b:edges[k].a);
  // At the apex reserve the small space above c for the world label.
  const apex=Math.abs(x)<outline*.12&&y<-outline*.65;
  const outward=apex||role==='sign'?pi/2:role==='subject'?-pi/2:delta([0,0],[x,y]);
  let best=-Infinity,pt;
  for(let j=0;j<16;j++){
    const a=j/16*tau,p=xy(r+11,a,x,y);
    const dist=Math.hypot(...p);
    const angles=others.map(n=>Math.cos(delta([x,y],coords[n])-a));
    const cost=dist>outline-9||apex&&p[1]<y?50:0;
    const score=Math.cos(a-outward)*.68-Math.max(...angles)*1.6-cost;
    if(score>best){best=score;pt=p}
  }
  return pt;
}
// Each dotted guide relates one element of the sign to its referent. These
// are reading marks, visually distinct from the possible relations of the world.
function bridges(coords,nr,previous=null){
  if(state.free||state.dim!==-1||(!previous&&!readingPictured())||(previous&&!occurs(previous.sign)))return '';
  const ref=nodesFor(previous?previous.ref:readingSubject()),sign=nodesFor(previous?previous.sign:readingSign());
  const narrow=outline<214;
  const emphasized=asks('projection')||state.shortProjection;
  return sign.map((n,i)=>{
    const from=coords[n],to=coords[ref[i]],hit=!previous&&state.pair===i;
    // Bend the last guide away from the incoming f → l arrow.
    const curve=(i-(sign.length-1)/2)*outline*(i===2?.042:.115);
    const {start,end,ctrl,ang}=curveGeometry(from,to,curve,nr+5);
    const d='M'+start+' Q'+ctrl+' '+end;
    const c=previous?tones[3]:hit?teal:'var(--violet)';
    const thick=hit||asks('pair')&&i===Math.max(0,state.pair)?2.65:readsThought()?2.45:emphasized?1.9:1.55;
    const shape=inkPath(d,c,thick,'stroke-dasharray="1 4.5" stroke-linecap="round"')+
      inkPath('M'+xy(8,ang+pi-.52,...end)+' L'+end+' L'+xy(8,ang+pi+.52,...end),c,1.4);
    // A prior depiction is still visible. Its links have not ceased to be facts.
    if(previous)return '<g opacity=".52" pointer-events="none">'+shape+'</g>';
    const primary=state.pair<0?0:state.pair;
    const alpha=hit?1:asks('pair')||state.pair>=0?i===primary?1:emphasized?.47:.14:emphasized?.94:.53;
    return wrap('pairing'+i,letters[n]+' '+tr('correspondence')+' '+letters[ref[i]],
       inkPath(d,'transparent',narrow?4:9)+'<g opacity="'+alpha+'">'+shape+'</g>');
  }).join('');
}
// Reading labels stay inside the boundary. They are annotations, not new nodes.
function insideLabel(hit,x,y,msg,color,size,active=false){
  const units=Array.from(msg).reduce((n,ch)=>n+(/[\u3000-\u9fff]/.test(ch)?1:.53),0);
  const w=units*size+15;
  const body=text(x,y,msg,size,color,'class="tint" font-weight="600"');
  return wrap(hit,msg,target(x-w/2,y-size*.79,w,size*1.58)+
    '<rect x="'+(x-w/2)+'" y="'+(y-size*.72)+'" width="'+w+'" height="'+size*1.44+'" rx="4" fill="'+bg+'" opacity=".93"/>'+body+
    (active?line([x-w/2+5,y+size*.8],[x+w/2-5,y+size*.8],color,1.35):''));
}
// Measure inscriptions in screen units. Their positions are determined by the
// carriers in the network, never by an independent row of navigation controls.
const inkForWords='var(--word)';
const readsThought=()=>pictured()&&['3','3.001','3.01','3.5'].includes(state.id);
const canRead=()=>!silent()&&state.dim===-1&&!picking;
const hand=()=>outline<212?12:clamp(outline*.064,15,19);
const sideSize=()=>outline<212?11:clamp(outline*.052,13,16);
// A fine wash joins corresponding ends of the two configurations. Selecting a
// thought reveals the full correspondence even when a described link is absent.
function projectedShape(coords){
  if(!pictured()||!canRead())return '';
  const actual=nodesFor(marked()),sign=nodesFor(state.sign);
  let d='';
  for(let k=0;k<state.sign.length;k++){
    const corners=[sign[k],sign[k+1],actual[k+1],actual[k]];
    d+='M'+corners.map(i=>coords[i]).join(' L')+' Z ';
  }
  return '<path class="projectionWash" d="'+d+'" fill="'+teal+'" fill-opacity="'+(asks('shape')?'.15':readsThought()?'.095':'0')+'" pointer-events="none"/>';
}
// Read a phrase beside its own arrow. Test both normals and five positions along
// the shaft, with space reserved for vertices, other words and the arrow itself.
function wordOnEdge(i,geometry,label,size,active,used){
  const {start,end,ctrl,center}=geometry;
  const w=size*Array.from(label).reduce((s,c)=>s+('ilj(), '.includes(c)?.30:'¬∧∨'.includes(c)?.8:.56),0)+7;
  const h=size+6,small=outline<212;
  const angle=delta(start,end),vx=Math.cos(angle),vy=Math.sin(angle);
  const normal=vy<-.72||vy>.72?[1,0]:[0,-1];
  let best=-Infinity,position;
  for(const along of [.5,.38,.62,.25,.75]){
    const middle=along===.5?center:avg(avg(start,ctrl,along),avg(ctrl,end,along),along);
    for(const side of [1,-1]){
      const orth=[-vy*side,vx*side];
      const gap=Math.abs(orth[0])*w*.5+Math.abs(orth[1])*h*.5+(small&&active?7:small?4:6);
      for(const offset of [gap,gap+(small?6:9),gap+(small?12:19),gap+(small?17:25),gap+(small?26:36),gap+(small?36:50),gap+(small?45:60),gap+(small?54:69)]){
        const x=middle[0]+orth[0]*offset,y=middle[1]+orth[1]*offset;
        const dist=Math.hypot(Math.abs(x)+w/2,Math.abs(y)+h/2);
        if(dist>outline-4)continue;
        let score=-Math.abs(along-.5)*(active?40:25)-(offset-gap)*.84+(orth[0]*normal[0]+orth[1]*normal[1])*(active?9:2);
        for(const a of used){
          const dx=Math.abs(x-a.x)-(a.w+w)/2,dy=Math.abs(y-a.y)-(a.h+h)/2;
          // Disallow covering a vertex centre even in a dense neighbourhood.
          if(a.vertex&&Math.abs(x-a.x)<w/2+2&&Math.abs(y-a.y)<h/2+2)score-=10000;
          if(dx<0&&dy<0)score-=a.cost+Math.min(-dx,-dy)*(a.cost<25?1.1:7);
          else score+=Math.min(8,Math.max(dx,dy))*.032;
        }
        if(score>best){best=score;position={x,y,w,h,cost:160}}
      }
    }
  }
  if(!position)return '';
  used.push(position);
  const {x,y}=position;

  const cls=active?'phrase':'otherWord';
  const hit=active?'inscription'+i:'utter'+i;
  const hint=active?tr('topic-proposition')+'　'+sentence().form:tr('read-proposition')+'　'+sentenceFor(otherReadings().find(u=>u.sign.includes(i)));
  const color=active?teal:inkForWords;
  const anchor=Math.abs(vy)<.51?[x,center[1]]:center;
  const lead=mDist([x,y],anchor)>size*1.4?line(center,[x,y],color,.92,'opacity=".55" pointer-events="none"'):'';
  const underline=(active&&naming())?line([x-w/2+3,y+h/2],[x+w/2-3,y+h/2],color,1.4):'';
  const back='<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" fill="'+bg+'" opacity=".94" rx="3"/>';
  const lettersHere='<text x="'+x+'" y="'+y+'" style="fill:'+color+';font:italic '+(active?600:400)+' '+size+'px var(--num)">'+esc(label)+'</text>';
  return lead+wrap(hit,hint,'<g class="'+cls+'" data-carrier="'+i+'">'+back+lettersHere+underline+'</g>');
}
// A conjunction has two inscriptions on the two links of one path. The
// connective belongs to their common vertex, including after role reversal.
function inscriptions(coords,shapes,nr,uses){
  if(!canRead())return '';
  const small=outline<212;
  const used=coords.map(([x,y])=>({x,y,w:2*nr+7,h:2*nr+7,cost:180,vertex:true}));
  const ref=marked();
  for(const [k,role] of [[ref,'subject'],[state.sign,'sign']]){
    for(const i of nodesFor(k)){
      const [x,y]=letterAt(i,coords,role,nr);
      used.push({x,y,w:9,h:14,cost:62});
    }
    for(const i of k){
      const [x,y]=shapes[i].center;
      used.push({x,y,w:small?17:27,h:small?8:12,cost:80});
    }
  }
  // Keep the regions around the headings and triangle centroids available.
  if(state.zoom===1){
    used.push({x:0,y:-outline+(small?12:24),w:46,h:24,cost:150});
    for(const t of triangleSets){
      const sum=d=>t.reduce((acc,i)=>acc+coords[i][d],0)/3;
      used.push({x:sum(0),y:sum(1),w:2,h:2,cost:22});
    }
  }
  let result='';
  // Every line remains a selectable fact, including ones used by other sentences.
  for(const u of uses)for(const i of u.sign){
    const [x,y]=shapes[i].center;
    used.push({x,y,w:small?11:16,h:small?8:12,cost:73});
  }
  if(readingPictured()){
    if(compound()&&!atomicReading()){
      const n=edges[state.sign[0]].b,[x,y]=coords[n],r=small?8:10;
      const side=letterAt(n,coords,'sign',nr);
      // Place the connective beside the joint without covering its
      // neighbours or the centres of their short arrows.
      const angle=delta(side,coords[n]);
      const candidates=Array.from({length:16},(_,j)=>{
        const a=angle+tau*j/16,pt=xy(nr+r+4,a,x,y);
        const clear=coords.every((v,k)=>k===n||mDist(pt,v)>nr+r+2);
        const gaps=near(n).map(k=>mDist(pt,shapes[k].center));
        const score=(clear?0:-40)+Math.min(r+6,...gaps)+4*Math.cos(a-angle);
        return {pt,score};
      });
      const p=candidates.sort((a,b)=>b.score-a.score)[0].pt;
      const op=state.line==='and'?'∧':'∨';
      result+=wrap('connective',tr('form-propositions'),circle(...p,r,bg)+text(...p,op,small?13:17,teal));
      used.push({x:p[0],y:p[1],w:2*r,h:2*r,cost:130});
    }
    for(const [j,i] of state.sign.entries()){
      if(atomicReading()&&j>0)continue;
      const label=state.line==='not'&&!atomicReading()?sentence('not',true).form:atomTerse(ref[j]);
      result+=wordOnEdge(i,shapes[i],label,hand(),true,used);
    }
  }
  for(const u of uses){
    for(const [j,i] of u.sign.entries()){
      const atom=atomTerse(u.ref[j]);
      const label=u.op==='not'?(state.infix?'¬('+atom+')':'¬'+atom):
        (j===0?'':u.op==='and'?'∧ ':'∨ ')+atom;
      result+=wordOnEdge(i,shapes[i],label,sideSize(),false,used);
    }
  }
  return result;
}
// Mark only the world and limits here. No chapter targets occupy empty space.
function mapNames(){
  if(silent()||asks('bare')||state.zoom!==1)return '';
  const r=outline,small=r<213;
  let g=insideLabel('all',0,-r+(small?12:24),tr('topic-world'),ink,small?12:16,state.id==='1.1');
  if(!small&&(eastAsian()||r>=280)){
    g+=insideLabel('space',-r*.59,-r*.615,tr('topic-logical-space'),muted,12,state.id==='1.13');
    g+=insideLabel('boundary',r*.60,-r*.628,tr('limit'),muted,12,state.id==='5.6');
  }
  return g;
}
// One graph, one existence vector. Both roles pass through the same glyph code.
function paintMap(){
  $('hint').hidden=true;
  const inMatrix=state.view==='matrix',quiet=silent();
  width=Math.max(250,Math.round(surface.parentElement.clientWidth));
  $('zoom').hidden=inMatrix||quiet||((languageView()||operated())&&!overview()&&state.zoom===1);
  $('more').hidden=languageView()&&!overview();
  $('browse').hidden=!inMatrix&&quiet;
  surface.dataset.proposition=state.id;
  surface.dataset.scene=scene();
  surface.dataset.focus=[...selection().lens].join(' ');
  state.archive=writeFrame(state.archive,state.path,state);
  surface.dataset.address=state.path;
  surface.dataset.depth=String(state.path.length);
  surface.dataset.fractal=String(fractalView());
  $('scale').hidden=!inMatrix&&(quiet||!fractalView()&&!state.path);
  $('outer').hidden=$('scale').hidden;
  $('key').hidden=!$('outer').hidden||quiet||asks('bare');
  const plan=readingPlan();
  const net=plan.operation?plan.network:null;
  // The header always shows the root, even when the current frame is deep.
  if(!$('outer').hidden){
    const rootScope=!state.path&&plan.network?.scope;
    paintOuter(rootScope||languageScope(state.archive,''));
  }
  // Withdrawing the outer B projection also ends its paired view.
  if(state.paired&&!state.projectB)state.paired=false;
  const current=currentRelation();
  setProjection(current);
  if(inMatrix)paintMatrix(plan,net,current);
  else paintGraph(plan,net,current);
  return plan;
}

// The graph adds spatial marks to the same reading used by the matrix.
function paintGraph(plan,net,current){
  const recursive=recursiveView();
  const traced=plan.network?traceSelection():null;
  if(traced){
    traced.scope=plan.network.scope;
    traced.net=net;
    traced.links=selectedCorrespondences();
    if(traced.links){
      // Only the actual occurrences below the camera can be highlighted.
      // The top three same-slot strokes are usually unrelated to them.
      surface.dataset.tracePath=traced.links.owner.path;
      const owner=traced.links.owner.path;
      if(!addressGroups.some(group=>state.path+group.suffix===owner)){traced.masks=[];traced.slots=[]}
    }
  }
  if(!traced?.links)delete surface.dataset.tracePath;
  if(fractalView()&&state.paired&&!traced?.links?.pairs.some(pair=>pair.letter==='B'))state.paired=false;
  surface.dataset.paired=String(fractalView()&&state.paired);
  if(!$('scale').hidden)paintLocation(traced?.links);
  if(fractalView()&&state.paired){
    paintPairedWorld(traced);
    return highlightRelation(current);
  }
  // At 1.1 expose all facts without interpreting a particular path. Hovering
  // any member reveals the very same embedded subgraph used at 3.14.
  const world=state.id==='1.1'&&state.dim===-1&&!picking;
  const {w,h,cx,cy,inside}=layout(width);
  origin=[cx,cy];outline=inside;
  if(traced?.links)projectCorrespondences(traced.links);
  surface.setAttribute('viewBox','0 0 '+w+' '+h);
  surface.style.height=h+'px';
  surface.style.touchAction=state.zoom===1&&!fractalView()?'pan-y':'none';
  const coords=worldCoords.map(point=>point.map((n,k)=>inside*(n*state.zoom+(k?state.py:state.px))));
  const localized=state.focus==='area';
  const groups=[[],[],[],[]],free=silent();
  const subject=marked(),ref=nodesFor(subject),sign=nodesFor(state.sign);

  const nr=clamp(inside*.019,2.85,7.4)*Math.min(2,state.zoom**.58);
  const strokeW=clamp(inside*.0068,1.05,2.5)*Math.min(1.4,state.zoom**.3);
  // Each inscription is positioned from the same curve as its carrier.
  const shapes=[],uses=plan.contextWords&&canRead()?otherReadings():[];
  const secondary=uses.flatMap(u=>u.sign);

  const eligible=picking?new Set(candidates(subject).filter(path=>occurs(path)&&disjoint(path,subject)).flat()):null;
  let out='<defs><clipPath id="world-cut"><circle r="'+inside+'"/></clipPath></defs><g transform="translate('+cx+' '+cy+')">';
  out+='<g clip-path="url(#world-cut)">';
  if(!free)out+=wrap('space',tr('topic-logical-space'),circle(0,0,inside,bg));
  if(!free)out+=readingGround(plan,coords,inside);
  if(!free&&!net&&!recursive)triangleSets.forEach((t,i)=>{
    const active=localized&&state.a===i;
    out+=wrap('area'+i,tr('local-structure')+'　'+t.map(n=>letters[n]).join(' · '),
      '<polygon points="'+t.map(j=>coords[j]).join(' ')+'" class="tint" fill="'+(active?red:teal)+'" fill-opacity="'+(active?.12:0)+'"/>');
  });
  if(plan.picture&&plan.guides)out+=projectedShape(coords);
  // Within each layer, paint shorter shafts last so crossing paths
  // leave the smaller click targets accessible at narrow widths.
  const span=edges.map(e=>mDist(coords[e.a],coords[e.b]));
  const sharedStrokes=traced?languageInk(traced,coords,nr,plan.network.intact):'';
  if(fractalView()||languageView()||world)out+=branchTargets();
  const paintOrder=Array.from(edges.keys()).sort((i,j)=>span[j]-span[i]);
  paintOrder.forEach(i=>{
    const e=edges[i],from=coords[e.a],to=coords[e.b];
    const roleSize=edgeRole.get(i)?.level?branchRadius(nr):nr;
    const geometry=shapes[i]=curveGeometry(from,to,inside*state.zoom*e.arc,roleSize);
    // Clip the visible end at the selection ring and preserve the shaft's
    // control point. Its arrowhead must remain visible outside the ring.
    if((recursive||overview())&&edgeRole.has(i)){
      const target=vertexRole.get(e.b);
      if(traced.masks.includes(target.mask)){
        geometry.end=xy(roleSize*1.28+(target.level?2.3:3.8),delta(to,geometry.ctrl),...to);
        geometry.ang=delta(geometry.ctrl,geometry.end);
      }
    }
    if(recursive||net&&(overview()||edgeRole.get(i)?.level>0||junctionLinks.includes(i))){
      const {html,order}=depictionArrow(traced,i,geometry,roleSize);
      groups[order].push(html);return;
    }
    if(net){
      const {order,html}=wireGlyph(net,i,geometry,nr);
      groups[order].push(html);return;
    }
    const on=state.bits[i],role=plan.picture?roleOf(i):'ordinary';
    const source=role==='sign',other=role==='subject',earlier=role==='earlier';
    const brush=edgeInk(plan,i,role,strokeW,eligible,secondary.includes(i));
    const {tint,weight,opacity,priority}=brush;
    const head=Math.min(roleSize*(priority===3?2.35:1.72),mDist(from,to)*.32);
    const label=(source?signLabel():other?refLabel():earlier?tr('previous-picture-object'):tr('topic-link'))+'　'+endNames(e)+'　'+(on?tr('present'):tr('absent'));
    const glyph='<g data-emphasis="'+priority+'" data-role="'+role+'" '+identityOf(e,i)+' opacity="'+opacity+'">'+arrowGlyph(geometry,tint,weight,!on,head,true)+'</g>';
    const asPicture=source&&readingPictured()&&readingSign().includes(i)&&canRead();
    const saying=uses.find(u=>u.sign.includes(i));
    const hint=asPicture?tr('topic-thought')+'　'+pathName(readingSign())+' '+tr('depict')+' '+pathName(readingSubject()):
      saying?tr('read-proposition')+'　'+sentenceFor(saying):label;
    const action=(plan.local||state.id==='2.06')&&plan.links.has(i)&&!picking?'worldbit':'edge';
    const path=free?glyph:wrap(action+i,hint,glyph);
    groups[priority].push(path);
  });
  const prior=plan.picture&&state.chain.length?bridges(coords,nr,state.chain.at(-1)):'';
  if(traced?.links)out+='<g class="traceGround">';
  out+=sharedStrokes;
  out+=groups.slice(0,3).flat().join('')+prior;
  // A branch does not cease to exist on leaving a page about recursion.
  out+=nestedInk(traced,plan);
  if(fractalView())out+=drawCorrespondence(traced,coords,nr)+basisGuides(coords,shapes,nr);
  else if(net)out+=assignments(net,coords,shapes,nr);
  else if(plan.guides)out+=bridges(coords,nr);
  if(current.map&&current.path===state.path&&!fractalView()){
    const mask=vertexRole.get(current.v).mask;
    out+=drawCorrespondence({scope:traced?.scope||currentScope(),masks:[mask]},coords,nr,current.letter);
  }
  out+=groups[3].join('');
  if(!free&&!recursive&&!overview())out+=readingMarks(plan,coords,shapes,nr,net);
  coords.forEach(([x,y],i)=>{
    if(recursive||net&&(overview()||vertexRole.get(i)?.level>0||i===junction)){out+=depictionVertex(traced,i,x,y,vertexRole.get(i)?.level?branchRadius(nr):nr);return}
    if(net){out+=networkVertex(net,i,x,y,nr);return}
    const source=plan.picture&&sign.includes(i),other=plan.picture&&ref.includes(i);
    const {active,focus,selected,nodeSize,t,alpha}=pointInk(plan,i,source,other,nr,sign,ref);
    let glyph=circle(x,y,nodeSize<nr?nodeSize+1.2:inside<200?Math.max(5,nr+2):Math.max(9,nr+4),'transparent');
    if(active)glyph+=circle(x,y,nr+(selected?6:3.4),'none','stroke="'+t+'" stroke-width="'+(selected||focus?2.7:1.2)+'"');
    glyph+=circle(x,y,nodeSize+1,bg)+circle(x,y,nodeSize,t,'class="tint"');
    if(!free&&source&&naming()&&(!atomicReading()||sign.indexOf(i)<2)){
      // Keep the carrier's own label and display its projected name within it.
      const name=letters[ref[sign.indexOf(i)]],r=Math.max(7,nr);
      glyph+=circle(x,y,r,teal)+numText(x,y-.7,name,r*1.65,bg);
    }
    if(!free&&!asks('bare')&&(active||state.zoom>1.35)){
      const offset=letterAt(i,coords,source?'sign':other?'subject':'other',nr);
      glyph+='<g pointer-events="none">'+circle(...offset,inside<200?6:8,bg,'opacity=".95"')+numText(...offset,letters[i],inside<200?13:16,t)+'</g>';
    }
    const nameHint=source&&naming()?'　'+tr('name')+' '+letters[ref[sign.indexOf(i)]]:'';
    const member=world&&maskAt.has(i),copy=world&&vertexRole.get(i)?.level;
    glyph='<g data-vertex="'+i+'" opacity="'+alpha+'"'+(member?' data-mask="'+maskAt.get(i)+'"':'')+'>'+glyph+'</g>';
    const hint=world&&i===junction?tr('kappa-conjunction'):copy?netName(copy)+'　'+letters[i]+'　'+tr('pictorial-relation'):member?tr('object')+' '+letters[i]+'　'+tr('read-sign'):tr('object')+' '+letters[i]+nameHint;
    out+=free?glyph:wrap('node'+i,hint,glyph);
  });
  if(world){
    const [x,y]=coords[junction];
    out+='<g pointer-events="none">'+numText(x,y+nr+10,'κ',inside<213?13:16,muted)+'</g>';
  }
  if(recursive||overview()){
    out+=depictionLabels(traced,coords,shapes,nr);
    if(traced.links)out+='</g>';
    out+='</g>';
  }
  else if(net)out+=(state.zoom===1?insideLabel('all',0,-inside+(inside<213?12:24),tr('topic-world'),ink,inside<213?12:16)+lowerLabels(traced,inside):'')+'</g>';
  else out+=(plan.words?inscriptions(coords,shapes,nr,uses):'')+mapNames()+'</g>';
  if(!free){
    out+=readingBoundary(inside);
  }
  // A pin close to the circumference still takes priority over the
  // invisible hit area for the boundary. The graph itself stays clipped.
  if(traced?.links)out+='<g clip-path="url(#world-cut)">'+drawOuterCorrespondences(traced.links)+'</g>';
  surface.dataset.reading=recursive?'recursive':operated()?'logic':net?'language':world?'world':readsThought()?'picture':naming()?'phrase':'';
  surface.innerHTML=out+'</g>';
  highlightRelation(current);
  if(fractalView())return depictionCaption(traced);
  $('more').setAttribute('aria-label',tr('zoom-in'));
  $('less').disabled=state.zoom<=1;$('more').disabled=state.zoom>=4.5;
  $('fit').textContent=state.zoom===1?tr('overview'):tr('overview')+' '+Math.round(state.zoom*100)+'%';
  if(net&&!operated())return languageCaption(net);
  if(!fullFrame()||free)return readingCaption(net);
  $('legend').innerHTML=ghost('<span class="swatch obj"></span>'+refLabel(),'subject')+ghost('<span class="swatch pic"></span>'+signLabel(),'picture')+(readingPictured()?ghost('<span class="swatch rel"></span>'+tr('correspondence'),'pairs'):'');
  $('reading').hidden=!plan.words||!canRead()||!readingPictured();
  $('reading').textContent=compound()&&!atomicReading()?tr('hint-truth-conditions'):tr('hint-trace-sign');
  if(state.dim!==-1)$('legend').innerHTML=btn(tr('show-layers'),'combine');
  if(frameModified())$('legend').innerHTML+=ghost(tr('reset-level'),'reset');
  $('caption').innerHTML=controls();
}
// The reading margin identifies the actual world edges. It never stores a second world.
function controls(){
  if(atomicReading())return '';
  const primary=btn(picking?tr('cancel-selection'):tr('choose-picture'),'pick');
  return primary+btn(tr('depict-picture'),'again',pictured()&&thirdAvailable()?'':'disabled')+
    (state.chain.length?ghost(tr('go-to-previous-picture'),'earlier'):'');
}
function thirdAvailable(){
  return candidates(state.sign).some(a=>disjoint(a,state.sign)&&disjoint(a,marked())&&occurs(a));
}
// Registered expressions retain their projections while the reader moves between
// them. A carrier can also be an object of another picture. Suppress overlapping
// lines while the foreground reading or a prior quotation occupies those lines.
function otherReadings(){
  return state.others.filter(u=>occurs(u.sign)&&u.sign.every(i=>roleOf(i)==='ordinary'));
}
// Read truth from the current world, including for the earlier picture of a picture.
function holds(u){
  if(u.op==='or')return u.ref.some(i=>state.bits[i]);
  return u.op==='not'?!occurs(u.ref):occurs(u.ref);
}
// A change in notation is shared by all expressions on this page.
function sentenceFor(u){
  const form=u.ref.map(i=>written(i)).join(u.op==='and'?' ∧ ':' ∨ ');
  return (u.op==='not'?(state.infix?'¬('+form+')':'¬'+form):form)+'　'+(holds(u)?tr('true'):tr('false'));
}
// These rows expose exactly the bits drawn in the network, including broken sign links.
function bitRow(i,source,tone=source?teal:red){
  const on=state.bits[i],edge=edges[i];
  const glyph='<svg class="symbol" viewBox="0 0 25 13">'+arrowGlyph(curveGeometry([-1,6],[25,6],0,0),tone,1.9,!on,7)+'</svg>';
  return '<div class="factrow'+(state.part===i?' current':'')+'">'+ghost(letters[edge.a]+' '+glyph+' '+letters[edge.b],(source?'signpart.':'refpart.')+i)+
    '<span class="factstatus">'+(on?tr('present'):tr('absent'))+'</span>'+
    btn(on?(source?tr('dismantle'):tr('cut')):tr('rejoin'),'bit.'+i,'aria-label="'+endNames(edge)+' '+(on?(source?tr('dismantle'):tr('cut')):tr('rejoin'))+'"')+'</div>';
}
function pairButtons(){
  const from=nodesFor(readingSign()),to=nodesFor(readingSubject());
  return '<div class="row pairing">'+from.map((n,i)=>btn(letters[n]+' ↦ '+letters[to[i]],'link.'+i,'aria-pressed="'+(state.pair===i)+'" '+(readingPictured()?'':'disabled'))).join('')+'</div>';
}
function linksPanel(){
  const signName=pathName(readingSign()),subjectName=pathName(readingSubject());
  // Read one constituent without rewriting the saved compound expression.
  const atom=atomicReading(),index=mainIndex();
  const textOf=atom?{form:written(index),truth:state.bits[index]}:sentence();
  const assembled=readingPictured();
  const verdictText=atom&&assembled?boolWord(textOf.truth):verdict();
  const previous=state.chain.at(-1);
  const before=previous&&holds(previous);
  const verdictBefore=previous?(occurs(previous.sign)?before?tr('true'):tr('false'):tr('picture-broken')):'';
  const labels=previous?'<div class="earlier">'+ghost(tr('previous-picture')+'　'+pathName(previous.sign)+'　'+verdictBefore,'earlier')+'</div>':'';
  const status='<div class="linehead" role="status"><span class="studytitle">'+(assembled?esc(textOf.form):'')+'</span><span class="status">'+esc(verdictText)+'</span></div>';
  const sign='<div class="which"><span class="swatch pic"></span>'+signLabel()+'　<i>'+signName+'</i></div>'+readingSign().map(i=>bitRow(i,true)).join('');
  const ref='<div class="which"><span class="swatch obj"></span>'+refLabel()+'　<i>'+subjectName+'</i></div>'+readingSubject().map(i=>bitRow(i,false)).join('');
  const pair=assembled?'<div class="which"><span class="swatch rel"></span>'+(naming()?tr('match-names-objects'):tr('match-elements'))+'</div>'+pairButtons():'';
  const headline='<div class="statusline"><span>'+tr('world-links')+'</span><span>'+state.bits.filter(Boolean).length+' / '+state.bits.length+'</span></div>';
  const prompts=actions((atom?'':btn(tr('swap-roles'),'exchange',pictured()&&occurs(marked())?'':'disabled'))+btn(state.used?tr('remove-mapping'):tr('restore-mapping'),'use'));
  const changeReading=compound()?btn(state.line==='and'?tr('read-or'):tr('read-and'),'other'):btn(state.line==='not'?tr('affirm'):tr('negate'),'mirror');
  const mark=!assembled?'':readsThought()?actions(changeReading):
    ['4','3.12','3.1432','3.341','4.24'].includes(state.id)?actions(btn(tr('change-notation'),'notation')+btn(tr('topic-projection'),'go.3.12')):'';
  return headline+status+labels+mark+sign+pair+ref+prompts;
}
// The closure and its reading apparatus share the same objects as the world.
/*LANGUAGE*/
/*RECURSION*/
state.lang=freshLanguage(state.e,state.q);
function adoptUse(i){
  const next=otherReadings().find(u=>u.sign.includes(i));
  if(!next)return;
  remember();
  // Preserve the current expression as one of the other readable utterances.
  // This exchanges attention, without changing a single fact or inventing a new use.
  const current={sign:state.sign.slice(),ref:marked(),op:state.line==='q'?'p':state.line};
  const rest=state.others.filter(u=>u!==next&&!u.sign.some(s=>current.sign.includes(s)));
  state.others=state.used?[current,...rest].slice(0,4):rest;
  state.e=next.ref[0];state.q=next.ref[1]??-1;state.n=pEdge().a;
  state.used=true;state.chain=[];selectLine(next.op);bindSign(next.sign);
  bindReadingBasis();show('3.12',null,false);
}
// Follow a corresponding pair without changing either configuration.
function tracePair(i){
  if(!readingPictured()||!state.sign.length)return;
  remember();state.part=-1;state.pair=state.pair===i?-1:i;
  show('2.1514',['pairOnly'],false);
}
function enterPicture(i=-1){
  remember();state.pair=-1;state.part=i;
  state.pin=factAddress(state.path,i>=0?i:state.sign[0]);show('2.141',null,false);
}
function enterSubject(i=-1){
  remember();state.pair=-1;
  const link=i>=0?i:readingSubject().find(k=>!state.bits[k])??mainIndex();
  state.part=link;state.pin=factAddress(state.path,link);
  show(state.bits[link]?'2.01':'2.06',null,false);
}
// Selecting an element keeps the other chain in place and traces just its counterpart.
function enterElement(n){
  const sign=nodesFor(state.sign).indexOf(n),ref=nodesFor(marked()).indexOf(n);
  if(sign===-1&&ref===-1)return show('2.02',['node',n]);
  remember();state.part=-1;state.pair=pictured()?Math.max(sign,ref):-1;
  show(sign!==-1&&pictured()?'2.13':'2.02',['element',n],false);
}

function mDist(a,b){return Math.hypot(a[0]-b[0],a[1]-b[1])}
const actions=inner=>'<div class="actionrow">'+inner+'</div>';
/*READING*/
/*MATRIX*/

// Curated links are different from the author's numbered sequence.
function passage(id,short=false){
  const b=book[id];
  return '<a class="passage" href="#p-'+id+'" data-do="go.'+id+'"><span class="ref">'+id+'</span><span class="sample">'+esc(short?tr(b.topic[1]):b.reading)+'</span><span class="jump">↗</span></a>';
}
// Deduplicate the editorial parallels and the references for this type of selection.
function connections(){
  const b=selection();
  const anchors=fullFrame()?['2.1','2.1514','2.222','2.223','3.01','4.01','4.25','5.511','6.13']:state.focus==='node'?['2.02','2.0141','3.203','3.22','5.53']:state.focus==='edge'?['2','2.01','1.21','2.1514','3.144','4.21','4.25','5','6']:state.focus==='area'?['2.032','2.034','2.14','2.15','3.21','4.04']:['1.1','2.04','5.511','5.6','6.341','6.45','7'];
  const trail={
    '2.141':['2.14','2.1514','3.14','2.1513','2.222','3','3.12','4','4.001'],
    '2.1514':['2.13','2.1513','3.12','2.141','3.21','4'],
    '3.12':['3.14','2.1514','3.5','3.11','4','4.001'],
    '3.14':['2.141','3.12','4.44','4.442','3.1432','3.5','4','4.001'],
    '3':['3.5','4','3.1','3.12','3.02','2.141','4.001'],
    '4':['3.12','3.5','4.001','4.01','4.022','4.024'],
    '4.001':['3.12','3.14','4.51','2.1514','2.141','3.332','5','4.52'],
    '4.51':['4.001','5','6','4.52']
  }[b.id];
  const list=[...new Set(recursiveView()?['4.001','3.12','2.141','3.14','2.222','2.1513','2.1514','2.1515','3.332']:trail||[...(state.id===b.key?[]:[b.key]),...b.topic[2],...anchors])].filter(k=>k!==b.id);
  return list;
}
// Show cross-references in the textual apparatus only.
function through(){
  const list=connections();
  return '<div class="relation"><span class="kicker">'+tr('cross-references')+'</span><span class="thin"></span></div>'+list.slice(0,3).map(id=>passage(id)).join('')+actions(list.slice(3).map(goButton).join(''));
}
// Thematic routes are editorial. The decimal order is kept separately.
const routes=[
 ['object',['object','potential','name','quant','identity']],
 ['topic-link',['joint','edge','possible']],
 ['local-structure',['structure','picture','match','form','show']],
 ['whole',['whole','facts','pieces']],
 ['topic-logical-space',['space','law','grid']],
 ['limit',['boundary','subject','clarify','value','question','ladder']],
 ['topic-silence',['silence']],
 ['topic-thought',['thought','projection']],
 ['topic-proposition',['sign','sentence','compare','element','syntax']],
 ['topic-language',['language','negation','iterate','function','operate','infer','nor','general','independent','probability','possibilities','taut','math']]
];
const via=key=>routes.findIndex(([,modes])=>modes.includes(topics[key][0]));
const grouped=routes.map((_,i)=>Object.keys(topics).filter(key=>via(key)===i).sort((a,b)=>book[a].i-book[b].i));
const routePanel=index=>grouped[index].map(key=>{
  const keysHere=indexByTopic[key];
  const title='<span class="ref">'+key+'</span>　'+tr(topics[key][1]);
  return keysHere.length===1?passage(key,true):'<details><summary>'+title+'　·　'+keysHere.length+'</summary>'+keysHere.map(k=>passage(k)).join('')+'</details>';
}).join('');
let previousRoute=-1;
// Provide a text route from this part of the world to every associated passage.
function indexForPlace(){
  const index=state.focus==='area'?2:state.focus==='edge'&&['joint','edge','possible','structure'].includes(kind())?1:via(selection().key);
  if(index===previousRoute)return;
  previousRoute=index;
  $('nearbylabel').textContent=tr('read-from',tr(routes[index][0]))+'　·　'+tr('propositions-count',grouped[index].reduce((sum,key)=>sum+indexByTopic[key].length,0));
  $('related').innerHTML=routePanel(index);
}
// Keep the decimal hierarchy separate from thematic cross-references.
function outlineReader(){
  const entry=selection(),parents=[];let a=entry;
  while(a.parent){parents.unshift(a.parent);a=book[a.parent]}
  const recent=indexByTopic[entry.key].filter(k=>k!==entry.id&&!entry.children.includes(k)&&!parents.includes(k));
  const joinPath=parents.map(goButton).join('<span>›</span>');
  $('branchlabel').textContent=tr('numbering')+(entry.children.length?' · '+tr('subpropositions-count',entry.children.length):'');
  $('children').innerHTML='<div class="row trail">'+joinPath+(parents.length?' › ':'')+'<span class="needle">'+entry.id+'</span></div>'+entry.children.map(k=>passage(k)).join('')+(recent.length?'<div class="tiny">'+tr('same-topic')+'</div>'+actions(recent.map(goButton).join('')):'');
}
// Non-spatial access to every click target, including the small inner faces.
function buildPlaceMenu(){
  const group=(label,keys)=>'<optgroup label="'+label+'">'+keys.map(([id,name])=>'<option value="'+id+'">'+name+'</option>').join('')+'</optgroup>';
  $('place').innerHTML='<option value="">'+tr('read-by-location')+'</option>'+
    group(tr('overview'),[['all',tr('whole')],['space',tr('topic-logical-space')],['boundary',tr('limit')],['outside',tr('topic-silence')]])+
    group(tr('expression'),[['depiction',tr('two-depictions')],['picture',tr('topic-picture')],['subject',tr('situation-pictured')],['thought',tr('topic-thought')],['proposition',tr('topic-proposition')],['language',tr('all-propositions')],['project',tr('topic-projection')]])+
    group(tr('read-together'),[['pictureTerm1',tr('proposition-a')],['pictureTerm2',tr('proposition-b')],['pictureTerm3','κ　A ∧ B']])+
    group(tr('topic-propositional-sign'),Array.from(vertexOf,([m,v])=>['mark'+m,letters[v]+'　'+maskNames[m]]))+
    group(tr('object'),letters.map((letter,i)=>['node'+i,letter]))+
    group(tr('topic-link'),edges.map((e,i)=>['edge'+i,endNames(e)]))+
    group(tr('local-structure'),triangleSets.map((t,i)=>['area'+i,t.map(n=>letters[n]).join(' · ')]));
}
// Refresh the shared map, localized reading, controls and navigation together.
function render(){
  const b=selection();
  ensureSign();
  const plan=paintMap();
  $('choice').hidden=!picking;
  $('choice').textContent=tr('hint-depict-segment');
  $('back').disabled=!stack.length;
  updatePager(b);
  const original=locale==='de';
  const long=b.reading.length>(eastAsian()?56:100)?' long':'';
  const quote=original?'<div class="orig primary'+long+'">'+b.de+'</div>':esc(b.reading);
  $('text').innerHTML=original?quote:'<div class="quote'+long+'">'+quote+'</div>';
  $('study').innerHTML=study(plan);
  $('mobile').innerHTML=quote;
  if($('place').options.length===0)buildPlaceMenu();
  $('place').value='';
  $('through').innerHTML=through();
  $('de').hidden=original;
  $('original').innerHTML=original?'':b.de;
  outlineReader();indexForPlace();
  $('count').textContent=(b.i<9?'00':b.i<99?'0':'')+(b.i+1)+' / 526　·　'+(locale==='zh'&&b.i<9?tr('supplied-translation'):tr('abridged-translation'));
}
// The index is a secondary entry into the same world. Exact numeric matches always come first.
function renderIndex(){
  const query=fold($('input').value.trim()).replace(/^§\s*/,'');
  const numeric=/^[1-7][.\d]*$/.test(query);
  const found=ids.filter((id,i)=>(!filter||+id[0]===filter)&&(!query||(numeric?id.startsWith(query):search[i].includes(query))));
  const per=8,max=Math.max(1,Math.ceil(found.length/per));page=clamp(page,0,max-1);
  $('filters').innerHTML=btn(tr('all'),'group0','aria-pressed="'+(!filter)+'"')+chapters().map(ch=>btn(ch.id+' '+ch.name,'group'+ch.id,'aria-pressed="'+(filter===+ch.id)+'"')).join('');
  $('results').innerHTML='<div class="matches">'+found.slice(page*per,page*per+per).map(k=>passage(k)).join('')+'</div><div class="linehead"><span class="tiny">'+(found.length?tr('propositions-count',found.length)+'　'+(page+1)+' / '+max:tr('no-matches'))+'</span><div class="row">'+ghost(tr('previous'),'prevPage',page?'':'disabled')+ghost(tr('next'),'nextPage',page<max-1?'':'disabled')+'</div></div>';
}
// Editing a link changes its existence once, for every use in every depiction.
function editBit(i){
  if(!edges[i])return;
  remember();state.part=i;state.pin=factAddress(state.path,i);
  if(fractalView()&&(edgeRole.has(i)||junctionLinks.includes(i))){
    inspectStroke(i,false);
    const role=edgeRole.get(i);
    if(role){state.traceSlot=role.slot;state.traceMask=-1}
  }
  state.bits[i]=!state.bits[i];
  render();save();
}
// Both sides remain ordinary facts that can be used in a further depiction.
function giveFocus(i){
  if(picking)return chooseSign(i);
  if(fullFrame()){
    if(state.sign.includes(i))return enterPicture(i);
    if(marked().includes(i))return enterSubject(i);
    if(state.chain.length&&state.chain.at(-1).ref.includes(i))return returnToPicture();
  }
  remember();state.used=true;state.chain=[];selectLine('p');state.q=-1;
  state.e=i;state.n=pEdge().a;bindSign(choices([i])[0]);state.part=i;
  show(state.bits[i]?'2.01':'2.06',['edge',i],false);
}
// Route all SVG selections, including clicks within the smaller diagrams.
function hitMap(hit,ev){
  if(!hit)return;
  if(hit.startsWith('pairPath:'))return followPair(hit.slice(9));
  if(hit.startsWith('pairWire:')){
    const [,path,id]=hit.split(':');
    return focusPair(path,Number(id));
  }
  if(hit.startsWith('occurrence:'))return editCorrespondence(hit.slice(11));
  if(hit.startsWith('visitStroke:'))return visitCorrespondence(hit.slice(12));
  if(hit.startsWith('focusGroup:'))return visitPath(hit.slice(11));
  if(hit==='space'&&fractalView()&&state.traceOpen){
    if(state.paired)return visitPath('');
    state.traceOpen=false;render();save();return;
  }
  const digit=+(hit.match(/\d+$/)||[-1])[0];
  if(hit.startsWith('pictureTerm'))return selectPicture(digit);
  if(hit==='zoomA'||hit==='zoomB')return stepInto(hit.slice(-1));
  if(hit==='depiction')return show('2.1514');
  if(hit.startsWith('depEdge'))return traceArrow(digit);
  if(hit.startsWith('depNode'))return traceObject(digit);
  if(hit==='thought')return show('3');
  if(hit==='proposition')return show('4');
  if(hit==='language')return show('4.001');
  if(hit==='project')return show('3.12');
  if(hit==='picture')return enterPicture();
  if(hit==='subject')return enterSubject();
  if(hit.startsWith('pairing'))return tracePair(digit);
  if(hit.startsWith('utter'))return adoptUse(digit);
  if(hit.startsWith('mark'))return enterMark(digit);
  if(hit.startsWith('site'))return operated()?enterMark(digit):selectSentence(idFor(digit,state.lang.basis));
  if(hit.startsWith('worldbit')){
    // The two inputs to κ participate in the same outer comparisons as
    // the other 24 positions. Inspect first, then toggle a marked stroke.
    if(fractalView()&&junctionLinks.includes(digit)&&!pending){
      remember();
      inspectStroke(digit,true);
      render();save();return;
    }
    return editBit(digit);
  }
  if(hit==='connective')return show('4.001',['connective']);
  if(hit.startsWith('inscription'))return show('4');
  if(picking&&hit.startsWith('edge'))return chooseSign(digit);
  if(hit.startsWith('node')){
    if(surface.dataset.reading==='world'&&digit===junction&&surface.contains(ev.target))return selectPicture(3);
    if(surface.dataset.reading==='world'&&surface.contains(ev.target)&&vertexRole.get(digit)?.level>0){
      return traceObject(digit);
    }
    if(surface.dataset.reading==='world'&&surface.contains(ev.target)&&maskAt.has(digit)){
      return enterMark(maskAt.get(digit));
    }
    return fullFrame()?enterElement(digit):show('2.02',['node',digit]);
  }
  if(hit.startsWith('area'))return show('2.032',['area',digit]);
  if(hit.startsWith('edge')){
    if(ev?.target===$('place'))return show(state.bits[digit]?'2.01':'2.06',['edge',digit]);
    if(surface.dataset.reading==='world'&&surface.contains(ev.target)&&edgeRole.get(digit)?.level>0)return traceArrow(digit);
    if(fullFrame()&&surface.contains(ev.target)&&canRead()&&pictured()&&state.sign.includes(digit)){
      remember();state.pin=factAddress(state.path,digit);state.part=digit;
      return show('3',null,false);
    }
    if(fullFrame()&&asks('context')&&surface.contains(ev.target)&&canRead()&&otherReadings().some(u=>u.sign.includes(digit)))return adoptUse(digit);
    return giveFocus(digit);
  }
  if(hit.startsWith('layer')){
    remember();state.dim=state.dim===digit?-1:digit;
    render();save();return;
  }
  const id={boundary:'5.6',outside:'7',all:'1.1',space:'1.13',mesh:kind()==='space'?'3.4':'6.341'}[hit];
  if(id)show(id);
}
// Display either the editorial note and sources or the original front matter.
function extra(which,scroll=true){
  const extra=$('extra');
  if(extra.dataset.which===which&&!extra.hidden){extra.hidden=true;return}
  extra.dataset.which=which;extra.hidden=false;
  extra.innerHTML=which==='edition'?editionNote():preface();
  extra.innerHTML+=btn(tr('close'),'hideExtra');
  if(scroll)extra.scrollIntoView({block:'nearest'});
}
// Handle semantic controls shared by the index, reading spread and graph.
function action(key){
  if(handleViewAction(key)||handleScaleAction(key))return;
  if(key==='traceMark')return openDepictions();
  if(key==='projectA'||key==='projectB'){
    remember();pending='';state[key]=!state[key];render();save();return;
  }
  if(key==='allPairs'){remember();state.allPairs=!state.allPairs;render();save();return}
  if(key.startsWith('mark.'))return enterMark(+key.slice(5));
  if(key.startsWith('object.'))return show('2.02',['element',+key.slice(7)]);
  if(key==='labels'){state.labels=!state.labels;render();save();return}
  if(key==='quoteMark')return quoteMark();
  if(key.startsWith('term.'))return selectSentence(+key.slice(5));
  if(key.startsWith('refer.'))return followAssertion(+key.slice(6));
  if(key==='norOne')return joinSentences(state.lang.focus);
  if(key==='norTwo'){pending=pending==='join'?'':'join';render();return}
  if(key.startsWith('go.'))return show(key.slice(3));
  if(key.startsWith('bit.'))return editBit(+key.slice(4));
  if(key.startsWith('link.'))return tracePair(+key.slice(5));
  if(key.startsWith('signpart.'))return enterPicture(+key.slice(9));
  if(key.startsWith('refpart.')){
    const i=+key.slice(8);
    return fullFrame()?enterSubject(i):show(state.bits[i]?'2.01':'2.06',['edge',i]);
  }
  if(key.startsWith('layer.'))return hitMap('layer'+key.slice(6));
  if(key.startsWith('group')){filter=+key.slice(5);page=0;renderIndex();return}
  switch(key){
    case 'find':case 'close':{
      const visible=key==='find'&&$('index').hidden;
      $('index').hidden=!visible;$('find').setAttribute('aria-expanded',String(visible));
      if(visible){renderIndex();$('input').focus();$('input').select()}return;
    }
    case 'nextPage':case 'prevPage':page+=key==='nextPage'?1:-1;renderIndex();return;
    case 'back':if(pending){pending='';render();return}if(picking){picking=false;render();return}if(stack.length){const view=state.view;state=stack.pop();state.view=view;render();save()}return;
    case 'next':case 'prev':return turnPage(key==='next'?1:-1);
    case 'more':case 'less':changeZoom(state.zoom*(key==='more'?1.42:1/1.42));return;
    case 'fit':changeZoom(1);return;
    case 'switch':return editBit(operated()?state.lang.basis[0]:state.e);
    case 'second':return editBit(operated()?state.lang.basis[1]:qIndex());
    case 'preface':case 'edition':return extra(key);
    case 'hideExtra':$('extra').hidden=true;return;
    case 'picture':return enterPicture();
    case 'subject':return enterSubject();
    case 'pairs':return show('2.1514',['pairOnly']);
    case 'exchange':return exchange();
    case 'again':return depictAgain();
    case 'earlier':return returnToPicture();
    case 'use':return toggleUse();
    case 'pick':picking=!picking;state.dim=-1;render();return;
    case 'reset':{
      remember();Object.assign(state,defaultFrame(state.archive,state.path));
      break;
    }
    case 'squares':case 'triangles':remember();state.grid=key==='triangles'?1:0;break;
    case 'ladder':remember();state.free=!state.free;break;
    case 'combine':remember();state.dim=-1;break;
    case 'opposite':remember();state.inverse=!state.inverse;break;
    case 'mirror':
      remember();
      if(state.line==='q'){state.e=qIndex();state.n=pEdge().a}
      selectLine(state.line==='not'?'p':'not');syncConnective();break;
    case 'notation':remember();state.infix=!state.infix;break;
    case 'other':remember();selectLine(state.line==='and'?'or':'and');syncConnective();break;
    case 'negate':remember();state.op=Math.min(99,state.op+1);break;
    case 'repeatStart':remember();state.op=0;break;
    default:return;
  }
  render();save();
}
let drag=null,suppress=false;
// Preview the proposition number and its opening words without selecting it.
function hover(ev){
  const el=ev.target.closest('[data-hit]'),h=$('hint');
  if(!el||ev.pointerType==='touch'||state.free){h.hidden=true;return}
  const msg=el.getAttribute('aria-label');
  const rect=surface.getBoundingClientRect();
  h.textContent=msg;h.hidden=false;
  h.style.left=clamp(ev.clientX-rect.left+13,0,rect.width-h.offsetWidth)+'px';
  h.style.top=clamp(ev.clientY-rect.top-h.offsetHeight-15,0,rect.height-h.offsetHeight)+'px';
}
function overWorld(ev){
  const r=surface.getBoundingClientRect();
  return Math.hypot(ev.clientX-r.left-origin[0],ev.clientY-r.top-origin[1])<outline;
}
surface.addEventListener('pointerdown',ev=>{
  suppress=false;
  if(fractalView()&&touchBegin(ev))return;
  if(languageView())return beginConnection(ev);
  if(fractalView())return;
  if(state.zoom===1||ev.button!==0||!overWorld(ev))return;
  drag={id:ev.pointerId,x:ev.clientX,y:ev.clientY,px:state.px,py:state.py};
});
surface.addEventListener('pointermove',ev=>{
  if(touchMove(ev))return;
  if(connection)return moveConnection(ev);
  if(!drag){hover(ev);return}
  const x=ev.clientX-drag.x,y=ev.clientY-drag.y;
  if(Math.hypot(x,y)<4&&!suppress)return;
  suppress=true;
  if(!surface.hasPointerCapture(ev.pointerId))surface.setPointerCapture(ev.pointerId);
  state.px=drag.px+x/outline;state.py=drag.py+y/outline;limitPan();paintMap();
});
function stopDrag(ev){if(touchEnd(ev))return;if(connection)endConnection(ev);if(drag){drag=null;save()}}
surface.addEventListener('pointerup',stopDrag);
surface.addEventListener('pointerleave',ev=>{$('hint').hidden=true;if(!suppress)stopDrag(ev)});
surface.addEventListener('pointercancel',stopDrag);
surface.addEventListener('wheel',ev=>{
  if(fractalView())return wheelBranch(ev);
  if(languageView()||surface.dataset.reading==='world'){
    const [x,y]=branchPoint(ev.clientX,ev.clientY);
    if(ev.deltaY<0&&y>-.16&&Math.hypot(x,y)<.96&&Math.abs(x)>.075){
      ev.preventDefault();stepInto(x<0?'A':'B');return;
    }
  }
  if(!ev.ctrlKey&&!ev.altKey)return;
  const r=surface.getBoundingClientRect(),x=ev.clientX-r.left-origin[0],y=ev.clientY-r.top-origin[1];
  if(Math.hypot(x,y)>outline||(!ev.ctrlKey&&Math.abs(ev.deltaY)<.1))return;
  if((state.zoom===1&&ev.deltaY>0)||(state.zoom===4.5&&ev.deltaY<0))return;
  ev.preventDefault();changeZoom(state.zoom*Math.exp(-clamp(ev.deltaY,-100,100)*.004),[x/outline,y/outline]);
},{passive:false});
root.addEventListener('click',ev=>{
  const a=ev.target.closest('[data-do]'),h=ev.target.closest('[data-hit]');
  if(h?.closest('.outerTrace,.pairedWorld'))ev.preventDefault();
  if(a){ev.preventDefault();action(a.dataset.do);return}
  if(h&&(!suppress||!surface.contains(h)))hitMap(h.dataset.hit,ev);
  suppress=false;
});
$('place').addEventListener('change',ev=>{if(ev.target.value)hitMap(ev.target.value,ev)});
$('input').addEventListener('input',()=>{filter=0;page=0;renderIndex()});
$('input').addEventListener('keydown',ev=>{
  if(ev.key==='Enter'){const first=$('results').querySelector('.passage');if(first){ev.preventDefault();first.click()}}
});
window.addEventListener('keydown',ev=>{
  // Native menu navigation, including Escape, must not change the reading.
  if(ev.metaKey||ev.ctrlKey||ev.altKey||ev.target===$('locale'))return;
  if(matrixKey(ev))return;
  const stroke=ev.target.closest?.('[data-correspondence]');
  if(stroke&&ev.key===' '){
    ev.preventDefault();
    if(!ev.repeat)editCorrespondence(stroke.dataset.hit.slice(11));
    return;
  }
  if(ev.key==='Escape'&&$('index').hidden&&$('extra').hidden&&!pending&&fractalView()&&state.traceOpen){
    if(state.paired)return visitPath('');
    state.traceOpen=false;render();save();return;
  }
  if(ev.key==='Escape'){if(!$('index').hidden)action('close');else if(!$('extra').hidden)action('hideExtra');else if(state.free)action('ladder');else action('back');return}
  if(ev.isComposing||ev.target.matches('input,textarea,select,[contenteditable]'))return;
  if(fractalView()&&['a','b','0','='].includes(ev.key.toLowerCase())){
    ev.preventDefault();
    if(ev.key==='0')return visitPath('');
    return stepInto(ev.key==='='?state.toward:ev.key.toUpperCase());
  }
  const key={'/':'find','ArrowLeft':'prev','ArrowRight':'next','+':'more','-':'less'}[ev.key];
  if(key){ev.preventDefault();action(key)}
});
// Horizontal strokes are confined to text. The map keeps its own touch
// gestures, including panning, drawing a connection and pinch zoom.
let swipe=null;
root.addEventListener('pointerdown',ev=>{
  if(!ev.isPrimary){swipe=null;return}
  swipe=ev.pointerType==='touch'&&ev.target.closest('#wmobile,#wtext,#wtopic')?
    {x:ev.clientX,y:ev.clientY,id:ev.pointerId}:null;
});
root.addEventListener('pointercancel',()=>{swipe=null});
root.addEventListener('pointerup',ev=>{
  const start=swipe;swipe=null;
  if(!start||start.id!==ev.pointerId||window.getSelection()?.toString())return;
  const dx=ev.clientX-start.x,dy=ev.clientY-start.y;
  if(Math.abs(dx)>Math.max(45,Math.abs(dy)*2))turnPage(dx<0?1:-1);
});
// Resize the ink without choosing a new set of inscriptions.
const resize=new ResizeObserver(()=>{
  if(Math.round(surface.parentElement.clientWidth)!==width)paintMap();
});
resize.observe(surface.parentElement);
// An embedded reading may open on a single broken wire. Never replace
// a saved position, write a snapshot on load, or alter the offline book.
function openReading(){
  try{
    if(restore(window.openai?.widgetState||JSON.parse(localStorage.getItem('tlp-1922-locus')||'null')))return;
  }catch{}
  // Optional embedded starting position. The offline edition has no
  // such attributes and always uses its own bookmark or the first page.
  if(root.dataset.startReading){
    const {chapter,...position}=JSON.parse(root.dataset.startReading);
    if(ids.includes(chapter))state.id=chapter;
    if(restoreMatrixReading(position))return;
  }
  const gap=/^([AB]+)@([0-9]+)$/.exec(root.dataset.startGap);
  if(!gap)return;
  const id=Number(gap[2]),slot=wires.indexOf(id);
  if(slot<0)return;
  state.id='4.001';state.traceSlot=slot;
  locateFrame(gap[1]);
  state.bits[id]=false;
  // A worked position can start with a global gap and a finite number
  // of restorations. Read these through the same projection rules.
  if(root.dataset.startOn){
    state.archive=setEverywhere(state.archive,state.path,id,false);
    for(const path of root.dataset.startOn.split(','))state.archive=flipOccurrence(state.archive,path,id);
    Object.assign(state,frameAt(state.archive,state.path));
    inspectStroke(id,true);
    state.paired=root.dataset.startPaired==='true';
  }
}
applyLocale();
$('locale').value=localeChoice;
$('locale').addEventListener('change',ev=>chooseLocale(ev.target.value));
window.addEventListener('languagechange',changeLocale);
openReading();
// Applying a host snapshot must not write a new preference or bookmark.
window.addEventListener('openai:set_globals',ev=>{
  const saved=ev.detail?.globals?.widgetState;
  if(!saved)return;
  restore(saved);
  localeChoice=embeddedLocale(saved);
  if(!changeLocale())render();
});
// A plain chapter link preserves the reading position. A branch suffix
// such as #p-4.001/AAAAA opens that exact place in the saved graph.
function followBookLink(){
  const link=/^#p-([0-9.]+)(?:\/([AB]+))?$/.exec(location.hash);
  if(!link||!ids.includes(link[1]))return false;
  const [,id,path]=link;
  if(path&&path!==state.path){
    state.traceMask=-1;
    state.traceSlot=wires.indexOf(31); // k → l, the default correspondence.
    state.orbitEdge=31;
    state.traceOpen=false;
    locateFrame(path,true);
    const selected=relationAt(state.pin);
    if(selected)alignTrace(selected);
  }
  if(state.id!==id)show(id,null,false);else render();
  return true;
}
window.addEventListener('hashchange',followBookLink);
if(!followBookLink())render();
