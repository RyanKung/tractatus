// The language is an infinite graph given by a finite rule. Each path owns
// a core, two arrows ending at κ, and two smaller copies of the same rule.
// Only the address grows with depth. The drawing uses local coordinates.

// Magnify around the selected child. At 1/childScale its displayed points
// coincide exactly with the next frame's coordinates. No animation or
// global, exponentially shrinking coordinates are involved.
const branchRadius=r=>Math.max(1.60,r*.61);
const branchName=level=>level===1?'A':'B';
// Keep the first branch visible even when two long paths share a suffix.
const compactPath=path=>path.length>9?path.slice(0,2)+'…'+path.slice(-6):path||tr('overview');
function focusScale(scale){
  state.zoom=scale;
  const [x,y]=offsets[state.toward];
  const shift=(1-scale)/(1-childScale);
  state.px=x*shift;state.py=y*shift;
}
// A local edit is archived with its physical owner. Moving to A makes
// exactly A's old 24 arrows the new top, including any missing strokes.
function locateFrame(path,keepExpression=false){
  // In an ordinary zoom, carry the same stroke into the new frame.
  // A subsequent explicit inspection can pin a more specific occurrence.
  const selected=relationAt(state.pin);
  if(selected)state.pin=path+'@'+selected.id;
  if(state.traceOpen)state.tracePath=path;
  state.paired=false;
  state.archive=writeFrame(state.archive,state.path,state);
  Object.assign(state,frameAt(state.archive,path));
  state.path=path;
  // Entering a child promotes its copy to the top of the new view.
  if(!junctionLinks.includes(state.orbitEdge))state.orbitEdge=wires[state.traceSlot];
  focusScale(1);
  state.part=-1;state.pair=-1;
  pending='';picking=false;
  // A selected edge and both of its endpoints survive a change of frame.
  if(keepExpression)return;
  const {mask,to}=traceSelection();
  state.lang={...state.lang,focus:idFor(mask<0?to:mask,state.lang.basis),witness:[]};
}
// A navigation step records one return position, independent of how many
// tiny wheel events led up to it. The dedicated up action preserves edits.
function visitPath(path,letter='',slot=null,stroke=null){
  if(/[^AB]/.test(path))return;
  remember();
  if(letter)state.toward=letter;
  if(slot!==null){state.traceSlot=slot;state.traceMask=-1;state.orbitEdge=wires[slot]}
  if(junctionLinks.includes(stroke))state.orbitEdge=stroke;
  const leaving=state.path.startsWith(path);
  locateFrame(path,!fractalView());
  if(stroke!==null)inspectStroke(stroke,false);
  if(!fractalView()&&!leaving&&state.view!=='matrix')return show('4.001',null,false);
  render();save();
}
function stepInto(letter){
  if(state.paired)return focusPair(state.tracePath+letter);
  visitPath(state.path+letter,letter);
}
function stepOut(){
  if(state.paired)return state.tracePath.length>1?focusPair(state.tracePath.slice(0,-1)):visitPath('');
  if(state.zoom>1)return visitPath(state.path);
  if(state.path)visitPath(state.path.slice(0,-1),state.path.at(-1));
}
// Responses to a wheel and to a pinch use the same logarithmic distance.
// Crossing the seam in either direction inverts the same similarity.
function magnify(factor,letter){
  if(!Number.isFinite(factor)||factor<=0||factor===1)return;
  if(state.paired)return scalePair(factor,letter);
  let scale=state.zoom*factor,changed=false;
  const previous=snapshot();
  // A new gesture on the opposite side may start after a partial step.
  if(factor>1&&letter!==state.toward){
    state.toward=letter;
    scale=factor;
  }
  while(scale>=1/childScale-1e-8){
    scale*=childScale;
    locateFrame(state.path+state.toward);
    changed=true;
  }
  while(scale<1-1e-8&&state.path){
    state.toward=state.path.at(-1);
    scale/=childScale;
    locateFrame(state.path.slice(0,-1));
    changed=true;
  }
  if(changed){
    // Back lands at the previous exact frame, without undoing other actions.
    stack.push({...previous,zoom:1,px:0,py:0});
    if(stack.length>50)stack.shift();
  }
  focusScale(Math.max(1,scale));
  if(changed)render();else paintMap();
  save();
}
// Report the cardinality of the comparison, independently of how many
// representative pairs fit in the expandable list.
const differenceLabel=count=>count===Infinity?tr('infinite-differences'):tr('differences',count);

