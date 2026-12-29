// Two simultaneous foci in the original address space. Only the suffix
// changes when following an inner branch. Root truth and the current
// stroke are still read from the same archive as the uniform projection.
function focusPair(path,id=strokeOwner('',state.orbitEdge).id){
  if(!/^[AB]+$/.test(path)||!treeStrokes.includes(id)||(!fractalView()&&state.view!=='matrix'))return;
  if(!frameAt(state.archive,'').projectB)return;
  remember();
  if(state.paired&&state.tracePath.length>path.length)state.toward=state.tracePath[path.length];
  else if(path.length>1)state.toward=path.at(-1);
  if(state.path||state.zoom!==1)locateFrame('',state.view==='matrix');
  // A single-block lens cannot represent both branches or their ancestors.
  state.matrixLens=false;
  state.traceSlot=edgeRole.get(id)?.slot??state.traceSlot;
  inspectStroke(id,false);
  state.tracePath=path;state.pin=factAddress(path,id);
  state.paired=true;
  // save() updates the old deep link to reflect the shared root camera.
  render();save();
}

// Each ancestor and each small sibling is a real navigation target.
// Tapping either enlarged name returns both branches to uniform scale.
function followPair(path){
  if(!state.paired||!/^[AB]+$/.test(path))return;
  if(path.slice(1)===state.tracePath.slice(1))return visitPath('');
  focusPair(state.tracePath[0]+path.slice(1));
}

// Accumulate short wheel or pinch events before stepping one level.
// The last path records which child to re-enter on a reversal.
let pairedGesture={time:0,amount:0,letter:''};
function scalePair(factor,letter){
  const now=performance.now(),step=Math.log(factor)/Math.log(1/childScale);
  if(now-pairedGesture.time>240||pairedGesture.letter!==letter||pairedGesture.amount*step<0)
    pairedGesture.amount=0;
  pairedGesture.time=now;pairedGesture.letter=letter;pairedGesture.amount+=step;
  if(Math.abs(pairedGesture.amount)<.55)return;
  pairedGesture.amount=0;
  if(step<0)stepOut();else stepInto(letter);
}

// Resolve a child from the local coordinates of either enlarged branch.
// Outside the branches the wheel remains available to the reader.
function pairLetterAt(clientX,clientY){
  const pt=new DOMPoint(clientX,clientY).matrixTransform(surface.getScreenCTM().inverse());
  for(const node of surface.querySelectorAll('[data-pair-focus]')){
    const {x,y,width,height}=node.getBBox();
    if(pt.x>=x&&pt.x<=x+width&&pt.y>=y&&pt.y<=y+height)return pt.x<x+width/2?'A':'B';
  }
  return '';
}

// A zoom gesture directly on a marked end (or its name) chooses the
// B correspondence. Gestures elsewhere keep ordinary single-branch zoom.
function pairAt(clientX,clientY){
  if(state.paired||!state.traceOpen)return '';
  const hit=document.elementFromPoint(clientX,clientY)?.closest('[data-hit]')?.dataset.hit||'';
  const path=/^(?:occurrence|visitStroke):([AB]+)$/.exec(hit)?.[1];
  if(!path)return '';
  const trace=selectedCorrespondences();
  return trace?.positions.has(path)&&trace.pairs.some(p=>p.letter==='B')?path:'';
}

// Both projections retain the same explicit ancestors. When the address
// exceeds the display budget only the middle run is folded. The address
// used for reading and editing is never shortened.
function pairLevels(depth){
  return depth<=9?Array.from({length:depth},(_,i)=>i+1):
    [1,2,depth-5,depth-4,depth-3,depth-2,depth-1,depth];
}

