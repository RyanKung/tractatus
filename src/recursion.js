// Read the entire construction and two successive depictions as ordinary
// parts of the world drawn by paintMap. Colours identify roles in this reading.
const netName=level=>[tr('p-and-q'),tr('left-a'),tr('right-b')][level];
const netTones=[teal,red,tones[2]];
const netShapes=['●','◆','■'];

// A and B name whole inscriptions, even when the user selects one
// vertex for tracing. Keep the choice of object separate from the
// expression being read. It is possible to inspect A after losing B.
function traceTerm(place){
  return place.level?pictureId(place.level):idFor(place.mask,state.lang.basis);
}

// A selected vertex traces the star of all incident edges. A selected edge
// traces its two endpoints and exactly one corresponding edge per level.
function traceSelection(){
  const mask=state.traceMask,slot=state.traceSlot;
  const {from,to}=edges[wires[slot]].wire;
  const masks=mask<0?[from,to]:[mask];
  const slots=mask<0?[slot]:wires.flatMap((i,k)=>{
    const wire=edges[i].wire;
    return wire.from===mask||wire.to===mask?[k]:[];
  });
  return {masks,slots,mask,slot,from,to};
}
// The same mask or slot can be selected in any of the three neighbourhoods.
function setTrace(slot,mask,place){
  const term=traceTerm(place);
  if(pending==='join')return selectSentence(term);
  // Changing the compared wire from the reading margin stays on this pair.
  if(state.paired&&mask<0&&!place.level)return focusPair(state.tracePath,wires[slot]);
  remember();if(place.level&&state.zoom===1)state.toward=branchName(place.level);state.traceSlot=slot;state.traceMask=mask;
  state.orbitEdge=depictions[place.level].links[slot];
  if(mask<0)inspectStroke(state.orbitEdge,state.view!=='matrix');
  else {state.traceOpen=false;state.paired=false;state.pin=''}
  if(overview())state.lang={...state.lang,focus:term,witness:[]};
  if(!recursiveView()&&!overview())return show('2.1514',null,false);
  render();save();
}
function traceArrow(id){
  const place=edgeRole.get(id);
  if(place)setTrace(place.slot,-1,{...place,mask:edges[wires[place.slot]].wire.to});
}
function traceObject(id){
  const place=vertexRole.get(id);
  if(!place)return;
  const mask=place.mask;
  const first=incoming.get(mask)[0]??outgoing.get(mask)[0];
  setTrace(edgeRole.get(first).slot,mask,place);
}

// The common ink follows the strokes used in readable expressions.
// It is a union of paths with shared incidence, not a boundary drawn
// around a region. The same paths stay gray when a projection is absent.
function languageInk(trace,coords,r,intact){
  const {pictures,join}=trace.scope;
  const active=new Set();
  // Losing one input only disables formulas that depend on that input.
  if(pictures[0].used)for(const i of wires)if(intact.get(edges[i].wire.to))active.add(i);
  for(const level of [1,2])if(pictures[level].readable){
    for(const id of depictions[level].links)if(state.bits[id])active.add(id);
  }
  if(join.readable)for(const i of join.links)active.add(i);
  trace.active=active;
  let strokes='';
  for(const id of active){
    const {a,b,arc}=edges[id];
    const {ctrl}=curveGeometry(coords[a],coords[b],outline*state.zoom*arc,r);
    strokes+='M'+coords[a]+' Q'+ctrl+' '+coords[b]+' ';
  }
  return '<path data-language-links="'+[...active].join(' ')+'" pointer-events="none" d="'+strokes+'" fill="none" stroke="'+teal+'" stroke-width="'+clamp(r*1.9,4.4,13)+'" stroke-linecap="round" opacity=".122"/>';
}

