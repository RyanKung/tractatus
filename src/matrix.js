/**
 * The matrix and the network are alternative projections of the reader.
 * A pinned relation belongs to an absolute frame. A chapter's initial
 * point of interest is computed only when the reader hasn't chosen one.
 * A projection guide (mapA:v / mapB:v) never owns an occurrence bit.
 */
const matrixPaper=$('matrixMap');
let matrix=null; // Screen coordinates, valid only until the next paint.

/** Parse canonical addresses from saved readings, including the root "@n". */
function relationAt(key){
  if(typeof key!=='string')return null;
  const match=/^([AB]*)@(?:(\d+)|map([AB]):(\d+))$/.exec(key);
  if(!match)return null;
  const [,path,index,letter,point]=match;
  if(letter){
    const v=Number(point);
    if(vertexRole.get(v)?.level!==0)return null;
    return {key,path,id:'map'+letter+':'+v,map:true,letter,v};
  }
  const id=Number(index);
  return addressGroups[0].links.has(id)?{key:path+'@'+id,path,id}:null;
}

/** Recover selections in older saved books without changing their formula. */
function currentRelation(){
  const pinned=relationAt(state.pin);
  if(pinned)return pinned;
  if(fractalView()&&state.traceOpen&&hasAtom(state.orbitEdge)){
    return relationAt(state.tracePath+'@'+strokeOwner('',state.orbitEdge).id);
  }
  let i=localIndex();
  if(fractalView())i=junctionLinks.includes(state.orbitEdge)?state.orbitEdge:wires[state.traceSlot];
  else if(hasAtom(state.part))i=state.part;
  else if(languageView()||operated())i=hasAtom(state.lang.focus)?state.lang.focus:state.lang.basis[0];
  else if(fullFrame())i=asks('sign')?readingSign()[0]:mainIndex();
  return relationAt(factAddress(state.path,i));
}

/** A child alias points to a stroke with its own id in the smaller copy. */
function frameAlias(rel){
  if(rel.map)return;
  return addressGroups.find(g=>state.path+g.suffix===rel.path)?.links.get(rel.id);
}

/** Keep the selected address readable even when zoom hides a distant copy. */
function relationLabel(rel){
  const name=rel.map?rel.letter+'·'+letters[rel.v]+' ↦ '+(rel.letter==='B'?'A·':'')+letters[rel.v]:shortFact(rel.id);
  return (rel.path?compactPath(rel.path)+'　':'')+name;
}

/** Update the common controls without changing the history or the camera. */
function setProjection(rel){
  const active=state.view==='matrix';
  root.dataset.view=state.view;
  root.dataset.address=state.path;
  root.dataset.selected=rel.key;
  $('networkView').setAttribute('aria-pressed',String(!active));
  $('matrixView').setAttribute('aria-pressed',String(active));
  const display=relationLabel(rel);
  $('relation').textContent=display;
  const full=display.replace(compactPath(rel.path),rel.path);
  const label=tr('selected-link',full);
  $('relation').dataset.tooltip=label;
  if($('announce').textContent!==label)$('announce').textContent=label;
  $('matrix').hidden=!active;
  surface.toggleAttribute('hidden',active);
  if(active){
    if(surface.firstChild)surface.replaceChildren();
    delete surface.dataset.reading;
  }else if(matrix){
    matrix=null;
    matrixPaper.replaceChildren();
  }
}

/** Preserve the existing drawing's edge, hit area and solid/dashed style. */
function highlightRelation(rel){
  if(!state.pin)return;
  if(rel.map){
    const level=rel.letter==='A'?1:2;
    const v=depictions[level].vertices.get(vertexRole.get(rel.v).mask);
    surface.querySelector('[data-projects="'+v+'"]')?.setAttribute('data-current','true');
    return;
  }
  for(const el of surface.querySelectorAll('[data-address="'+rel.key+'"],[data-physical-stroke="'+rel.key+'"]')){
    el.setAttribute('data-current','true');
  }
}

/** Resolve the same reading instructions as the graph, including constructions
 * of signs, truth operations, the local subject and its possible neighbours. */