// Focus + context layout. A frame reserves a band for its own core,
// gives the next band to the child on the requested side and compresses
// the other child beside it. All coordinates below are in one world SVG.
// Both halves have the same geometry up to one horizontal translation.
function pairLayout(width,suffix){
  const w=Math.min(width,784),cx=width/2,compact=w<435;
  const gutter=compact?20:34,margin=compact?6:12;
  const span=(w-gutter)/2-margin;
  const rootScale=Math.min(146,w*.205),top=rootScale*.59+51;
  const row=clamp(w*.063,29,41),font=clamp(w*.024,11,15);
  // Keep all six steps in view on a phone. For much longer paths give
  // the intervening run a fold with its exact length and full address.
  const depth=suffix.length+1;
  const levels=pairLevels(depth);
  const inset=span*.22/Math.max(5,levels.length-1);
  const head=compact?30:38;
  const leafScale=(span-inset*(levels.length-1))*.86;
  const foot=clamp(w*.06,34,46);
  const leafTop=top+row*(levels.length-1);
  const bottom=leafTop+head+leafScale*.94+foot;
  const height=Math.ceil(bottom+levels.length*2+42);
  // A core uses the original vertex coordinates around its own centre.
  const root={path:'',x:cx,y:top*.5+9,scale:rootScale,join:[cx,height-24]};
  function branch(letter){
    const address=letter+suffix;
    let left=letter==='A'?cx-gutter/2-span:cx+gutter/2,right=left+span;
    const chain=[];
    for(const [i,level] of levels.entries()){
      const path=address.slice(0,level),next=address[level],x=(left+right)/2;
      const y=top+i*row,leaf=!next,scale=leaf?leafScale:row*.95;
      const center=leaf?y+head+scale*.294:y+row*.5;
      const node={path,x,y:center,scale,left,right,top:y,bottom:bottom+(levels.length-1-i)*2,
        leaf,skip:i?level-levels[i-1]-1:0};
      if(next){
        // A goes to the left, B to the right. The sibling always sits
        // on the other side of the departing parent.
        const dir=next==='A'?-1:1;
        const sibling=next==='A'?'B':'A';
        node.side={path:path+sibling,x:x-dir*(right-left)*.35,y:center,scale:row*.60};
        node.label=x+dir*(right-left)*.32;
        node.join=[x-dir*(right-left)*.23,center+row*.32];
        left+=inset*(dir===1?.90:.10);right-=inset*(dir===1?.10:.90);
      }else{
        const childY=center+scale*.46;
        for(const c of ['A','B'])node[c]={path:path+c,x:x+(c==='A'?-1:1)*scale*.269,y:childY,scale:scale*.365};
        node.join=[x,center+scale*.66];
      }
      chain.push(node);
    }
    for(let i=0;i<chain.length-1;i++){
      const n=chain[i],child=chain[i+1];
      n[n.side.path.at(-1)]=n.side;
      n[address[n.path.length]]=child;
    }
    return chain;
  }
  const left=branch('A'),right=branch('B');
  root.A=left[0];root.B=right[0];
  return {root,left,right,w,cx,height,compact,row,font,head};
}

// An alias in a parent is the same vertex as the one in the child's
// core. Resolve that identity before routing any ordinary or κ edge.
function pairVertex(node,v){
  if(v===junction)return node.join;
  const role=vertexRole.get(v);
  const frame=role.level?node[branchName(role.level)]:node;
  const [u,t]=worldCoords[vertexOf.get(role.mask)];
  return [frame.x+u*frame.scale,frame.y+(t+.434)*frame.scale];
}

// Use one quadratic for the real stroke, its arrow and the hit target.
// This also works for inputs to κ whose source is a child vertex.
function pairCurve(node,id){
  const edge=edges[id],start=pairVertex(node,edge.a),end=pairVertex(node,edge.b);
  const d=mDist(start,end);
  const ctrl=xy(edge.arc*node.scale,delta(start,end)+pi/2,...avg(start,end));
  const center=avg(avg(start,ctrl),avg(ctrl,end));
  return {start,end,ctrl,center,length:d,d:'M'+start+' Q'+ctrl+' '+end};
}

// Preserve the root inventory. Its two child cores are aliases of root
// edges 74–121 and are emitted only inside their owners' groups. Deeper
// occurrences have addresses of their own and no second root edge ID.
function pairIdentity(path,id){
  const alias=path.length<=1?addressGroups[path===''?0:path==='A'?1:2].links.get(id):undefined;
  return alias===undefined?'data-address="'+path+'@'+id+'"':identityOf(edges[alias],alias);
}

// The same link helper handles a small branch, its ancestor or a full
// address. Labels navigate the tree, never change the existence bits.
function pairLink(path,label,body){
  return '<a class="pairLink cursor-interaction" data-hit="pairPath:'+path+'" href="#p-'+state.id+'/'+path+'" aria-label="'+label+'">'+body+'</a>';
}