// Use world-edge identities for tracing, for the two atomic assignments
// and for editing the material strokes of the conjunction at κ.
function depictionArrow(trace,i,geometry,r){
  const e=edges[i],on=state.bits[i],place=edgeRole.get(i),level=place?.level;
  const use=place&&trace.scope.pictures[level].used;
  const joint=junctionLinks.includes(i),inLanguage=trace.active.has(i);
  const focus=place&&trace.slots.includes(place.slot)&&(overview()||recursiveView());
  const referent=state.used&&state.lang.basis.includes(i);
  const occurrence=markedOccurrence(trace,state.path,i);
  const tone=occurrence?occurrence.color:place&&use?netTones[level]:joint&&inLanguage?teal:referent?ink:muted;
  const clear=occurrence||focus||joint||referent||place&&!on;
  const opacity=clear?1:recursiveView()&&asks('sign')&&inLanguage?(level?1:.46):inLanguage?.88:place&&use?.51:fractalView()?on?.235:.16:on?.38:.28;
  const weight=occurrence?clamp(r*.78,2.4,4.5):joint||focus?Math.max(2.35,r*.65):inLanguage||referent?Math.max(1.12,r*(referent?.39:.30)):Math.max(.72,r*.18);
  const size=clamp(r*(focus||joint?1.91:place?1.55:1.21),level?2.1:3.5,14);
  const more=place?' data-level="'+level+'" data-slot="'+place.slot+'" data-traced="'+!!focus+'"'+
    (level&&use?' data-depicts="'+e.depicts+'"':''):'';
  const shaft=arrowGlyph(geometry,tone,weight,!on,size,true,level?.54:1);
  const gap=!occurrence&&(place||joint)&&!on?circle(...geometry.center,r*.93,bg,'stroke="'+tone+'" stroke-width="1.2"')+
    line([geometry.center[0]-r*.56,geometry.center[1]+r*.56],[geometry.center[0]+r*.56,geometry.center[1]-r*.56],tone,1.6):'';
  const [x,y]=geometry.center;
  const atom=trace.net?' data-atom="'+i+'" data-x="'+x+'" data-y="'+y+'"':'';
  const address=occurrence?' data-physical-stroke="'+occurrence.path+'@'+trace.links.owner.id+'"':'';
  const glyph='<g '+identityOf(e,i)+more+atom+address+' data-in-language="'+inLanguage+'" opacity="'+opacity+'">'+shaft+gap+'</g>';
  const hint=(place?netName(level)+'　':joint?tr('conjunction')+'　':'')+shortFact(i)+(on?'':'　'+tr('status-cut'));
  const name=place&&(overview()||recursiveView())?'depEdge':joint||trace.net?'worldbit':'edge';
  return {order:focus||joint?3:place||referent?2:on?1:0,html:wrap(name+i,hint,glyph)};
}

// Connect the upper graph to the ordinary world facts it says obtain.
// Terminal dots mark the two selected relations, including absent ones.
function basisGuides(coords,shapes,r){
  if(!state.used)return '';
  const guides=state.lang.basis.map((i,k)=>{
    const from=coords[vertexOf.get(k?qMask:pMask)],to=shapes[i].center;
    return '<g data-basis="'+i+'">'+line(from,to,teal,1.7,'stroke-dasharray="1 4.5" stroke-linecap="round"')+
      circle(...to,Math.max(2,r*.52),teal)+'</g>';
  });
  return '<g pointer-events="none">'+guides.join('')+'</g>';
}