function matrixEmphasis(plan,net){
  if(silent())return new Set();
  if(picking)return new Set(candidates(marked()).filter(p=>occurs(p)&&disjoint(p,marked())).flat());
  if(fractalView())return new Set(traceSelection().slots.flatMap(k=>depictions.map(d=>d.links[k])));
  if(net)return new Set([...net.basis,...net.path,...(net.light?.near||[])]);
  if(plan.picture)return new Set([...readingSubject(),...readingSign()]);
  if(plan.local||state.id==='2.06')return asks('object')?plan.incident:plan.links;
  if(state.dim!==-1)return new Set(edges.flatMap((e,i)=>e.layer===state.dim?[i]:[]));
  if(asks('gaps')||asks('facts'))return new Set(state.bits.flatMap((on,i)=>(on?asks('facts'):asks('gaps'))?[i]:[]));
  return new Set();
}

/** Reuse the passage's subjects, signs, object and dimensions. Only ink
 * changes between readings. The adjacency matrix itself stays intact. */
function matrixReading(plan){
  const colors=new Map();
  if(plan.picture){
    for(const i of readingSubject())colors.set(i,red);
    for(const i of readingSign())colors.set(i,teal);
  }else if(asks('layers')||state.dim!==-1){
    edges.forEach((edge,i)=>colors.set(i,tones[edge.layer]));
  }else if(asks('facts')||asks('gaps')){
    state.bits.forEach((on,i)=>colors.set(i,on?teal:red));
  }
  const mesh=asks('grid')||asks('triangles');
  return {colors,quiet:silent(),object:plan.local&&asks('object')?plan.center:null,
    mesh,triangular:mesh&&!!state.grid,boundary:asks('boundary')};
}

/** Hover labels and keyboard choices describe the same physical relation. */
function matrixLabel(mark){
  if(matrix.pair&&!mark.map)return relationLabel(mark);
  const {pointName}=matrix.plot;
  return pointName(mark.from)+(mark.map?' ↦ ':' → ')+pointName(mark.to);
}

/** The hit target and the arrow always use the same pair of matrix bands. */
function matrixPreview({hit,child='',target='',row,col}={}){
  const {chosen,plot}=matrix;
  const preview=hit||(matrix.pair||!child&&!(row&&col)&&(!silent()||state.pin)?chosen:null);
  plot.trace(preview,child,row,col);
  const label=$('relation');
  if(target)label.textContent=compactPath('A'+target.slice(1))+' ↤ '+compactPath('B'+target.slice(1));
  else if(!hit&&!child&&(matrix.pair||!(row&&col)))label.textContent=relationLabel(matrix.rel);
  else if(hit){
    const status=hit.map?tr('correspondence'):hit.on?tr('present'):tr('absent');
    label.textContent=matrixLabel(hit)+'　'+status;
  }else label.textContent=child?(child==='A'?tr('zoom-a'):tr('zoom-b')):tr('no-link');
}

/** Dropdown access to the same cells makes the smallest links touchable.
 * Entries retain the canonical key, including when a child is a local alias. */
function matrixOptions(){
  const {pair,plot,items,chosen,rel}=matrix;
  const select=$('matrixChoice');
  $('matrixLens').hidden=!!pair;
  $('matrixEdit').disabled=!chosen||!!chosen.map;
  $('matrixEdit').textContent=rel.map?tr('correspondence'):chosen?.on?tr('cut'):tr('rejoin');
  // Paired items retain their absolute address, even for short paths A and B.
  const names=pair?plot.foci.map(compactPath):[tr('level-links'),'A','B',tr('point-correspondence')];
  const groups=names.map(name=>{
    const group=document.createElement('optgroup');
    group.label=name;
    return group;
  });
  for(const [key,f] of items){
    const group=pair?plot.foci.indexOf(f.path):f.map?3:!f.depth?0:f.path.at(-1)==='A'?1:2;
    const status=f.map?'':'　'+(f.on?tr('present'):tr('absent'));
    groups[group].append(new Option(matrixLabel(f)+status,key));
  }
  select.replaceChildren(...groups.filter(g=>g.childElementCount));
  if(!chosen)select.prepend(new Option(relationLabel(rel)+'　'+tr('unmapped'),rel.key));
  select.value=rel.key;
  $('matrixLens').textContent=matrix.lens?tr('back-blocks'):tr('zoom-level');
  $('matrixLens').disabled=!matrix.lens&&!matrix.canEnlarge;
}

/** The root projection determines both physical addresses. Paired zoom
 * survives a chapter turn even while a graph reading hides the guides. */