// Each recursively nested group contributes its own 24 wires exactly
// once. Miniature cores are aggregated into two paths for legibility.
function pairCore(node,tone,focusId,kind){
  const {path,scale}=node,frame=frameAt(state.archive,path);
  const big=kind==='focus',root=kind==='root',small=kind==='side';
  const color=frame.used?tone:muted;
  const radius=big?clamp(scale*.021,2,5):clamp(scale*.026,.62,3.5);
  const thick=big?clamp(scale*.006,.9,1.6):clamp(scale*.014,.52,1.3);
  let solid='',dashed='',individual='',nodes='',hits='';
  for(const id of wires){
    if(big&&id===focusId)continue;
    const {d}=pairCurve(node,id);
    if(path.length<=1||big){
      const style=frame.bits[id]?'opacity=".64"':'stroke-dasharray="2 3"';
      individual+=inkPath(d,color,thick,pairIdentity(path,id)+' '+style);
    }else if(frame.bits[id])solid+=d;else dashed+=d;
    // The full-size copies also expose all other strokes for selection.
    if(big||root){
      const action=root?'depEdge'+id:'pairWire:'+path+':'+id;
      hits+=wrap(action,(path||tr('overview'))+'　'+shortFact(id),inkPath(d,'transparent',big?7:5,'pointer-events="stroke"'));
    }
  }
  for(const v of vertexOf.values()){
    const [x,y]=pairVertex(node,v);
    nodes+=circle(x,y,radius,color);
  }
  const group='<g data-core="'+path+'" opacity="'+(big?.55:root?.74:small?.63:.9)+'">'+
    individual+inkPath(solid,color,thick,'opacity=".64"')+inkPath(dashed,color,thick,'stroke-dasharray="2 3"')+nodes+hits+'</g>';
  return group;
}

// Draw the existing connections between a given core and its children.
// The two inputs at κ can also be selected as the comparison itself.
function pairFork(node,tone,focusId,folded=false){
  const {path,join,leaf}=node,frame=frameAt(state.archive,path);
  let links='';
  for(const id of [124,126,127,128,...junctionLinks]){
    if(leaf&&id===focusId)continue;
    const edge=edges[id],to=vertexRole.get(edge.b);
    const child=to?.level?node[branchName(to.level)]:node[branchName(vertexRole.get(edge.a).level)];
    // A fold represents omitted levels. Never draw a parent edge to an
    // unrelated grandchild merely because the intervening ink is tiny.
    if(child.path.length!==path.length+1)continue;
    const {d}=pairCurve(node,id);
    links+=inkPath(d,junctionLinks.includes(id)?teal:tone,leaf?1.06:.86,
      pairIdentity(path,id)+' opacity="'+(folded?.42:.28)+'"'+(frame.bits[id]?'':' stroke-dasharray="2 3"'));
  }
  const {truth}=languageScope(state.archive,path).join;
  return '<g pointer-events="none">'+links+circle(...join,leaf?2.4:1.45,truth?teal:bg,
    'stroke="'+teal+'" stroke-width=".9" data-join="'+truth+'"')+'</g>';
}

// Reflow the root's ordinary objects around the two expanded branches.
// The child aliases remain attached to the original root edges.
function pairedRoot(plan){
  const {root,cx,w,height}=plan;
  const xs=w*.49,coords=worldCoords.map(([u,v],i)=>{
    if(vertexRole.has(i)||i===junction)return pairVertex(root,i);
    if(i===26||i===27||i===25)return [cx+(i===26?-.62:i===27?.62:.3)*xs,height-17];
    return [cx+u*xs,root.y+v*root.scale*.45];
  });
  let ambient='',objects='';
  for(const [i,e] of edges.entries()){
    if(edgeRole.has(i)||junctionLinks.includes(i)||[124,126,127,128].includes(i))continue;
    const start=coords[e.a],end=coords[e.b];
    const bend=xy(e.arc*root.scale,delta(start,end)+pi/2,...avg(start,end));
    let curve='M'+start+' Q'+bend+' '+end;
    // Long return wires skirt the expanded inscription. Their actual
    // source and destination remain those of the root graph.
    if(Math.abs(start[1]-end[1])>height*.45){
      const upper=start[1]<end[1]?start:end;
      const side=upper[0]<cx?-1:1;
      const rim=cx+side*(w/2-(plan.compact?4:8));
      const y1=plan.left[0].top-6,y2=height-33;
      const rail=(start===upper?[y1,y2]:[y2,y1]).map(y=>[rim,y]);
      curve='M'+start+' Q'+[rim,start[1]]+' '+rail[0]+' L'+rail[1]+' Q'+[rim,end[1]]+' '+end;
    }
    ambient+=inkPath(curve,muted,.79,identityOf(e,i)+(state.bits[i]?'':' stroke-dasharray="2 3"'));
  }
  for(const [i,p] of coords.entries()){
    if(!vertexRole.has(i)&&i!==junction)objects+=wrap('node'+i,tr('object')+' '+letters[i],circle(...p,2.3,muted));
  }
  return '<g opacity=".21" pointer-events="none">'+ambient+'</g>'+objects+
    pairFork(root,muted,-1)+pairCore(root,teal,-1,'root')+
    text(cx,15,tr('topic-world'),plan.font,ink,'class="pairName"')+text(cx,height-12,'κ　A ∧ B',12,teal,'class="pairName"');
}