// Each lower graph is one selectable sentence. Its 16 elements keep
// their identities and the selected element still traces both mappings.
function pictureAttrs(level,x,y){
  return ' data-picture-id="'+pictureId(level)+'" data-x="'+x+'" data-y="'+y+'"';
}
function depictionVertex(trace,i,x,y,r){
  const place=vertexRole.get(i),a='data-vertex="'+i+'"';
  if(i===junction){
    const {join}=trace.scope,tone=join.readable?teal:muted;
    const size=r*1.34;
    const selected=trace.net?.selected.level===3;
    const attr=a+pictureAttrs(3,x,y)+' data-junction="true" data-truth="'+join.truth+'"';
    const rim=selected?circle(x,y,size+3,bg,'stroke="'+tone+'" stroke-width="1.4"'):'';
    const sign=circle(x,y,size,join.truth?tone:bg,'stroke="'+tone+'" stroke-width="1.8"');
    const glyph=line([x-size*.48,y+size*.36],[x,y-size*.46],join.truth?bg:tone,1.45)+line([x,y-size*.46],[x+size*.48,y+size*.36],join.truth?bg:tone,1.45);
    return wrap('pictureTerm3','κ　A ∧ B　'+boolWord(join.truth),'<g '+attr+'>'+circle(x,y,Math.max(9,size+2),'transparent')+rim+sign+glyph+'</g>');
  }
  if(!place){
    const basis=state.used&&state.lang.basis.some(id=>[edges[id].a,edges[id].b].includes(i));
    return wrap('node'+i,tr('object')+' '+letters[i],'<g '+a+'>'+
      circle(x,y,Math.max(7,r*1.45),'transparent')+circle(x,y,r+1,bg)+circle(x,y,r*.83,basis?ink:muted,'class="tint"')+'</g>');
  }
  const {level,mask}=place,chosen=trace.masks.includes(mask)&&(overview()||recursiveView());
  const use=trace.scope.pictures[level].used;
  const tone=use?netTones[level]:muted,size=r*(chosen?1.28:1);
  const rim=chosen?circle(x,y,size+(level?1.75:3),bg,'stroke="'+tone+'" stroke-width="1.5"'):'';
  const attrs='fill="'+tone+'" class="tint"';
  const mark=level===0?circle(x,y,size,tone,'class="tint"'):level===1?
    '<path d="M'+x+','+(y-size*1.2)+' l'+size*1.2+','+size*1.2+' -'+size*1.2+','+size*1.2+' -'+size*1.2+',-'+size*1.2+'Z" '+attrs+'/>':
    '<rect x="'+(x-size*.88)+'" y="'+(y-size*.88)+'" width="'+size*1.76+'" height="'+size*1.76+'" '+attrs+'/>';
  const attr=a+' data-level="'+level+'" data-mark="'+mask+'" data-traced="'+chosen+'"';
  const body=circle(x,y,Math.max(level?2.8:5.4,r*1.35),'transparent')+circle(x,y,r+1,bg)+rim+mark;
  const hint=netName(level)+'　'+letters[i]+(!use?'　'+tr('unmapped'):level?' '+tr('depict')+' '+letters[depictions[level-1].vertices.get(mask)]:'　'+maskNames[mask]);
  const term=traceTerm(place);
  const termAttr=level?pictureAttrs(level,x,y):trace.net?' data-term="'+term+'" data-x="'+x+'" data-y="'+y+'" data-mask="'+mask+'" data-selected="'+(trace.net.selected.id===term)+'" data-truth="'+(use&&trace.net.intact.get(mask)?trace.net.nodes[term].value:'')+'" data-args="'+trace.net.nodes[term].args.join(',')+'"':'';
  return wrap('depNode'+i,hint,'<g '+attr+termAttr+'>'+body+'</g>');
}

// Dotted arrows run from each picturing element to its immediate object.
// They are correspondence guides and never contribute to the fact count.
function drawCorrespondence(trace,coords,r,only=''){
  const light=[],strong=[];
  for(const level of [1,2]){
    if(!trace.scope.pictures[level].used||only&&only!==branchName(level))continue;
    const here=depictions[level],below=depictions[level-1],tone=netTones[level];
    for(const [mask,v] of here.vertices){
      const focus=trace.masks.includes(mask);
      if(!focus&&(only||!state.allPairs&&!(recursiveView()&&asks('sign'))))continue;
      const target=below.vertices.get(mask),from=coords[v],to=coords[target];
      const steer=(level===1?-.055:.09)*outline*state.zoom;
      const curve=curveGeometry(from,to,steer,(level===2?branchRadius(r):r)*(focus?1.28:1)+2);
      const {start,end,ctrl,ang}=curve;
      const d='M'+start+' Q'+ctrl+' '+end;
      const w=focus?clamp(r*.4,1.55,2.5):.95;
      const pad=focus?inkPath(d,bg,w+2.3,'opacity=".92"'):'';
      // In 2.1515 follow the guide to the two objects it joins.
      const ends=focus&&asks('ends')?[start,end].map(pt=>circle(...pt,w*1.9,bg,'stroke="'+tone+'" stroke-width="1.65"')).join(''):'';
      const head=focus?clamp(r*1.9,6,12):4;
      const pointer=inkPath('M'+xy(head,ang+pi-.48,...end)+' L'+end+' L'+xy(head,ang+pi+.48,...end),tone,w,'stroke-linejoin="round"');
      const guide=inkPath(d,tone,w,'stroke-dasharray="'+(focus?'1.1 5':'1 4')+'" stroke-linecap="round"');
      const attrs='data-projects="'+v+'" data-object="'+target+'" data-step="'+level+'"';
      (focus?strong:light).push('<g '+attrs+' opacity="'+(focus?1:.34)+'">'+pad+guide+pointer+ends+'</g>');
    }
  }
  return '<g pointer-events="none">'+light.join('')+strong.join('')+'</g>';
}

