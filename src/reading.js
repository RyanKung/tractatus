// 4.21–4.25 isolate a constituent while the surrounding inscription stays
// available. No page transition has to replace the expression being read.
const atomicReading=()=>['4.21','4.22','4.221','4.23','4.24','4.25'].includes(state.id);
const readingSubject=()=>atomicReading()?[mainIndex()]:marked();
const readingSign=()=>atomicReading()?state.sign.slice(0,1):state.sign;
const readingPictured=()=>state.used&&occurs(readingSign());
// Only deliberately choosing another connective changes the shared term.
function syncConnective(){
  state.lang={...languageFromPicture(),extra:state.lang.extra};
}
// An explicit visit to one member of a path keeps the rest of the picture.
function localIndex(){
  return ['2.01','2.06'].includes(state.id)&&marked().includes(state.part)?state.part:state.e;
}
// Reading instructions refer to the selected objects in the one live frame.
// Binding a new p is an explicit selection. Page turns never call this function.
function bindReadingBasis(){
  const basis=[state.e,qIndex()],old=state.lang;
  if(!old||basis[1]<0||samePath(basis,old.basis))return;
  const mask=conditionFor(old.focus,old.basis);
  state.lang={...old,basis,focus:mask==null?old.focus:idFor(mask,basis),witness:[]};
}

// Resolve the passage to physical edges, endpoints and their incidence lists.
// The order in the text decides what is visible, never which facts obtain.
function readingPlan(){
  const local=scene()==='local',picture=fullFrame()||scene()==='limit'&&(asks('words')||asks('sign'));
  const path=asks('path')||asks('second')||asks('iterate');
  const links=new Set(state.focus==='area'?regional[state.a]:path?[state.e,qIndex()]:[localIndex()]);
  const ends=new Set([...links].flatMap(i=>[edges[i].a,edges[i].b]));
  const center=state.n,incident=new Set(near(center));
  const surroundings=new Set([...ends].flatMap(near));
  const neighbors=new Set([...incident].flatMap(i=>[edges[i].a,edges[i].b]));
  const contextWords=picture&&asks('context')&&!asks('bare');
  const words=picture&&!asks('bare')&&(asks('words')||contextWords||readsThought()||naming()||
    ['3.1432','4.05','4.25'].includes(state.id));
  const guides=picture&&!asks('bare')&&(state.shortProjection||asks('projection')||asks('pair')||
    asks('compare')||asks('shape')||words||asks('path'));
  const operation=operated()||languageView()?operationForReading():null;
  // Both drawings and the reading margin use one evaluation of this frame.
  // Recursive passages need its truth values without the formula overlays.
  const network=(operation||recursiveView())?inspectNetwork(operation?.mask):null;
  if(operation)traceOperation(network,operation);
  return {local,picture,links,ends,center,incident,surroundings,neighbors,contextWords,words,guides,operation,network};
}