// The outer readout always refers to the empty prefix, even if the
// reader is editing one of its descendants. Only announce actual changes.
function paintOuter({pictures}){
  const host=$('outer');
  const html='<span class="outerLabel">'+tr('outermost')+'</span>'+[1,2].map(level=>{
    const {used,truth,differenceCount:count}=pictures[level];
    const name=branchName(level);
    const symbol='<b style="color:'+netTones[level]+'">'+netShapes[level]+' '+name+'</b>';
    const detail=used&&count?'<small>'+differenceLabel(count)+'</small>'+
      (count===Infinity?'<span class="infinite" aria-label="'+tr('infinite-differences')+'">∞</span>':''):'';
    return '<span class="outerTerm" data-outer="'+name+'" data-root-verdict="'+truth+'" data-root-differences="'+count+'">'+
      symbol+' <strong>'+(used?boolWord(truth):tr('unmapped'))+'</strong>'+detail+'</span>';
  }).join('');
  if(host.innerHTML!==html)host.innerHTML=html;
}
// Keep deep addresses readable, with direct access to recent ancestors.
function paintLocation(trace){
  const path=state.path,n=path.length;
  if(state.paired){
    const suffix=state.tracePath.slice(1);
    $('path').innerHTML='<div class="pathTrail">'+ghost(tr('overview'),'rootFrame')+
      '<span class="depth" aria-live="polite">'+tr('level-number',state.tracePath.length)+'　'+
      compactPath('A'+suffix)+'　↤　'+compactPath('B'+suffix)+'</span></div>'+ghost(tr('up'),'upFrame');
    return;
  }
  // A partial zoom still belongs to the current frame. Show the incoming
  // branch in the trail while the names move out of the visible circle.
  const aiming=fractalView()&&state.zoom>1;
  const start=Math.max(0,n-(width<340?2:width<445?3:6)+(aiming?1:0));
  const trail=[];
  if(n)trail.push(ghost(tr('overview'),'rootFrame'));
  if(start)trail.push(ghost('…','ancestor.'+Math.max(0,start-2),'aria-label="'+tr('earlier-level')+'"'));
  for(let k=start;k<n;k++){
    const letter=path[k];
    trail.push(k+1===n?'<b>'+letter+'</b>':ghost(letter,'ancestor.'+(k+1),'aria-label="'+tr('return-level',k+1)+'"'));
  }
  if(aiming)trail.push(ghost(state.toward+' ＋','into.'+state.toward,'aria-label="'+tr('enter')+' '+state.toward+'"'));
  const focus=trace&&!n&&trace.owner.path?' '+tr('selected')+' '+compactPath(trace.owner.path):'';
  const marker='<span class="depth" aria-live="polite">'+(n?tr('level-number',n):tr('overview')+focus)+'</span>';
  $('path').innerHTML='<div class="pathTrail">'+marker+trail.join('<span class="pathSlash">›</span>')+'</div>'+
    (n?ghost(tr('up'),'upFrame'):aiming?ghost(tr('back-overview'),'rootFrame'):'<span class="tiny">'+tr('hint-scroll')+'</span>');
}
// In an embedded conversation the snapshot has a small host budget. Keep
// the live graph intact even if a very long session outgrows that budget.
function portableFrame(){
  // The conversation stores its own language setting outside navigation history.
  const copy={...snapshot(),localeChoice},fits=()=>new TextEncoder().encode(JSON.stringify(copy)).length<14900;
  if(fits())return copy;
  // Keep the base rules before considering exceptions. An exception
  // without its rule would save the opposite of the intended stroke.
  copy.archive=onlyRules(state.archive);
  if(!fits())copy.lang=freshLanguage(...state.lang.basis);
  if(!fits())return {localeChoice};
  for(const key of Object.keys(state.archive).reverse()){
    if(key.startsWith('*'))continue;
    copy.archive[key]=state.archive[key];
    if(!fits()){delete copy.archive[key];break}
  }
  return copy;
}
// A point deep inside a depiction has two useful correspondences. Apply
// the innermost rule to the current copy or follow the outermost map,
// preserving the suffix and the selected stroke inside it.
function projectionTargets(here){
  if(!here)return [];
  const local=projectAddress(here.slice(0,-1),here.at(-1)).object;
  const outer=projectAddress('',here[0],here.slice(1)).object;
  const targets=[];
  if(state.used)targets.push({key:'follow.local',name:tr('this-level'),path:local});
  if(here.length>1&&(!state.used||outer!==local)&&frameAt(state.archive,here[0]).used){
    targets.push({key:'follow.outer',name:tr('outermost'),path:outer});
  }
  return targets;
}
// B describes A position by position. Moving across the pair replaces
// only the first letter, in either direction. No stroke is changed.
function counterpart(path){
  return (path[0]==='A'?'B':'A')+path.slice(1);
}
// Side panel and keyboard controls mirror the two spatial destinations.
function handleScaleAction(key){
  if(key==='rootFrame'){visitPath('');return true}
  if(key==='upFrame'){stepOut();return true}
  if(key.startsWith('ancestor.')){visitPath(state.path.slice(0,+key.slice(9)));return true}
  if(!fractalView())return false;
  if(key.startsWith('orbit.')){
    const [,operation,index,step]=key.split('.');
    const id=Number(index),owner=strokeOwner(state.path,id);
    if(!treeStrokes.includes(owner.id))return true;
    if(operation==='visit'||operation==='branch'){
      const path=operation==='branch'?step:'A'.repeat(Number(step))+orbitBase(owner.path);
      visitPath(path,'',edgeRole.get(owner.id)?.slot??null,owner.id);
    }else if(['cut','restore','cutAll','restoreAll'].includes(operation)){
      const change=operation.endsWith('All')?setEverywhere:setOrbit;
      remember();
      state.archive=change(state.archive,state.path,id,operation.startsWith('restore'));
      // Re-read all aliases before paintMap records the visible frame.
      Object.assign(state,frameAt(state.archive,state.path));
      inspectStroke(id,false);
      render();save();
    }
    return true;
  }
  if(key==='counterpart'&&state.path){
    visitPath(counterpart(state.path));
    return true;
  }
  if(key.startsWith('follow.')){
    const target=projectionTargets(state.path).find(t=>t.key===key);
    if(target)visitPath(target.path);
    return true;
  }
  if(key==='into.A'||key==='into.B'){stepInto(key.at(-1));return true}
  if(key==='less'){stepOut();return true}
  if(key==='more'){stepInto(state.toward);return true}
  if(key==='fit'){visitPath('');return true}
  if(key.startsWith('check.')){
    const [,letter,which,index]=key.split('.');
    const diff=currentScope().pictures[letter==='A'?1:2].differences[+index];
    if(diff){
      const wire=edgeRole.get(diff.id);
      visitPath(diff[which],letter,wire?.slot??null,diff.id);
      if(!wire&&overview())selectPicture(3);
    }
    return true;
  }
  return false;
}
// Pixel coordinates relative to the current view, accounting for CSS scaling.
function branchPoint(x,y){
  const rect=surface.getBoundingClientRect();
  return [(x-rect.left-rect.width/2)*width/rect.width/outline,
    (y-rect.top-rect.height/2)*(2*outline+16)/rect.height/outline];
}
function branchAt([x,y]){
  if(Math.abs(x)<.05||y<-.47||(y<-.22&&Math.abs(x)<.52))return state.toward;
  return x<0?'A':'B';
}
// A mouse wheel on either branch works without modifier keys. Leave
// vertical scrolling elsewhere (including outward at root) to the reader.
function wheelBranch(ev){
  if(state.paired&&ev.deltaY){
    const letter=pairLetterAt(ev.clientX,ev.clientY);
    if(!letter&&!ev.ctrlKey)return;
    ev.preventDefault();
    const delta=ev.deltaY*(ev.deltaMode===1?30:ev.deltaMode===2?160:1);
    return scalePair(childScale**(delta/136),letter||state.toward);
  }
  if(ev.deltaY<0){
    const path=pairAt(ev.clientX,ev.clientY);
    if(path){ev.preventDefault();return visitCorrespondence(path)}
  }
  const point=branchPoint(ev.clientX,ev.clientY);
  if(Math.hypot(...point)>1||!ev.deltaY)return;
  if(state.zoom===1&&!state.path&&ev.deltaY>0&&!ev.ctrlKey)return;
  ev.preventDefault();
  const unit=ev.deltaMode===1?32:ev.deltaMode===2?240:1;
  const distance=clamp(ev.deltaY*unit*(ev.ctrlKey?3:1),-166,166);
  magnify(childScale**(distance/166),branchAt(point));
}
// Two fingertips choose the branch at their midpoint. A pinch cancels
// an unfinished one-finger drag so it can never construct a sentence.
const tips=new Map();
let separation=0,pinchBranch='A',pinchPair='';
function touchBegin(ev){
  if(ev.pointerType!=='touch')return false;
  tips.set(ev.pointerId,[ev.clientX,ev.clientY]);
  if(tips.size<2)return false;
  connection?.stroke?.remove();connection=null;drag=null;suppress=true;
  const [a,b]=[...tips.values()];
  separation=Math.max(1,mDist(a,b));
  pinchPair=pairAt(...avg(a,b));
  pinchBranch=state.paired?pairLetterAt(...avg(a,b))||state.toward:branchAt(branchPoint(...avg(a,b)));
  for(const id of tips.keys())if(surface.hasPointerCapture(id)===false){
    try{surface.setPointerCapture(id)}catch{}
  }
  return true;
}
function touchMove(ev){
  if(!tips.has(ev.pointerId))return false;
  tips.set(ev.pointerId,[ev.clientX,ev.clientY]);
  if(!separation||tips.size<2)return false;
  const [a,b]=[...tips.values()],next=Math.max(1,mDist(a,b));
  if(pinchPair){
    if(next>separation*1.09){
      visitCorrespondence(pinchPair);pinchPair='';separation=next;
    }else if(next<separation*.91)pinchPair='';
    return true;
  }
  magnify(next/separation,pinchBranch);separation=next;
  return true;
}
function touchEnd(ev){
  if(!tips.has(ev.pointerId))return false;
  tips.delete(ev.pointerId);
  const consume=separation>0;
  if(!tips.size){separation=0;pinchPair=''}
  if(consume)suppress=true;
  return consume;
}