// A small sibling still contains the genuine core at that address. Its
// adjoining label descends to the same suffix on both sides of the world.
function pairSmall(node,tone,font,large){
  const {path,x,y,scale}=node;
  const half=large?scale*.61:15;
  const label=large?text(x,y+scale*.37+7,path.at(-1),font,tone,'class="pairChild"'):'';
  const ink=target(x-half,y-half*.68,2*half,large?half*1.6:22)+pairCore(node,tone,-1,'side')+label;
  return '<g data-subtree="'+path+'">'+pairLink(path,tr('expand-together',path,counterpart(path)),ink)+'</g>';
}

// The selected wire lives inside the group's actual core, replacing its
// batched stroke. Only this address is toggled by mouse, touch or Space.
function pairTarget(node,mark,id,tone,plan){
  const {path}=node,{start,end,ctrl,center,d,length}=pairCurve(node,id);
  mark.center=center;
  const r=clamp(node.scale*.026,2.7,5.3),weight=clamp(node.scale*.021,2.5,4.4);
  const dir=delta(ctrl,end),tip=xy(r+.5,dir+pi,...end);
  const size=clamp(length*.18,3,9);
  const head='M'+xy(size,dir+pi-.52,...tip)+' L'+tip+' L'+xy(size,dir+pi+.52,...tip);
  let inkStroke=inkPath(d,bg,weight+3)+inkPath(d,tone,weight,pairIdentity(path,id)+' data-physical-stroke="'+path+'@'+id+
    '" stroke-linecap="round"'+(mark.on?'':' stroke-dasharray="'+Math.min(5,length*.16)+' '+Math.min(6,length*.19)+'"'))+
    inkPath(head,tone,Math.max(1.4,weight*.63),'stroke-linejoin="round"');
  const {a,b}=edges[id];
  for(const [p,v,side] of [[start,a,-1],[end,b,1]]){
    const name=letters[v];
    const labelX=clamp(p[0]+side*(r+6),node.left+6,node.right-6);
    const labelY=p[1]+(v===junction?-1:side)*(r+5);
    inkStroke+=circle(...p,r+1.8,bg)+circle(...p,r,tone)+
      text(labelX,labelY,name,plan.compact?12:15,ink,'class="pairEnd"');
  }
  const hint=path+'　'+shortFact(id)+'　'+(mark.on?tr('cut'):tr('rejoin'));
  return '<a class="pairTarget cursor-interaction" href="#p-'+state.id+'" role="button" data-hit="occurrence:'+path+
    '" data-correspondence="'+path+'@'+id+'" data-origin="'+mark.selected+'" data-x="'+center[0]+'" data-y="'+center[1]+
    '" data-on="'+mark.on+'" aria-label="'+hint+'">'+inkStroke+
    inkPath(d,'transparent',matchMedia('(pointer:coarse)').matches?40:22,'stroke-linecap="round" pointer-events="stroke"')+'</a>';
}