// Paint order follows salience so a highlighted link remains directly editable.
function edgeInk(plan,i,role,stroke,eligible,secondary){
  const on=state.bits[i],layer=edges[i].layer,chosen=plan.links.has(i);
  const brush=(tint,gain,opacity,priority)=>({tint,weight:stroke*gain,opacity,priority});
  const typical=on?1:.87;
  if(silent())return brush(muted,.91,on?.68:0,0);
  if(state.dim!==-1)return layer===state.dim?brush(tones[layer],1.5,1,2):brush(muted,.8,.065,0);
  if(eligible)return eligible.has(i)?brush(teal,1.7,1,3):brush(muted,.78,.12,0);
  if(plan.picture){
    const sign=role==='sign',ref=role==='subject';
    if(sign||ref){
      const primary=sign?asks('sign'):asks('path');
      if(atomicReading()&&i!==(sign?state.sign[0]:mainIndex()))return brush(sign?teal:red,1.12,.38,2);
      const single=asks('edge')&&i===(sign?state.sign[0]:mainIndex());
      const further=asks('second')&&i===(sign?state.sign[1]:qIndex());
      return brush(sign?teal:red,(primary?2.42:1.72)+(single||further?.93:0),primary||single||further?1:.84,3);
    }
    if(role==='earlier')return brush(tones[3],1.86,.94,2);
    if(secondary)return brush(inkForWords,1.5,.9,2);
    if(asks('all')&&edgeRole.has(i))return brush(teal,1.1,on?.74:.48,1);
    const relevant=asks('near')&&plan.incident.has(i)||asks('object')&&plan.surroundings.has(i);
    if(relevant)return brush(muted,1.1,.78,1);
    if(asks('gaps')&&!on||asks('facts')&&on)return brush(muted,1,.61,1);
    return brush(muted,.9,asks('veil')?.05:asks('context')?on?.52:.24:on?.23:.12,0);
  }
  if(plan.local){
    const focal=asks('object'),explicit=asks('edge')||asks('path')||state.focus==='area';
    if(chosen&&explicit)return brush(plan.links.size>1&&i===qIndex()?teal:red,asks('edge')?2.36:1.96,1,3);
    if((asks('near')||focal&&asks('shape'))&&(focal?plan.incident:plan.surroundings).has(i)){
      return brush(on?teal:red,asks('shape')?1.73:1.32,asks('gaps')&&on?.49:.9,2);
    }
    if(chosen&&!focal&&asks('shape'))return brush(red,1.66,.86,2);
    if(asks('gaps')&&!on)return brush(red,1.12,.64,1);
    return brush(muted,typical,asks('context')?on?.61:.34:on?.21:.13,0);
  }
  if(state.id==='2.06'&&chosen)return brush(on?teal:red,2.2,1,3);
  if(asks('veil'))return brush(muted,.83,on?.17:.06,0);
  if(asks('edge')&&chosen||asks('path')&&chosen)return brush(red,2.3,1,3);
  if(asks('layers')){
    const salience=asks('facts')&&!on?.11:on?.94:.55;
    return brush(tones[layer],on?1.14:1,salience,on?2:1);
  }
  const facts=asks('facts'),gaps=asks('gaps');
  if(facts||gaps){
    const emphasis=on?facts:gaps;
    const context=asks('all')||asks('context');
    return brush(emphasis?on?teal:red:muted,emphasis?1.18:.85,
      emphasis?context?.77:.98:context?.48:.13,emphasis?2:0);
  }
  return brush(muted,typical,asks('space')?.59:on?.78:.39,on?1:0);
}

// The point used as a name and the object it names retain separate positions.
function pointInk(plan,i,source,other,r,sign,ref){
  const small=vertexRole.get(i)?.level?branchRadius(r):r;
  const whole=scene()==='world'||scene()==='limit',object=asks('object'),at=plan.center===i;
  const terminal=plan.ends.has(i),paired=(source?sign:ref).indexOf(i)===Math.max(0,state.pair);
  const selected=plan.picture?(source||other)&&(state.pair>=0||asks('pair'))&&paired:
    (object&&at||state.focus==='area'&&terminal);
  const focus=selected||plan.picture&&(asks('marks')&&source||asks('ends')&&other)||
    plan.local&&terminal&&asks('ends');
  const trailing=atomicReading()&&(source&&sign.indexOf(i)>1||other&&ref.indexOf(i)>1);
  const active=!silent()&&!trailing&&(focus||source||other||state.id==='2.06'&&terminal||plan.local&&!object&&terminal&&
    (asks('edge')||asks('path'))||plan.local&&at&&asks('near'));
  const t=source?teal:other?red:selected?red:focus?teal:ink;
  const prominent=active||whole&&object||plan.local&&object&&plan.neighbors.has(i)&&asks('near');
  const nodeSize=prominent?(active?r:small)*(focus?1.26:1.03):small*(asks('facts')&&!asks('all')?.69:.91);
  const alpha=silent()?.72:trailing?.43:active?1:asks('veil')?.15:prominent?.92:
    plan.local||plan.picture?asks('context')?.67:.39:asks('facts')&&!asks('all')?.52:.87;
  return {active,focus,selected,nodeSize,t,alpha};
}

