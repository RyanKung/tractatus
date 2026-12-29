// The selected physical stroke and the camera are independent. An
// inspection from inside a branch backs out to the root before comparing
// the two outer pictures. Reading or editing a single local fact does not.
function inspectStroke(id,showWorld){
  const owner=strokeOwner(state.path,id);
  state.paired=false;
  state.traceOpen=true;
  state.orbitEdge=id;
  state.traceMask=-1;
  state.allPairs=false;
  if(showWorld&&(state.path||state.zoom!==1))locateFrame('');
  state.tracePath=owner.path;
  state.pin=owner.path+'@'+owner.id;
}

// Use the canonical ID even when the original click was a child alias.
function selectedCorrespondences(){
  if(!fractalView()||!state.traceOpen||pending||state.allPairs)return null;
  const id=state.orbitEdge;
  if(!junctionLinks.includes(id)&&(state.traceMask>=0||edgeRole.get(id)?.slot!==state.traceSlot))return null;
  return outerCorrespondences(state.archive,state.tracePath,strokeOwner('',id).id);
}

// An edit affects a single occurrence in the visible subtree. Reading
// the camera again keeps its directly displayed aliases synchronized.
function editCorrespondence(path){
  const trace=selectedCorrespondences();
  if(!trace?.positions.has(path)||!path.startsWith(state.path))return;
  const keyboard=surface.contains(document.activeElement);
  remember();
  state.archive=flipOccurrence(state.archive,path,trace.owner.id);
  Object.assign(state,frameAt(state.archive,state.path));
  render();save();
  if(keyboard)surface.querySelector('[data-hit="occurrence:'+path+'"]')?.focus({preventScroll:true});
}

// An address reached through A also has its own counterpart under B.
// Re-anchor there when needed. Keep an existing pair's original selection
// stable whichever end of its guide was clicked.
function visitCorrespondence(path){
  const trace=selectedCorrespondences();
  if(!trace?.positions.has(path))return;
  const pair=trace.pairs.find(p=>p.letter==='B');
  if(path&&pair){
    const current=path===pair.from.path||path===pair.to.path;
    return focusPair(current&&trace.owner.path?trace.owner.path:path,trace.owner.id);
  }
  visitPath(path);
}

// Project the physical quadratic through the same camera as every other
// edge. This is the ONLY placement step. No screen-space correction or
// minimum length is applied to a segment, including a subpixel one.
function projectedStroke(path,id){
  const local=strokeLocation(state.path,path,id);
  if(!local)return null;
  const project=point=>point.map((n,i)=>outline*(state.zoom*n+(i?state.py:state.px)));
  const start=project(local.start),ctrl=project(local.ctrl),end=project(local.end),center=project(local.center);
  const length=mDist(start,end);
  if(Math.hypot(...center)>outline-2)return null;
  return {start,ctrl,end,center,length};
}

// Resolve the visible addresses before painting the world. Every mark
// refers to a member of the original comparison, also used by its guides.
function projectCorrespondences(trace){
  const marks=[];
  for(const mark of trace.positions.values()){
    const projected=projectedStroke(mark.path,trace.owner.id);
    if(!projected)continue;
    Object.assign(mark,projected);
    mark.color=mark.selected?teal:mark.path.startsWith('A')?red:mark.path?tones[2]:teal;
    marks.push(mark);
  }
  trace.marks=marks;
  trace.groups=groupLocations(marks);
  for(const mark of marks)mark.spacing=Math.min(64,...marks.filter(m=>m!==mark).map(m=>mDist(m.center,mark.center)));
}

// A wire may appear under its parent's index. Resolve the physical owner
// before highlighting the actual shaft in either rendering pass.
function markedOccurrence(trace,frame,id){
  if(!trace?.links)return null;
  const owner=strokeOwner(frame,id);
  if(owner.id!==trace.links.owner.id)return null;
  const mark=trace.links.positions.get(owner.path);
  return mark?.center?mark:null;
}

// A very deep run may collapse to a single pixel. Merge only its hit
// targets. The addresses, real curves and individual text links survive.
function groupLocations(marks){
  const groups=[];
  for(const mark of marks){
    const near=groups.filter(group=>group.items.some(other=>mDist(other.center,mark.center)<21));
    const group=near[0]||{items:[]};
    if(!near.length)groups.push(group);
    group.items.push(mark);
    for(const merged of near.slice(1)){
      group.items.push(...merged.items);
      groups.splice(groups.indexOf(merged),1);
    }
  }
  for(const group of groups){
    const first=group.items[0];
    let prefix=first.path;
    for(const item of group.items){
      let i=0;
      while(i<prefix.length&&item.path[i]===prefix[i])i++;
      prefix=prefix.slice(0,i);
      item.group=group;
    }
    group.prefix=prefix;
    group.center=first.center;
  }
  return groups;
}