// The names occupy the clear spaces above the two pairs of input vertices.
// Removing them leaves the two projections and all 72 selected-world links.
function depictionLabels(trace,coords,shapes,r){
  const inside=outline;
  if(state.zoom!==1)return '';
  const slim=inside<208,size=slim?12:clamp(inside*.053,14,18);
  let html=state.path?'':insideLabel('all',0,-inside+(slim?13:20),tr('topic-world'),ink,slim?12:15);
  const places=[[-.545,-.665],[-.624,-.33],[.624,-.33]];
  const titles=[state.used?slim?tr('short-pair'):tr('p-and-q'):tr('signs'),'A  ＋','B  ＋'];
  const blocks=[];
  for(const [level,[u,v]] of places.entries()){
    const x=u*inside,y=v*inside,w=(level?2.38:titles[level].length+.22)*size;
    const tone=trace.scope.pictures[level].used?netTones[level]:muted;
    blocks.push({x,y,w,h:size*1.44});
    const label='<g><rect x="'+(x-w/2)+'" y="'+(y-size*.7)+'" width="'+w+'" height="'+size*1.4+'" fill="'+bg+'" opacity=".96"/>'+
      text(x,y,titles[level],size,tone,'font-weight="600"')+'</g>';
    html+=level?wrap('zoom'+branchName(level),tr('zoom-in')+' '+branchName(level),target(x-w*.5,y-size*.75,w,size*1.5)+label):'<g pointer-events="none">'+label+'</g>';
  }
  html+=lowerLabels(trace,inside,false);
  if(state.used){
    for(const [k,mask] of [pMask,qMask].entries()){
      const [x,y]=coords[vertexOf.get(mask)],z=x+(k?1:-1)*(r+10);
      blocks.push({x:z,y,w:13,h:15});
      html+='<g pointer-events="none">'+circle(z,y,7,bg)+numText(z,y,k?'q':'p',slim?13:17,teal)+'</g>';
    }
  }
  if(inside>=250)html+=endpoints(trace,coords,shapes,r,blocks);
  return html;
}

// The caption sits below the junction inside the world on every plate.
function lowerLabels(trace,inside,namePictures=true){
  const size=inside<208?12:clamp(inside*.052,14,18);
  const names=namePictures?[-1,1].map((side,i)=>{
    const item=trace.scope.pictures[i+1];
    const label=item.used?(eastAsian()?tr('topic-proposition')+' ':'')+pictureTitles[i+1]:tr('unmapped');
    return wrap('zoom'+(i?'B':'A'),tr('zoom-in')+' '+(i?'B':'A'),text(side*.65*inside,-.25*inside,label,size,item.used?netTones[i+1]:muted));
  }).join(''):'';
  const legend=trace.scope.join.readable?'κ　A ∧ B':'κ';
  return names+'<g pointer-events="none">'+numText(0,inside*.932,legend,size,trace.scope.join.readable?teal:muted)+'</g>';
}

// Choose label positions in screen units around the selected endpoints.
// Prefer the open sector beside each dot and do not cover another node or
// arrowhead. Reserve the three titles before placing the short world names.
function endpoints(trace,coords,shapes,r,blocks){
  const font=clamp(r*2.5,12,17),h=font*1.16;
  const dots=coords.map(([x,y])=>({x,y,w:2*r+5,h:2*r+5}));
  const sample=[];
  for(const [i,role] of edgeRole){
    const {start,ctrl,end}=shapes[i];
    for(const u of [0,.18,.36,.55,.73,.88,1]){
      const [x,y]=avg(avg(start,ctrl,u),avg(ctrl,end,u),u);
      sample.push({x,y,cost:trace.slots.includes(role.slot)?24:u>.72?8:3});
    }
  }
  let html='';
  for(const [level,net] of depictions.entries())for(const mask of trace.masks){
    const v=net.vertices.get(mask),p=coords[v],name=letters[v];
    const w=font*(level===0?.87:level===1?1.1:1.26)+3;
    let best=Infinity,spot;
    for(let j=0;j<24;j++){
      const a=j*tau/24;
      const d=r*1.28+6+Math.hypot(w*Math.cos(a),h*Math.sin(a))*.5;
      const [x,y]=xy(d,a,...p);
      if(Math.hypot(Math.abs(x)+w/2,Math.abs(y)+h/2)>outline-2)continue;
      if(blocks.concat(dots).some(b=>Math.abs(x-b.x)<(w+b.w)/2&&Math.abs(y-b.y)<(h+b.h)/2))continue;
      let cost=.9*Math.abs(Math.sin(a))+Math.cos(a)*(mask===trace.from?1:-1);
      for(const s of sample){
        const dx=Math.max(0,Math.abs(x-s.x)-w*.5),dy=Math.max(0,Math.abs(y-s.y)-h*.5);
        const gap=dx*dx+dy*dy;
        if(gap<100)cost+=s.cost/(1+gap*.4);
      }
      if(cost<best){spot={x,y,w,h};best=cost}
    }
    if(!spot)continue;
    blocks.push(spot);
    const {x,y}=spot;
    html+='<rect x="'+(x-w/2)+'" y="'+(y-h/2)+'" width="'+w+'" height="'+h+'" rx="3" fill="'+bg+'" opacity=".95"/>'+numText(x,y,name,font,trace.scope.pictures[level].used?netTones[level]:muted);
  }
  return '<g pointer-events="none">'+html+'</g>';
}