// Emit each prefix before entering its child, with an outline embracing
// the whole remainder. Both terminal branches use one shared scale.
function pairedBranch(plan,chain,mark,id,tone){
  const {compact,font,row}=plan;
  let html='';
  for(const node of chain){
    const {path,top,bottom,left,right,leaf,x,y,side}=node;
    const w=right-left,r=leaf?12:9;
    const attr=' data-subtree="'+path+'" data-ancestry="'+path+'"';
    html+='<g'+attr+'><rect x="'+left+'" y="'+top+'" width="'+w+'" height="'+(bottom-top)+'" rx="'+r+
      '" fill="'+tone+'" fill-opacity="'+(leaf?.044:.013)+'" stroke="'+tone+'" stroke-opacity="'+(leaf?.62:.28)+'" stroke-width="'+(leaf?1.35:.85)+'"'+
      (leaf?' data-pair-focus="'+path+'"':'')+'/>';
    html+=pairFork(node,tone,id,!leaf);
    if(!leaf){
      const prefix=node.skip?'… +'+(node.skip+1):path.length<=5?path:path.length+'·'+path.at(-1);
      const label=target(node.label-w*.164,top,w*.328,row)+text(node.label,y,prefix,font,tone,'class="pairPrefix"')+
        pairCore(node,tone,id,'parent');
      html+=pairLink(path,tr('return-together',path,counterpart(path)),label);
      html+=pairSmall(side,muted,font,false);
      continue;
    }
    const labelY=top+plan.head*.46;
    const label=target(left+2,top+2,w-4,plan.head-3)+
      text(x,labelY,traceAddress(path),compact?11.5:clamp(w*.074,15,18),tone,'class="pairName"');
    html+=pairLink(path,tr('overview-together',path,counterpart(path)),label);
    html+=pairCore(node,tone,id,'focus');
    html+=pairSmall(node.A,red,font,true)+pairSmall(node.B,tones[2],font,true);
    html+=pairTarget(node,mark,id,tone,plan);
    const stateWord=mark.on?tr('solid-line'):tr('dashed-line');
    html+=text(x,bottom-(compact?12:16),stateWord,compact?11:14,tone,'class="pairState"');
  }
  return html+'</g>'.repeat(chain.length);
}

// A dotted relation joins the two enlarged physical facts. It stays
// clear of the letters and carries only this pair's equality, never the
// truth of the outer proposition.
function pairGuide(pair,plan){
  const {from,to,match}=pair;
  const u=from.center,v=to.center;
  const [a,b]=[u[0]-7,v[0]+7],y=u[1];
  const bend=clamp((a-b)*.12,10,28);
  const center=(a+b)/2,curve='M'+a+','+y+' Q'+center+','+(y-2*bend)+' '+b+','+y;
  const d=delta([center,y-2*bend],[b,y]);
  const tip='M'+xy(6,d+pi-.48,b,y)+' L'+[b,y]+' L'+xy(6,d+pi+.48,b,y);
  const t=(a-plan.cx)/(a-b),ey=y-4*t*(1-t)*bend;
  return '<g pointer-events="none" data-outer-guide="B" data-sign="'+from.path+'" data-object-path="'+to.path+'" data-match="'+match+'">'+
    inkPath(curve,bg,3.4,'opacity=".82"')+inkPath(curve,tones[2],1.75,'stroke-dasharray="1 4" stroke-linecap="round"')+
    inkPath(tip,tones[2],1.8)+circle(plan.cx,ey,plan.compact?9:13,bg)+
    text(plan.cx,ey,match?'=':'≠',plan.compact?17:22,ink,'font-weight="600"')+'</g>';
}

// One SVG, one application state, one frame at the root. The unexpanded
// projection is omitted here so no alias can remain at the old scale.
function paintPairedWorld(trace){
  const pair=trace.links.pairs.find(p=>p.letter==='B');
  const plan=pairLayout(width,pair.to.path.slice(1));
  const {height,cx,w}=plan;
  origin=[cx,height/2];outline=w/2;
  surface.setAttribute('viewBox','0 0 '+width+' '+height);
  surface.style.height=height+'px';
  surface.style.touchAction='none';
  surface.dataset.reading=recursiveView()?'recursive':'language';
  const border='<rect x="'+(cx-w/2+1)+'" y="1" width="'+(w-2)+'" height="'+(height-2)+
    '" rx="'+Math.min(48,w*.076)+'" fill="'+bg+'" stroke="'+pale+'"/>';
  const left=pairedBranch(plan,plan.left,pair.to,trace.links.owner.id,red);
  const right=pairedBranch(plan,plan.right,pair.from,trace.links.owner.id,tones[2]);
  surface.innerHTML='<g class="pairedWorld">'+wrap('space',tr('back-overview'),border)+pairedRoot(plan)+left+right+pairGuide(pair,plan)+'</g>';
  depictionCaption(trace);
}