// A compact address is only a caption. Navigation and hit testing always
// use the full path, including for positions thousands of letters deep.
function traceAddress(path){
  if(!path)return tr('overview');
  if(path.length<=8)return path;
  const first=path.match(/^A+/)?.[0].length||0;
  if(first>3&&path.length-first<4)return 'A^'+first+path.slice(first);
  return path.slice(0,2)+'…'+path.slice(-2)+' · '+path.length;
}

// The sign's address determines the branch. Dotted arrows are annotations
// between actual midpoints, with B over the tree and A below it whenever
// the compared strokes are nearly level.
function comparisonArc(pair){
  const {letter,from,to,match}=pair;
  const u=from.center,v=to.center,distance=mDist(u,v);
  const attrs='data-outer-guide="'+letter+'" data-sign="'+from.path+'" data-object-path="'+to.path+'" data-match="'+match+'"';
  if(from.group===to.group||distance<22)return '<g '+attrs+' data-coincident="true"/>';
  const mid=avg(u,v),angle=delta(u,v);
  const direction=(letter==='A'?1:-1)*(u[0]<v[0]?1:-1);
  const bend=direction*Math.min(outline*.49,distance*.57);
  const control=xy(bend,angle+pi/2,...mid);
  // A guide ends on the rim of the location mark, without touching the
  // genuine endpoints. For long segments it meets the shaft at its middle.
  const inset=mark=>Math.min(distance*.23,mark.length<15?10:6);
  const start=xy(inset(from),delta(u,control),...u),end=xy(inset(to),delta(v,control),...v);
  const ang=delta(control,end);
  const color=letter==='A'?red:tones[2];
  const curve='M'+start+' Q'+control+' '+end;
  const size=clamp(distance*.12,4,8);
  const tip='M'+xy(size,ang+pi-.46,...end)+' L'+end+' L'+xy(size,ang+pi+.46,...end);
  const [x,y]=avg(avg(start,control),avg(control,end));
  const name=letter+(match?' =':' ≠');
  const visible=distance>49&&Math.hypot(Math.abs(x)+15,Math.abs(y)+10)<outline-3;
  if(visible)pair.badge={x,y,w:31,h:19};
  return '<g '+attrs+' pointer-events="none">'+inkPath(curve,bg,4.4,'opacity=".92"')+
    inkPath(curve,color,1.9,'stroke-dasharray="1 4.5" stroke-linecap="round"')+
    inkPath(tip,color,1.9,'stroke-linejoin="round"')+
    (visible?text(x,y,name,outline<195?12:15,color,'class="routeLabel"'):'')+'</g>';
}

// The pin is an annotation, not a second depiction. Its center is always
// the exact quadratic midpoint. A double ring identifies the selection.
function locationMark(mark,id){
  const {path,center:[x,y],start,ctrl,end,length,on,selected,group,color}=mark;
  const tiny=length<15,cluster=group.items.length>1;
  const attrs=' data-x="'+x+'" data-y="'+y+'" data-on="'+on+'" data-origin="'+selected+'"';
  if(cluster)return '<g data-cluster-member="'+path+'@'+id+'"'+attrs+'/>';
  const radius=tiny?6.6:4.5;
  let pin='';
  if(tiny||!on||selected){
    if(selected)pin+=circle(x,y,radius+3,bg,'stroke="'+color+'" stroke-width="1.6"');
    pin+=circle(x,y,radius,bg,'stroke="'+color+'" stroke-width="2"');
    pin+=on?circle(x,y,radius-2.1,color):line([x-radius*.7,y+radius*.7],[x+radius*.7,y-radius*.7],color,1.8);
  }
  const hint=(path||tr('overview'))+'　'+shortFact(id)+'　'+(on?tr('cut'):tr('rejoin'));
  const diameter=Math.min(mark.spacing-1,matchMedia('(pointer:coarse)').matches?43:26);
  // The only extra path over a resolved shaft is a transparent hit area.
  const d='M'+start+' Q'+ctrl+' '+end;
  const hit=tiny?circle(x,y,diameter/2,'transparent'):inkPath(d,'transparent',diameter,'stroke-linecap="round" pointer-events="stroke"');
  return '<a href="#p-'+state.id+'" role="button" class="routeStroke cursor-interaction" data-hit="occurrence:'+path+
    '" data-correspondence="'+path+'@'+id+'"'+attrs+' aria-label="'+hint+'">'+pin+hit+'</a>';
}