// Draw two alternative coordinate meshes through the same positions. The
// fan begins on the circumference, never adding a spectator as a vertex.
function readingGround(plan,coords,r){
  let out='';
  if(asks('space')||asks('grid')||asks('triangles')||asks('law')){
    const mesh=asks('grid')||asks('triangles'),triangular=mesh&&state.grid;
    const count=asks('law')?6:mesh?8:4;
    const angles=triangular?[0,60,120]:[0,90];
    let grid='';
    for(const angle of angles){
      let lines='';
      for(let k=-count+1;k<count;k++){
        const y=k*r/count;
        lines+=line([-r,y],[r,y],k||!asks('space')?muted:teal,k||!asks('space')?.72:1.5,
          asks('law')?'stroke-dasharray="3 5"':'');
      }
      grid+='<g transform="rotate('+angle+')">'+lines+'</g>';
    }
    out+=wrap('mesh',mesh?tr('topic-grids-for-describing-the-world'):tr('topic-logical-place'),'<g opacity="'+(mesh?.52:.3)+'">'+grid+'</g>');
  }
  if(asks('eye')){
    const apex=[0,r];
    let rays='';
    for(let i=0;i<=14;i++)rays+=line(apex,xy(r,pi*(1+i/14)),tones[2],i%7?.75:1.6);
    out+='<g opacity=".38" pointer-events="none">'+rays+'</g>';
  }
  // A shape is carried by its links, so the highlight follows their exact bends.
  if(asks('shape')&&!plan.picture&&!plan.operation){
    const contour=plan.local?asks('object')?plan.incident:plan.links:edges.keys();
    for(const i of contour){
      const e=edges[i];
      if(!plan.local&&!state.bits[i])continue;
      const {start,ctrl,end}=curveGeometry(coords[e.a],coords[e.b],r*state.zoom*e.arc,0);
      out+=inkPath('M'+start+' Q'+ctrl+' '+end,teal,plan.local?10:5,'opacity=".15" pointer-events="none"');
    }
  }
  return out;
}

// The unbounded continuation has the same address at every magnification.
// Cache just the last unannotated projection for repeated sequential turns.
let plainBranches=null;
function nestedInk(traced,plan){
  if(traced)return descendants(traced);
  const key=JSON.stringify([state.archive,state.path,state.zoom,state.px,state.py,outline,silent()]);
  if(plainBranches?.key!==key)plainBranches={key,svg:descendants(null)};
  const alpha=asks('veil')?.13:plan.local||plan.picture?asks('context')?.69:.28:asks('gaps')&&!asks('facts')?.24:.84;
  return '<g opacity="'+alpha+'">'+plainBranches.svg+'</g>';
}

// Put correspondence, truth and counting marks directly on their carriers.
function readingMarks(plan,coords,shapes,r,net){
  if(net)return operationMarks(coords,shapes,r,net);
  if(asks('bare')||!canRead())return '';
  let out='';
  const ring=(i,tone,extra)=>circle(...coords[i],r+extra,'none','stroke="'+tone+'" stroke-width="1.4"');
  if(asks('ends')){
    const ends=plan.picture?nodesFor(readingSubject()):plan.ends;
    for(const i of ends)out+=ring(i,red,7);
  }
  if(asks('marks')&&plan.picture)for(const i of nodesFor(readingSign()))out+=ring(i,teal,7.5);
  if(plan.picture&&asks('inputs')){
    // Argument positions are the sources of the inscription's arrows.
    // A result can become the next input at their common endpoint.
    const chain=nodesFor(state.sign);
    for(const v of chain.slice(0,-1))out+=ring(v,tones[2],9);
    if(asks('outputs'))out+=ring(chain.at(-1),red,10);
  }
  if(plan.picture&&asks('equal')&&pictured()){
    // Mark the object preserved by substitution. This introduces no
    // additional identity arrow in the world.
    const v=nodesFor(marked())[Math.max(state.pair,0)];
    if(v!=null)out+=ring(v,tones[2],10);
  }
  if(asks('compare')&&plan.picture&&readingPictured()){
    // Compare each positive constituent against its own fact. A negation
    // reverses the verdict; an overall disjunction is read in the margin.
    for(const [k,i] of readingSubject().entries()){
      const matches=state.line==='not'&&!atomicReading()?!state.bits[i]:state.bits[i];
      const color=matches?teal:red;
      const [x,y]=shapes[i].center;
      const span=clamp(r+3,6,10);
      out+=circle(x,y,span,bg,'stroke="'+color+'" stroke-width="1.6"')+
        text(x,y,matches?'✓':'×',span*1.55,color);
      out+=circle(...shapes[state.sign[k]].center,span*.65,bg,'stroke="'+color+'" stroke-width="2"');
    }
  }
  if(asks('iterate')||asks('count')&&scene()!=='world'||asks('second')&&plan.picture&&!asks('compare')){
    const sequence=plan.picture?marked():asks('near')?plan.incident:plan.links;
    let k=0;
    for(const i of sequence){
      const [x,y]=shapes[i].center;
      out+=circle(x,y,7,bg)+numText(x,y,++k,12,ink);
    }
  }
  if(asks('near')&&plan.local&&!asks('count')){
    for(const i of plan.incident)out+=circle(...shapes[i].center,Math.max(1.65,r*.52),state.bits[i]?teal:bg,'stroke="'+teal+'"');
  }
  return '<g pointer-events="none">'+out+'</g>';
}