function matrixPair(rel){
  if(!state.paired||state.path||!state.traceOpen||!state.tracePath||rel.map||
    !treeStrokes.includes(rel.id)||rel.path!==state.tracePath||!state.projectB)return null;
  return projectAddress('','B',rel.path.slice(1));
}

/** Select a wire within the two ranges, or synchronously move to another
 * prefix. The current side remains selected during a zoom on either side. */
function choosePairedCell(hit){
  if(!hit||hit.map||!hit.primary||!hit.path)return;
  if(matrix.rel.path===hit.path&&matrix.rel.id===hit.id)return;
  focusPair(hit.path,hit.id);
}

/** Render the plate only. Text, numbered pagination, index and study actions
 * remain owned by the book. Paired focus can be deeper than the root camera. */
function paintMatrix(plan,net,rel){
  const pair=matrixPair(rel);
  const camera=pair?'':frameAlias(rel)===undefined?rel.path:state.path;
  const local=rel.path===camera&&!rel.map;
  const canEnlarge=local&&[edges[rel.id].a,edges[rel.id].b].every(v=>!vertexRole.get(v)?.level);
  const lens=!pair&&state.matrixLens&&canEnlarge;
  const plot=matrixPlot(matrixPaper,{camera,archive:state.archive,width,lens,pair,emphasis:matrixEmphasis(plan,net),
    reading:matrixReading(plan)});
  const items=new Map();
  if(pair){
    for(const path of plot.foci)for(const id of treeStrokes){
      const key=path+'@'+id;
      items.set(key,plot.lookup.get(key));
    }
  }else{
    for(const f of [...plot.direct,...plot.guides.filter(g=>!g.depth&&!g.suffix)])items.set(f.path+'@'+f.id,f);
  }
  matrix={camera,rel,plot,items,chosen:items.get(rel.key),canEnlarge,lens,pair};
  matrixPaper.dataset.proposition=state.id;
  matrixPaper.dataset.selected=rel.key;
  matrixPaper.setAttribute('aria-label',tr('matrix-caption')+(pair?'　'+plot.foci.map(compactPath).join(' ↤ '):''));
  matrixOptions();
  matrixPreview();
  $('caption').replaceChildren();
  $('legend').innerHTML=!pair&&camera===state.path&&frameModified()&&!silent()?ghost(tr('reset-level'),'reset'):'';
  const back=camera||pair?ghost(tr('overview'),'matrixRoot')+ghost(tr('up'),'matrixUp'):'';
  const depth=pair?tr('level-number',rel.path.length):camera?tr('level-number',camera.length)+'　'+compactPath(camera):tr('overview');
  // The path itself is the entry to the two-branch view in the matrix.
  // It uses B's leading-letter substitution at the root, never a suffix
  // pasted onto the selected subtree.
  let compare='';
  if(!pair&&treeStrokes.includes(rel.id)&&frameAt(state.archive,'').projectB){
    const {sign,object}=projectAddress('','B',rel.path.slice(1));
    compare=ghost(compactPath(object)+' ↤ '+compactPath(sign),'matrixPair',
      'aria-label="'+tr('zoom-together',object,sign)+'"');
  }
  $('path').innerHTML='<div class="pathTrail"><span class="depth">'+depth+'</span>'+compare+back+'</div>'+
    '<div class="row">'+ghost('A ＋','matrixA','aria-label="'+tr('zoom-a')+'"')+
    ghost('B ＋','matrixB','aria-label="'+tr('zoom-b')+'"')+'</div>';
  $('reading').hidden=false;
  $('reading').innerHTML='<div class="focusLegend"><span>'+tr('row-column')+'</span><span>■ '+tr('present')+
    '</span><span>□ '+tr('absent')+'</span>'+(lens?'':'<span>◆ '+tr('point-correspondence')+'</span>')+'</div>';
}

/** Pin a real fact or a read-only projection. Choosing a fact is separate
 * from editing it. Never replace p and q merely to switch representations. */