// When the resolution cannot separate multiple occurrences, magnify
// their common branch rather than guessing which one to edit.
function groupPin(group){
  if(group.items.length===1)return '';
  const {prefix,center:[x,y]}=group;
  const label=tr('zoom-positions',prefix||tr('overview'),group.items.length);
  return '<a class="traceName cursor-interaction" href="#p-'+state.id+'/'+prefix+'" data-hit="focusGroup:'+prefix+'" aria-label="'+label+'">'+
    circle(x,y,14,'transparent')+circle(x,y,9,bg,'stroke="'+ink+'" stroke-width="1.6"')+
    text(x,y,group.items.length,12,ink)+'</a>';
}

// Text and leaders can move for legibility. The search only chooses a
// LABEL position, never geometry or an edit target. Leaders start at
// each address's true center, even when several fall on one pixel.
function traceNames(marks,pairs,paired){
  const font=outline<194?11.5:clamp(outline*.054,13,16);
  const avoid=pairs.filter(p=>p.badge).map(p=>p.badge);
  for(const {start,end,ctrl,center,length} of marks){
    const padding=length<15?28:23;
    avoid.push({x:center[0],y:center[1],w:padding,h:padding});
    if(length>=15)for(const t of [0,.25,.75,1]){
      const [x,y]=avg(avg(start,ctrl,t),avg(ctrl,end,t),t);
      avoid.push({x,y,w:20,h:20});
    }
  }
  let leaders='',labels='';
  for(const mark of marks){
    const {path,center:[cx,cy],color}=mark;
    const label=traceAddress(path),w=font*(path?label.length*.75:2.2)+6,h=font+8;
    let best=Infinity,spot;
    for(const side of cy<0?[-1,1]:[1,-1]){
      for(let row=0;row<4;row++)for(const shift of [0,-1,1,-2,2]){
        const y=clamp(cy+side*(font+13+row*(h+4)),-outline+h,outline-h);
        const bound=Math.sqrt(Math.max(0,(outline-4)**2-(Math.abs(y)+h*.5)**2))-w*.5;
        const x=clamp(cx+shift*w*.48,-Math.max(0,bound),Math.max(0,bound));
        const overlap=avoid.reduce((cost,b)=>cost+Math.max(0,(b.w+w)/2+3-Math.abs(b.x-x))*
          Math.max(0,(b.h+h)/2+2-Math.abs(b.y-y)),0);
        const cost=Math.abs(x-cx)+row*h*.65+6*overlap+Math.max(0,-bound)*55;
        if(cost<best){best=cost;spot={x,y,w,h}}
      }
    }
    avoid.push(spot);
    const {x,y}=spot;
    const d=mDist([x,y],mark.center),angle=delta(mark.center,[x,y]);
    if(d>18)leaders+=line(xy(10,angle,cx,cy),xy(h*.43,angle+pi,x,y),color,1.05,'opacity=".8"');
    const other=path&&paired;
    const name=(other?tr('zoom-together',path,counterpart(path)):tr('zoom-in')+' '+(path||tr('overview')))+'　'+(mark.on?tr('solid-line'):tr('dashed-line'));
    labels+='<a class="traceName cursor-interaction" href="#p-'+state.id+(path?'/'+path:'')+
      '" data-hit="visitStroke:'+path+'" aria-label="'+name+'">'+target(x-w*.5,y-h*.5,w,h)+
      text(x,y,label,font,color,'class="routeLabel"')+'</a>';
  }
  return {labels,leaders:'<g pointer-events="none">'+leaders+'</g>'};
}

// Only draw comparisons whose two physical occurrences are in view.
// Following a path therefore cannot import a sibling into its subtree.
function drawOuterCorrespondences(trace){
  const {owner,marks,groups,pairs}=trace;
  const visible=pairs.filter(({from,to})=>from.center&&to.center);
  const guides=visible.map(comparisonArc).join('');
  const {labels,leaders}=traceNames(marks,visible,pairs.some(p=>p.letter==='B'));
  return '<g class="outerTrace">'+guides+leaders+marks.map(m=>locationMark(m,owner.id)).join('')+
    groups.map(groupPin).join('')+labels+'</g>';
}