// An accent on the outer side belongs to the boundary, not to a new fact.
function readingBoundary(r){
  const strong=asks('boundary'),outside=asks('outside');
  const rim=circle(0,0,r-1,'none','stroke="transparent" stroke-width="10"')+
    circle(0,0,r-1,'none','stroke="'+(strong?teal:muted)+'" stroke-width="'+(strong?3:1)+'" opacity="'+(strong?1:.65)+'"');
  const beyond=outside?circle(0,0,r+3,'none','stroke="'+tones[2]+'" stroke-width="2" stroke-dasharray="1 5" stroke-linecap="round"'):'';
  const x=r*.82,y=r*.87;
  return wrap('boundary',tr('topic-limits-of-the-world'),rim)+wrap('outside',tr('topic-silence'),beyond+target(x,y,32,20)+
    (asks('bare')?'':line([x,y+10],[x+22,y+10],outside?tones[2]:muted,outside?2.6:1.2)));
}

// Non-spatial controls expose the exact same items as the main drawing.
function readingCaption(net){
  const quiet=silent();
  $('reading').hidden=!net;
  $('reading').innerHTML=net?logicLegend(net):'';
  const labels=net&&state.used?btn(state.labels?tr('hide-formulas'):tr('show-formulas'),'labels'):'';
  const recover=frameModified()&&!quiet?ghost(tr('reset-level'),'reset'):'';
  $('legend').innerHTML=quiet?'':labels+recover;
  $('caption').innerHTML='';
}

// The margin edits only what is drawn in the world. There is no second
// network, independent truth table, or model made from illustrative objects.
function study({network,operation}){
  if(fractalView())return depictionPlate(network);
  if(languageView())return languagePlate(network);
  if(operated())return operationStudy(network,operation);
  if(fullFrame())return linksPanel();
  if(asks('silence'))return actions(goButton('1'));
  if(state.id==='6.54')return actions(btn(state.free?tr('restore-labels'):tr('hide-labels'),'ladder'));
  const heading=label=>'<div class="linehead"><span class="studytitle">'+esc(label)+'</span></div>';
  const total=state.bits.filter(Boolean).length;
  const facts=heading(tr('level-summary',total,state.bits.length-total));
  if(scene()==='local'||state.id==='2.06'){
    const point=asks('object')||asks('near')&&!asks('edge')&&!asks('ends');
    const group=state.focus==='area';
    const links=group?regional[state.a]:point?near(state.n):asks('path')||asks('second')?[state.e,qIndex()]:[localIndex()];
    const label=group?tr('local-structure')+'　'+triangleSets[state.a].map(k=>letters[k]).join(' · '):
      point?tr('object')+' '+letters[state.n]+'　·　'+tr('links-count',links.length):tr('state-of-affairs');
    const tone=i=>state.id==='2.06'?state.bits[i]?teal:red:point?muted:links.length===2&&i===qIndex()?teal:red;
    return (state.id==='2.06'?facts:heading(label))+links.map(i=>bitRow(i,false,tone(i))).join('')+actions(btn(tr('view-picture'),'go.2.141'));
  }
  if(asks('grid')||asks('triangles'))return facts+actions(btn(tr('square-grid'),'squares','aria-pressed="'+(!state.grid)+'"')+
    btn(tr('triangular-grid'),'triangles','aria-pressed="'+!!state.grid+'"'));
  if(asks('layers'))return facts+actions(layers.map((_,k)=>btn('<span style="color:'+tones[k]+'">●</span> '+['I','II','III','IV'][k],
    'layer.'+k,'aria-label="'+tr('level-number',k+1)+'" aria-pressed="'+(state.dim===k)+'"')).join(''));
  if(asks('count'))return facts+'<span class="studytitle">'+tr('topic-truth-possibilities')+'　2<sup>'+state.bits.length+'</sup></span>';
  if(asks('boundary')||asks('outside')||asks('eye'))return heading(asks('eye')?tr('visual-field'):tr('topic-limits-of-the-world'));
  return facts;
}