// A reader can inspect every pair individually or all 32 at once. Preserve
// the selected correspondence when inspecting the underlying construction.
function depictionCaption(trace){
  $('reading').hidden=false;
  $('less').disabled=!state.paired&&!state.path&&state.zoom===1;
  $('more').disabled=false;
  $('fit').textContent=state.zoom===1?tr('overview'):Math.round(state.zoom*100)+'%';
  $('more').setAttribute('aria-label',tr('zoom-in')+' '+state.toward);
  $('reading').innerHTML='<div class="termLegend"><span><span class="scopeKey"></span>'+tr('proposition-links')+'</span><span class="guideKey">'+tr('depicts')+'</span><span><span class="keyline absent"></span>'+tr('absent')+'</span></div>';
  if(trace.links){
    const projections=frameAt(state.archive,'');
    const selected='<b style="color:'+teal+'">'+shortFact(trace.links.owner.id)+'</b>';
    const a='<span style="color:'+(projections.projectA?red:muted)+'">◆ A　'+(projections.projectA?tr('recursive-mapping'):tr('unmapped'))+'</span>';
    const b='<span style="color:'+(projections.projectB?tones[2]:muted)+'">■ B　'+(projections.projectB?tr('left-to-right'):tr('unmapped'))+'</span>';
    const guide=state.paired?tr('hint-edit-parent'):trace.links.groups.some(g=>g.items.length>1)?tr('hint-overlaps'):
      projections.projectB?tr('hint-edit-both'):tr('hint-edit-zoom');
    $('reading').innerHTML='<div class="termLegend">'+selected+a+b+'<span>'+guide+'</span></div>';
  }
  else if(trace.mask<0&&!state.allPairs)$('reading').innerHTML+='<div>'+tr('hint-outer-mapping')+'</div>';
  $('legend').innerHTML=ghost(tr('zoom-a'),'into.A')+ghost(tr('zoom-b'),'into.B')+btn(state.allPairs?tr('selected-only'):tr('all-matches'),'allPairs','aria-pressed="'+state.allPairs+'"')+
    (frameModified()?ghost(tr('reset-level'),'reset'):'');
  $('caption').innerHTML=(overview()?ghost(tr('relation-reference'),'go.2.1514'):ghost(tr('language-reference'),'go.4.001'))+
    ghost(tr('sign-reference'),'mark.'+(trace.mask<0?trace.to:trace.mask))+ghost(tr('world-reference'),'go.1.1');
}