// Open areas of the branches remain reachable between the fine shafts.
// They are behind the network, so all individual edge hits keep priority.
function branchTargets(){
  return ['A','B'].map(letter=>{
    const [x,y]=offsets[letter].map((v,i)=>(v*state.zoom+(i?state.py:state.px))*outline);
    return wrap('zoom'+letter,tr('zoom-in')+' '+letter,circle(x,y,outline*childScale*state.zoom*.934,'transparent','data-zoom="'+letter+'"'));
  }).join('');
}
// Reuse the plotting geometry for a reduced copy, aggregating fine curves
// into paths. A child core is already drawn by its parent, so only newly
// exposed descendants and the two junction inputs are added at each step.
function descendants(trace){
  const unit=outline*state.zoom,parts=[],threshold=Math.max(6.8,outline*.016);
  // Retain the actual branches leading to the compared facts, even
  // beyond the usual level of detail. Stop when the whole branch is
  // smaller than a pixel. Its precise point remains in the projection.
  const routes=trace?.links?[...trace.links.positions.keys()].filter(path=>path.startsWith(state.path)):[];
  const follows=suffix=>routes.some(path=>path.startsWith(state.path+suffix));
  const project=(suffix,local)=>insidePath(suffix,local).map((v,i)=>unit*v+(i?state.py:state.px)*outline);
  const core=depictions[0];
  const plain=surface.dataset.fractal!=='true'&&!languageView();
  // Tenths of a screen pixel suffice for the reduced, non-interactive ink.
  const pair=([x,y])=>x.toFixed(1)+','+y.toFixed(1);
  const subpath=(a,b,ctrl)=>'M'+pair(a)+' Q'+pair(ctrl)+' '+pair(b);
  // A visual hit on an unresolved branch zooms into its parent first.
  // Detail stops only at screen resolution. No path has a last generation.
  function branch(suffix){
    const scale=unit*childScale**suffix.length;
    const centre=project(suffix,[0,0]);
    if(Math.hypot(...centre)>outline+scale)return;
    const letter=suffix.at(-1),level=letter==='A'?1:2;
    const owner=state.path+suffix;
    const {frame,join:joins}=languageScope(state.archive,owner);
    const onRoute=follows(suffix);
    const inkTone=frame.used&&!plain?netTones[onRoute?(suffix[0]==='A'?1:2):level]:muted;
    const top=cell=>project(suffix,worldCoords[core.vertices.get(cell)]);
    const row=project(suffix,worldCoords[junction]);
    const thick=clamp(scale*.012,Math.min(.48,scale*.04),1.65),size=clamp(scale*.027,Math.min(.63,scale*.06),3.1);
    const jointTone=joins.readable&&!plain?teal:muted;
    let strokes='',dashes='',marked='',nodes='',rings='',joinLines='',joinGaps='',gaps='';
    // Pull a highlighted stroke out of the batched ink so it has its own
    // address and color inside this subtree, retaining its exact curve.
    let occurrenceInk='';
    function drawOccurrence(id,start,end,ctrl){
      if(!onRoute||trace.links.owner.id!==id)return false;
      const mark=markedOccurrence(trace,owner,id);
      if(!mark)return false;
      const attrs='data-physical-stroke="'+owner+'@'+id+'"'+(mark.on?'':' stroke-dasharray="3 3"');
      occurrenceInk+=inkPath('M'+start+' Q'+ctrl+' '+end,mark.color,clamp(thick*2.5,.75,3),attrs);
      return true;
    }
    // Repeat the full-size break mark down the selected branch. Only its
    // ink is resolution-limited. The comparison covers every occurrence.
    function markGap(id,start,end,ctrl,tone){
      if(scale<16||!trace||!fractalView())return;
      if(junctionLinks.includes(state.orbitEdge)?state.orbitEdge!==id:
        trace.mask>=0||wires[trace.slot]!==id)return;
      const [x,y]=avg(avg(start,ctrl),avg(ctrl,end));
      const r=clamp(scale*.046,1.3,3.4),d=r*.68;
      gaps+='<g data-gap-address="'+owner+'@'+id+'">'+
        circle(x,y,r,bg,'stroke="'+tone+'" stroke-width="1"')+
        line([x-d,y+d],[x+d,y-d],tone,1.15)+'</g>';
    }
    if(suffix.length>1){
      for(const id of wires){
        const {arc,wire}=edges[id];
        const start=top(wire.from),end=top(wire.to);
        const {ctrl}=curveGeometry(start,end,scale*arc,0);
        if(drawOccurrence(id,start,end,ctrl))continue;
        const path=subpath(start,end,ctrl);
        if(!frame.bits[id]){dashes+=path;markGap(id,start,end,ctrl,inkTone)}
        else if(trace?.slots.includes(edgeRole.get(id).slot))marked+=path;
        else strokes+=path;
      }
      for(const [mask] of core.vertices){
        const [x,y]=top(mask);
        const d=letter==='A'?'M'+[x,y-size]+'l'+[size,size]+' '+[-size,size]+' '+[-size,-size]+'Z':
          'M'+[x-size,y-size]+'h'+2*size+'v'+2*size+'h'+(-2*size)+'Z';
        nodes+=d;
        if(scale>21&&trace?.masks.includes(mask))rings+=circle(x,y,size+1.5,'none','stroke="'+inkTone+'" stroke-width=".82"');
      }
    }
    // Ordinary arrows from the core into each child keep the
    // reduced networks visibly connected to the same world.
    let ambient='';
    for(const id of [124,126,127,128]){
      const {a,b,arc}=edges[id],start=project(suffix,worldCoords[a]),end=project(suffix,worldCoords[b]);
      if(frame.bits[id])ambient+=subpath(start,end,curveGeometry(start,end,scale*arc,0).ctrl);
    }
    for(const id of junctionLinks){
      const {a,b,arc}=edges[id],start=project(suffix,worldCoords[a]),end=project(suffix,worldCoords[b]);
      const {ctrl}=curveGeometry(start,end,scale*arc,0);
      if(drawOccurrence(id,start,end,ctrl))continue;
      const path=subpath(start,end,ctrl);
      if(frame.bits[id])joinLines+=path;
      else{joinGaps+=path;markGap(id,start,end,ctrl,muted)}
    }
    const attr='data-subtree="'+suffix+'" data-scale="'+scale+'" data-join="'+joins.truth+'"'+
      (onRoute?' data-ancestry="'+owner+'"':'');
    // Even at reduced size the two mappings point in the same directions.
    // They are guides, not extra incidences in the solid edge inventory.
    let guides='';
    if(trace&&!trace.links&&scale>53){
      for(const [l,enabled] of [[1,frame.projectA],[2,frame.projectB]]){
        if(!enabled)continue;
        for(const mask of trace.masks){
          const from=project(suffix,worldCoords[depictions[l].vertices.get(mask)]);
          const to=project(suffix,worldCoords[depictions[l-1].vertices.get(mask)]);
          const {ctrl}=curveGeometry(from,to,(l===1?-.055:.09)*scale,0);
          guides+=inkPath(subpath(from,to,ctrl),netTones[l],.98,'stroke-dasharray="1 2.6" stroke-linecap="round"');
        }
      }
    }
    const body='<g '+attr+' opacity="'+(onRoute?1:clamp(.58+scale/140,.56,.92))+'" pointer-events="none">'+
      inkPath(ambient,muted,thick*.79,'opacity=".52"')+
      (strokes?inkPath(strokes,inkTone,thick):'')+
      (marked?inkPath(marked,inkTone,1.8*thick):'')+
      (dashes&&!silent()?inkPath(dashes,inkTone,1.15*thick,'stroke-dasharray="1.2 2"'):'')+
      guides+occurrenceInk+(nodes?'<path d="'+nodes+'" fill="'+inkTone+'"/>':'')+rings+
      inkPath(joinLines,jointTone,thick*1.5)+(joinGaps&&!silent()?inkPath(joinGaps,muted,thick,'stroke-dasharray="1 3"'):'')+
      circle(...row,Math.max(.75,size),joins.truth?jointTone:bg,'stroke="'+jointTone+'" stroke-width=".8"')+gaps+'</g>';
    parts.push(body);
    for(const next of ['A','B']){
      if(scale*childScale>=threshold||(scale*childScale>=.5&&follows(suffix+next)))branch(suffix+next);
    }
  }
  branch('A');branch('B');
  return '<g data-nested="true" pointer-events="none">'+parts.join('')+'</g>';
}
// Trace an address toward the part it depicts. When the current position
// is on the A side, also offer the inverse of the outer B projection.
function frameLinks(){
  const here=state.path;
  if(!here)return '';
  const targets=projectionTargets(here);
  const links=targets.map(({key,name,path})=>
    ghost((here.length>1?name+' ':'')+'↦ '+compactPath(path),key,'aria-label="'+tr('follow',name,path||tr('overview'))+'"')
  ).join('');
  const other=counterpart(here);
  const inverse=here[0]==='A'&&frameAt(state.archive,'').projectB?
    ghost(tr('counterpart')+' '+compactPath(other),'counterpart','aria-label="'+tr('go-counterpart')+' '+other+'"'):'';
  return '<div class="tracePath">'+compactPath(here)+(links||'　'+tr('unmapped'))+inverse+'</div>';
}
// Each row links the two witnesses used by the very same truth test.
// A click preserves the selected stroke while moving the camera.
function differenceLinks(letter,picture){
  if(!picture.used||!picture.differences.length)return '';
  const pairs=picture.differences.map(({sign,object,id,signOn,objectOn},index)=>{
    const jump=(side,path,flag)=>ghost(compactPath(path)+'　'+(flag?tr('solid'):tr('dashed')),'check.'+letter+'.'+side+'.'+index,
      'aria-label="'+tr('inspect-position',path||tr('overview'),shortFact(id),flag?tr('solid-line'):tr('dashed-line'))+'"');
    return '<div class="treeDiff"><i>'+shortFact(id)+'</i>'+jump('sign',sign,signOn)+' ↦ '+jump('object',object,objectOn)+'</div>';
  }).join('');
  const count=differenceLabel(picture.differenceCount);
  const tail=picture.differenceCount===Infinity?'<div class="tiny">⋯</div>':'';
  return '<details class="diffs"><summary>'+letter+' · '+count+'</summary>'+pairs+tail+'</details>';
}