function selectCell(f){
  if(!f)return;
  if(matrix.pair)return choosePairedCell(f);
  if(picking&&hasAtom(f.alias))return chooseSign(f.alias);
  if(pending&&hasAtom(f.alias))return selectSentence(f.alias);
  remember();
  if(matrix.camera!==state.path)locateFrame(matrix.camera,true);
  state.pin=f.path+'@'+f.id;
  state.part=f.alias??-1;
  state.paired=false;state.allPairs=false;
  alignTrace(relationAt(state.pin),f.primary);
  // On pages that examine a single state of affairs, the margin follows
  // the chosen cell too. Do not dismantle a compound sign by inspecting it.
  if((scene()==='local'||state.id==='2.06')&&!f.map&&!marked().includes(f.alias)){
    state.e=f.alias;state.q=-1;state.n=pEdge().a;
    state.focus=asks('object')?'node':'edge';
    selectLine('p');state.chain=[];state.pair=-1;
    bindReadingBasis();
  }
  render();save();
}

/** Write through the owner, then re-read the camera so parent and child
 * aliases agree before the next paint. Works at a paired focus as well. */
function editMatrixCell(){
  const {chosen,rel}=matrix;
  if(!chosen||rel.map)return;
  remember();
  state.pin=rel.key;
  const frame=frameAt(state.archive,rel.path);
  frame.bits[rel.id]=!frame.bits[rel.id];
  state.archive=writeFrame(state.archive,rel.path,frame);
  Object.assign(state,frameAt(state.archive,state.path));
  render();save();
}

/** Zoom changes the frame in place, even outside the recursion passages. */
function moveMatrix(path,hit=null){
  if(!/^[AB]*$/.test(path))return;
  const {rel,camera}=matrix;
  if(matrix.pair){
    if(path)return focusPair(state.tracePath+path.at(-1),rel.id);
    return visitPath('');
  }
  if(path===camera&&path===state.path)return;
  remember();
  state.toward=path.length>camera.length?path.at(-1):camera[path.length]||state.toward;
  locateFrame(path,true);
  state.matrixLens=false;
  const precise=hit&&!hit.map&&hit.path===path&&Math.min(hit.w,hit.h)>=2;
  state.pin=path+'@'+(precise?hit.id:rel.id);
  alignTrace(relationAt(state.pin));
  render();save();
}

/** Mode switches don't create a Back entry. The next undo remains an edit
 * or a reading movement, available in whichever projection is on screen. */
function handleViewAction(key){
  if(key==='view.network'||key==='view.matrix'){
    const view=key.slice(5);
    if(state.view!==view){state.view=view;paintMap();save()}
    return true;
  }
  if(!matrix)return false;
  switch(key){
    case 'matrixEdit':editMatrixCell();break;
    case 'matrixPair':focusPair(matrix.rel.path||'A',matrix.rel.id);break;
    case 'matrixLens':if(matrix.canEnlarge){state.matrixLens=!matrix.lens;paintMap();save()}break;
    case 'matrixA':case 'matrixB':moveMatrix(matrix.camera+key.at(-1));break;
    case 'matrixUp':
      if(matrix.pair){stepOut();break}
      if(matrix.lens)return handleViewAction('matrixLens');
      moveMatrix(matrix.camera.slice(0,-1));break;
    case 'matrixRoot':
      if(matrix.lens&&!matrix.camera)return handleViewAction('matrixLens');
      moveMatrix('');break;
    default:return false;
  }
  return true;
}

/** Match the book's shortcuts, leaving native inputs and page turns alone. */
function matrixKey(ev){
  if(!matrix||ev.isComposing||!$('index').hidden||!$('extra').hidden||pending||picking||
      ev.target.matches('input,textarea,select,[contenteditable]'))return false;
  const key=ev.key.toLowerCase();
  const action={a:'matrixA',b:'matrixB',l:'matrixLens','0':'matrixRoot','+':'matrix'+state.toward,
    '=':'matrix'+state.toward,'-':'matrixUp',escape:matrix.lens?'matrixLens':'matrixUp'}[key];
  if(typeof action!=='string')return false;
  ev.preventDefault();
  return handleViewAction(action);
}

// Hover never writes to the archive. Clicking a diagonal child magnifies
// its own block. The corresponding aliases can also be selected by name.
function matrixHit(ev){return matrix.plot.hitAt(ev.clientX,ev.clientY,matrix.chosen)}
matrixPaper.addEventListener('pointermove',ev=>{
  if(matrix&&ev.pointerType!=='touch')matrixPreview(matrixHit(ev));
});
matrixPaper.addEventListener('pointerleave',()=>{if(matrix)matrixPreview()});
matrixPaper.addEventListener('click',ev=>{
  if(!matrix||performance.now()<ignoreTapUntil)return;
  const {hit,child,target}=matrixHit(ev);
  if(target)return choosePairedCell(matrix.plot.lookup.get(target+'@'+matrix.rel.id));
  if(child)return moveMatrix(matrix.camera+child,hit);
  if(matrix.pair)return choosePairedCell(hit);
  if(hit)selectCell(matrix.items.get(hit.path+'@'+hit.id));
});
$('matrixChoice').addEventListener('change',ev=>{
  if(matrix)selectCell(matrix.items.get(ev.target.value));
});