// A and B describe complete arrangements. Their visible strokes can
// also have a local role in a p,q expression, with separate integrity.
function scopeReading(network){
  const {pictures,join}=network.scope;
  const count=Array.from(network.intact.values()).filter(Boolean).length;
  const titles=[tr('binary-conditions'),state.path?tr('local-a-depicts'):tr('a-depicts'),state.path?tr('local-b-depicts'):tr('b-depicts')];
  const rows=pictures.map((picture,level)=>{
    const tone=picture.used?netTones[level]:muted;
    const id=['use','projectA','projectB'][level];
    const symbol='<span style="color:'+tone+'">'+netShapes[level]+'</span>';
    const toggle=ghost(picture.used?tr('unmap'):tr('map'),id,'aria-label="'+(picture.used?tr('remove-projection',netName(level)):tr('restore-projection',netName(level)))+'"');
    const value=!picture.used?tr('unmapped'):level?boolWord(picture.truth):count+' / 16';
    const identity=level?' data-copy="'+branchName(level)+'" data-differences="'+picture.differenceCount+'"':'';
    const detail=level?differenceLinks(branchName(level),picture):'';
    return '<div class="scopeItem"'+identity+' data-judgment="'+level+'" data-whole="'+picture.whole+'" data-verdict="'+picture.truth+'" data-used="'+picture.used+'">'+
      '<span>'+symbol+' '+titles[level]+'</span><strong>'+value+'</strong>'+toggle+'</div>'+detail;
  }).join('');
  const result=!join.whole?tr('broken'):join.readable?boolWord(join.truth):tr('missing');
  const meld='<div class="scopeItem sum" data-conjunction="'+join.truth+'"><span>'+(state.path?tr('this-level')+'　':'')+'<i>κ　A ∧ B</i></span><strong>'+result+'</strong></div>';
  const legend='<div class="scopeHeader">'+(state.path?tr('level-number',state.path.length):tr('overview'))+'</div>';
  return legend+frameLinks()+'<div aria-live="polite">'+rows+meld+'</div>';
}
function depictionPlate(network){
  const trace=traceSelection(),{scope}=network;
  const joint=junctionLinks.includes(state.orbitEdge);
  const selected=(joint||edgeRole.get(state.orbitEdge)?.slot===trace.slot)?state.orbitEdge:wires[trace.slot];
  const orbit=(joint||trace.mask<0)?orbitReading(selected):'';
  const name=level=>'<span style="color:'+(scope.pictures[level].used?netTones[level]:muted)+'">'+netShapes[level]+'</span> '+netName(level);
  const selection=trace.mask<0?(state.traceOpen?(state.path?tr('local-links'):tr('root-links')):tr('link-matches')):tr('object-matches');
  const links=depictions.map(({vertices,links},level)=>{
    const id=links[trace.slot],on=state.bits[id];
    const label=trace.mask<0?shortFact(id):letters[vertices.get(trace.mask)];
    const edit=trace.mask<0?btn(on?tr('cut'):tr('rejoin'),'bit.'+id,'aria-label="'+netName(level)+' '+(on?tr('cut'):tr('rejoin'))+' '+shortFact(id)+'"'):
      btn(tr('inspect-object'),'object.'+vertices.get(trace.mask));
    const line='<div class="depLink"><span>'+name(level)+'</span><i style="color:'+(scope.pictures[level].used?netTones[level]:muted)+'">'+label+'</i>'+edit+'</div>';
    return line+(id===selected?orbit:'');
  }).join('');
  const options=wires.map((id,k)=>'<option value="'+id+'" '+(trace.mask<0&&trace.slot===k?'selected':'')+'>'+shortFact(id)+'</option>').join('');
  const vertices=Array.from(vertexOf,([mask,v])=>'<option value="v'+v+'" '+(trace.mask===mask?'selected':'')+'>'+letters[v]+'　'+maskNames[mask]+'</option>').join('');
  const picker='<label class="depSelect">'+selection+'<select id="wtrace" class="form-select" aria-label="'+tr('inspect-correspondence')+'"><optgroup label="'+tr('link-count')+'">'+options+
    '</optgroup><optgroup label="'+tr('object-count')+'">'+vertices+'</optgroup></select></label>';
  const broken=depictions.flatMap(({links})=>links.filter((id,k)=>!state.bits[id]&&(trace.mask>=0||trace.slot!==k)));
  const repairs=broken.length?actions(broken.map(i=>btn(tr('rejoin')+' '+shortFact(i),'bit.'+i)).join('')):'';
  const connectors=scope.join.links.map((i,k)=>'<div class="depLink"><span>'+name(k+1)+'</span><i>'+shortFact(i)+'</i>'+btn(state.bits[i]?tr('cut'):tr('rejoin'),'bit.'+i)+'</div>').join('');
  const atJoin=overview()&&state.lang.focus===pictureId(3);
  const inspect=atJoin?'<div class="which">'+tr('kappa-inputs')+'</div>'+connectors:
    '<details '+(!scope.join.whole?'open':'')+'><summary>'+tr('kappa-links')+'</summary>'+connectors+'</details>';
  const hint=state.paired?tr('hint-whole-network'):tr('hint-return-overview');
  const tracePanel=picker+links+repairs+'<div class="tiny depNote graphNote">'+hint+'</div>';
  const body=atJoin?inspect+'<details><summary>'+tr('compare-depictions')+'</summary>'+tracePanel+'</details>':tracePanel+inspect;
  return scopeReading(network)+(joint?orbit:'')+body+(overview()?languagePlate(network):'');
}
root.addEventListener('change',ev=>{
  if(ev.target.id!=='wtrace'||!(recursiveView()||overview()))return;
  const key=ev.target.value;
  if(key.startsWith('v'))traceObject(Number(key.slice(1)));else traceArrow(Number(key));
});