// Show the shortest address and a moving window around the selected
// occurrence. Each miniature reads the real edge and visits its owner.
// A is added at the beginning of the address, even on a mixed path.
function orbitReading(id){
  const owner=strokeOwner(state.path,id);
  const base=orbitBase(owner.path),n=owner.path.length-base.length;
  const allOff=orbitGaps(state.archive,base).includes(owner.id);
  const globalOff=globalGaps(state.archive).includes(owner.id);
  // Count only overrides of the selected wire. A chain override can stand
  // for infinitely many occurrences, so it never counts as one point.
  const overrides=Object.keys(state.archive).filter(key=>key!==globalKey&&state.archive[key].includes(owner.id));
  const exceptions=overrides.filter(key=>!key.startsWith('*')&&orbitBase(key)===base);
  const stepLabel=step=>{
    if(base.length>2&&step===0)return tr('start');
    const prefix=step>2?'A<sup>'+step+'</sup>':'A'.repeat(step);
    return (prefix+(base.length>2?'…':base))||tr('overview');
  };
  const sample=(path,label,action)=>{
    const frame=frameAt(state.archive,path),on=frame.bits[owner.id];
    const active=path===owner.path;
    const accessible=(path||tr('overview'))+' · '+shortFact(owner.id)+' · '+(on?tr('solid-line'):tr('dashed-line'));
    const attr='aria-label="'+accessible+'" data-present="'+on+'"'+(active?' aria-current="location"':'');
    // Match the circle, diamond or square of this copy in the main map.
    const level=path.endsWith('B')?2:path?1:0;
    const color=frame.used?netTones[level]:muted;
    const end=x=>level===0?circle(x,6,2.6,color):level===1?
      '<path d="M'+x+' 2.5l3.5 3.5-3.5 3.5-3.5-3.5Z" fill="'+color+'"/>':
      '<rect x="'+(x-2.6)+'" y="3.4" width="5.2" height="5.2" fill="'+color+'"/>';
    const stroke=line([4,6],[26,6],color,1.65,on?'':'stroke-dasharray="3 2.5"');
    const glyph='<svg width="30" height="12" aria-hidden="true">'+stroke+end(4)+end(26)+'</svg>';
    const item='<span class="orbitSample" data-here="'+active+'">'+glyph+'<span>'+label+'</span></span>';
    return ghost(item,action,attr);
  };
  const along=step=>sample('A'.repeat(step)+base,stepLabel(step),'orbit.visit.'+id+'.'+step);
  const start=Math.max(1,n-1);
  const strip=along(0)+(start>1?'…':'')+[start,start+1,start+2,start+3].map(along).join('')+'…';
  // Show the same slot across branches as well as down the A chain.
  const branches=['A','B','AB','BA','BB'].map(path=>sample(path,path,'orbit.branch.'+id+'.'+path)).join('')+'…';
  const cut=btn(tr('cut-chain'),'orbit.cut.'+id,'aria-label="'+tr('cut-outer-chain')+' '+shortFact(id)+'"');
  const restore=btn(tr('rejoin-chain'),'orbit.restore.'+id,'aria-label="'+tr('rejoin-outer-chain')+' '+shortFact(id)+'"');
  const cutAll=btn(tr('cut-everywhere'),'orbit.cutAll.'+id,'aria-label="'+tr('cut-occurrences',shortFact(owner.id))+'"');
  const restoreAll=btn(tr('rejoin-everywhere'),'orbit.restoreAll.'+id,'aria-label="'+tr('rejoin-occurrences',shortFact(owner.id))+'"');
  const status=allOff?(exceptions.length?tr('rejoined-count',exceptions.length):tr('chain-cut')):
    exceptions.length?tr('cuts-count',exceptions.length):'';
  const globalStatus=globalOff?(overrides.length?tr('partly-rejoined'):tr('cut-everywhere-status')):'';
  const address=base.length>2?'<div class="tiny orbitBase">'+tr('start')+' '+base+'</div>':'';
  return '<div class="orbit" data-orbit="'+base+'" data-orbit-id="'+owner.id+'" data-repeating="'+allOff+'">'+
    '<div class="orbitHead"><span>'+tr('along-outer-a')+'　<i>'+shortFact(id)+'</i></span>'+
    (status?'<span class="tiny" role="status">'+status+'</span>':'')+'<span class="row">'+
    (!allOff?cut:exceptions.length?cut+restore:restore)+'</span></div>'+address+
    '<div class="orbitStrip">'+strip+'</div>'+
    '<div class="orbitHead"><span>'+tr('all-branches')+'　<i>'+shortFact(owner.id)+'</i></span>'+
    (globalStatus?'<span class="tiny" role="status">'+globalStatus+'</span>':'')+'<span class="row">'+
    (!globalOff?cutAll:overrides.length?cutAll+restoreAll:restoreAll)+'</span></div>'+
    '<div class="orbitStrip">'+branches+'</div></div>';
}