// A single wheel gesture crosses at most one boundary. Ordinary scrolling
// off the diagonal blocks remains available for reading long passages.
let wheelEnd=0;
matrixPaper.addEventListener('wheel',ev=>{
  if(!matrix||!ev.deltaY)return;
  const {child}=matrixHit(ev);
  if(!child&&!ev.ctrlKey)return;
  if(ev.deltaY>0&&!matrix.pair&&!matrix.camera&&!matrix.lens&&ev.timeStamp>wheelEnd)return;
  ev.preventDefault();
  const fresh=ev.timeStamp>wheelEnd;
  wheelEnd=ev.timeStamp+170;
  if(fresh)matrixGesture(ev.deltaY<0,child);
},{passive:false});

/** The recursive inspector identifies a wire by slot, whereas a saved
 * selection identifies it by owner. Only turn on the outer tracing guides
 * after an explicit selection, never as a side effect of a view switch. */
function alignTrace(rel,open=false){
  state.traceOpen=false;
  if(rel.map){
    state.traceMask=vertexRole.get(rel.v).mask;
    state.orbitEdge=-1;
    return;
  }
  if(!treeStrokes.includes(rel.id)){state.traceMask=-1;state.orbitEdge=-1;return}
  state.traceMask=-1;
  state.traceSlot=edgeRole.get(rel.id)?.slot??state.traceSlot;
  state.orbitEdge=frameAlias(rel)??rel.id;
  state.tracePath=rel.path;
  state.traceOpen=open;
}

/** Accept the previous matrix's bookmark, or an initial position supplied
 * by the embedding conversation. Keep the active passage and its text. */
function restoreMatrixReading(position){
  const {path,pin,lens,changes,paired}=position;
  if(typeof path!=='string'||/[^AB]/.test(path))return false;
  const rel=relationAt(pin?.path+'@'+pin?.id);
  if(!rel||!rel.path.startsWith(path))return false;
  const archive=cleanArchive(changes);
  Object.assign(state,frameAt(archive,path),{path,archive,view:'matrix',pin:rel.key,
    matrixLens:lens===true,paired:false,part:-1,pair:-1,zoom:1,px:0,py:0});
  state.paired=paired===true&&!path&&!!rel.path&&treeStrokes.includes(rel.id)&&state.projectB;
  alignTrace(rel,state.paired);
  return true;
}

/** Wheel and two-finger gestures follow the touched block. A centre pinch
 * enlarges the local grid only when its selected cell will remain visible. */
function matrixGesture(inward,child){
  if(!inward)return handleViewAction('matrixUp');
  if(child)moveMatrix(matrix.camera+child);
  else if(!matrix.lens)handleViewAction('matrixLens');
}
let pinchMatrix=null,ignoreTapUntil=0;
const fingerDistance=(a,b)=>Math.hypot(a.clientX-b.clientX,a.clientY-b.clientY);
matrixPaper.addEventListener('touchstart',ev=>{
  if(!matrix||ev.touches.length!==2)return;
  const [a,b]=ev.touches;
  const {child}=matrix.plot.hitAt((a.clientX+b.clientX)/2,(a.clientY+b.clientY)/2);
  pinchMatrix={span:fingerDistance(a,b),child};
},{passive:true});
matrixPaper.addEventListener('touchmove',ev=>{
  if(!matrix||!pinchMatrix||ev.touches.length!==2)return;
  if(ev.cancelable)ev.preventDefault();
  const ratio=fingerDistance(...ev.touches)/pinchMatrix.span;
  if(ratio>1.26||ratio<.8){
    ignoreTapUntil=performance.now()+500;
    matrixGesture(ratio>1,pinchMatrix.child);
    pinchMatrix=null;
  }
},{passive:false});
for(const name of ['touchend','touchcancel'])matrixPaper.addEventListener(name,()=>{pinchMatrix=null});
