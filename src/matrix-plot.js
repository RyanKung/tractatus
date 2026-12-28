/**
 * Render one projection of the reader's live graph into a square SVG.
 * Camera and archive are read-only. A frame alias selects the same address
 * as a graph stroke. Only the calling reader changes the camera or its bits.
 * The returned mark records, hitAt() and trace() share one layout until
 * the next redraw. All measurements are CSS pixels in this local viewport.
 */
function matrixPlot(paper,options){
  const {camera='',archive={},width,lens=false,pair=null,emphasis=new Set(),reading={}}=options;
  const fg='var(--fg)',bg='var(--bg)',quiet='var(--mut)';
  const color={root:'var(--sea)',A:'var(--verm)',B:'var(--violet)',other:quiet};
  const contrasts=(ink,portion)=>'color-mix(in srgb,'+ink+' '+portion+'%,'+bg+')';
  // Resolve aliases by vertex role, including ordinary links that cross
  // the central block boundary and the two strokes terminating at κ.
  const roles=addressGroups.map(group=>group.suffix),children=roles.slice(1);
  const factualIds=addressGroups[0].links;
  const addr=f=>f.path+'@'+f.id;
  const keyFor=(path,v)=>path+':'+v;
  const isWire=id=>treeStrokes.includes(id);
  const localIds=[...vertexOf.values(),junction];
  for(let i=0;i<detailCoords.length;i++)if(!localIds.includes(i))localIds.push(i);

  /** Relative endpoint name, e.g. A·k; the mark itself keeps the absolute path. */
  function pointName(point){
    const suffix=point.path.slice(camera.length);
    if(pair&&suffix.length>9)return compactPath(suffix)+'·'+letters[point.v];
    return (suffix?suffix+'·':'')+letters[point.v];
  }

  /** Express primed vertices as their actual, unprimed child addresses. */
  function endpoint(prefix,v){
    const place=vertexRole.get(v);
    if(!place?.level)return {path:prefix,v};
    return {path:prefix+roles[place.level],v:vertexOf.get(place.mask)};
  }

  // Rows and columns share the very same intervals. A pair has one root
  // and two disjoint ranges, both using the same list of suffix steps.
  const origin=pair?(width<400?40:52):width<400?24:32,size=width-origin-5;
  const margin=pair?origin/2:origin;
  const localShare=.46,childShare=(1-localShare)/2;
  const frames=new Map(),nodes=new Map(),bands=[];
  const marks=[],direct=[],guides=[],lookup=new Map(),cellByKey=new Map();
  const foci=pair?[pair.object,pair.sign]:[];
  const levels=pair?pairLevels(pair.object.length):[];
  // A root band precedes the A and B intervals. At each magnified step
  // reserve space for the parent's objects AND for its other child.
  const rootBand=size*.085,span=(size-rootBand)/2;
  const step=span*.32/Math.max(5,levels.length-1);

  /** Compute local, left-child and right-child widths in that order. The
   * two routes have identical proportions. Only the first letter differs.
   * Folded ancestors consume a real interval at their retained prefix. */
  function split(path,extent,route){
    if(lens)return [extent,0,0];
    if(pair&&!path)return [rootBand,span,span];
    if(route>=0){
      if(route===levels.length-1)return [extent*.72,extent*.14,extent*.14];
      const core=step*.56,sibling=step-core;
      return foci[0][path.length]==='A'?[core,extent-step,sibling]:[core,sibling,extent-step];
    }
    return [extent*localShare,extent*childShare,extent*childShare];
  }

  /** Assign a contiguous address interval to every visible block. Children
   * share the same frame objects for the DOM tree, drawing and hit testing. */
  function branch(path,left,extent,depth,parent=null,route=-1){
    const [side,a,b]=split(path,extent,route);
    const pitch=side/localIds.length,ends=[left,left+side,left+side+a,left+extent];
    const terminal=route>=0&&route===levels.length-1;
    const tone=depth?color[route>=0?path[0]:path.at(-1)]:color.root;
    const frame={path,left,extent,side,pitch,ends,depth,tone,parent,route,terminal,...frameAt(archive,path)};
    frames.set(path,frame);
    for(const [idx,v] of localIds.entries()){
      const band={path,v,center:left+pitch*(idx+.5),pitch};
      nodes.set(keyFor(path,v),band);
      bands.push(band);
    }
    // Paint every ancestor, its sibling and the two children at each
    // focus. Deeper copies are limited by resolution, not truth depth.
    if(!lens&&(!depth||route>=0||a>=8)){
      for(const [i,which] of children.entries()){
        let child=path+which,next=-1;
        if(pair&&!depth)next=0;
        else if(route>=0&&!terminal&&which===foci[0][path.length]){
          next=route+1;
          child=path[0]+foci[0].slice(1,levels[next]);
        }
        branch(child,ends[i+1],i?b:a,child.length-camera.length,frame,next);
      }
    }
    return frame;
  }
  const main=branch(camera,origin,size,0);

  /** Insert only one mark per physical source/destination pair. */
  function add(mark){
    const row=nodes.get(keyFor(mark.from.path,mark.from.v));
    const col=nodes.get(keyFor(mark.to.path,mark.to.v));
    if(!row||!col)return;
    const key=keyFor(row.path,row.v)+'/'+keyFor(col.path,col.v);
    if(cellByKey.has(key))return;
    const item={...mark,row,col,x:col.center,y:row.center,w:col.pitch,h:row.pitch};
    marks.push(item);
    cellByKey.set(key,item);
    if(item.map)guides.push(item);
    else lookup.set(addr(item),item);
  }

  // A full frame has 101 owned links. The other 48 aliases are the
  // actual child strokes; use their marks instead of duplicating them.
  for(const frame of frames.values()){
    const {path,depth,bits}=frame;
    for(const id of factualIds.keys()){
      const {a,b}=edges[id],primary=isWire(id);
      const from=endpoint(path,a),to=endpoint(path,b);
      add({path,id,depth,from,to,on:bits[id],primary,tone:primary?frame.tone:color.other});
    }
  }
  for(const alias of edges.keys()){
    const item=lookup.get(factAddress(camera,alias));
    if(!item)continue;
    item.alias=alias;
    item.emphasis=emphasis.has(alias);
    item.tone=reading.colors?.get(alias)||item.tone;
    direct.push(item);
  }

  /** Projection guides have independent identities and no editable bit.
   * A withdrawal suppresses only this projection, never the underlying
   * strokes or a later picture taking those strokes as its object.
   */
  function correspond(frame,suffix){
    for(const letter of children){
      if(!frame['project'+letter])continue;
      const {sign,object}=projectAddress(frame.path,letter,suffix);
      for(const v of vertexOf.values()){
        add({path:frame.path,letter,suffix,depth:frame.depth,id:'map'+letter+suffix+':'+v,
          from:{path:sign,v},to:{path:object,v},map:true,on:true,tone:color[letter]});
      }
    }
  }
  if(!lens){
    for(const frame of frames.values())if(frames.has(frame.path+'A'))correspond(frame,'');
    // The same substitution acts on every visible suffix. Shared pairs
    // such as AA ↦ A have only one diamond even with two readings.
    // B·s and A·s can both be visible even if the interval for s has
    // been compressed. Derive each candidate from its sign, not from s.
    const suffixes=new Set();
    for(const frame of frames.values()){
      if(frame.depth>1&&(frame.pitch>=.35||frame.terminal))suffixes.add(frame.path.slice(camera.length+1));
    }
    for(const suffix of suffixes)correspond(main,suffix);
  }

  // All layers use the same coordinates. Geometry and hit testing agree
  // even when the two endpoints have different parents and cell pitches.
  const ns='http://www.w3.org/2000/svg';
  /** Create an SVG node without parsing branch names or labels as markup. */
  function drawTo(parent,tag,attrs={},text){
    const el=document.createElementNS(ns,tag);
    for(const [name,value] of Object.entries(attrs))el.setAttribute(name,value);
    if(text!==undefined)el.textContent=text;
    parent.append(el);
    return el;
  }
  /** A rectangular area in SVG coordinates, used for cells and block masks. */
  function box(layer,x,y,w,h,fill,attrs={}){
    return drawTo(layer,'rect',{x,y,width:w,height:h,fill,...attrs});
  }
  /** Place a centered axis label at the exact row or column center. */
  function word(layer,x,y,label,size,fill=fg,attrs={}){
    return drawTo(layer,'text',{x,y,fill,'font-size':size,...attrs},label);
  }
  /** Stroke a path without implicitly filling an open arrow or series of gridlines. */
  function rule(layer,d,stroke,width=1,attrs={}){
    return drawTo(layer,'path',{d,stroke,'stroke-width':width,fill:'none',...attrs});
  }
  /** Draw diagonal blocks with short labels and faint off-diagonal grid extensions. */
  function panel(layer,frame){
    const {left:p,ends:e,extent:z,side:s,pitch:q,depth:d,tone:t}=frame;
    // The parent group encloses precisely its descendant intervals.
    const m=frame.group=drawTo(frame.parent?.group||layer,'g',{
      'data-block':frame.path||'root','data-left':p,'data-extent':z
    });
    if(frame.terminal)m.setAttribute('data-pair-focus',frame.path);
    if(pair&&frame.route>=0){
      const skip=frame.depth-frame.parent.depth-1;
      if(skip)m.setAttribute('data-fold',skip);
    }
    const grid=contrasts(t,d===0?15:20);
    const inset=d===0||frame.route>=0?0:Math.min(1.7,z/110);
    box(m,p+inset,p+inset,z-inset*2,z-inset*2,contrasts(t,d===0?1.7:5),{
      stroke:contrasts(t,frame.terminal?96:d===0?35:61),
      'stroke-width':frame.terminal?1.8:d===0 ? .8 : Math.min(1.25,z/45)
    });
    // The first 16 rows are exactly the truth conditions, the next one is κ.
    const coreN=vertexOf.size*q;
    box(m,p,p,s,s,contrasts(t,d===0?3.2:8));
    box(m,p,p,coreN,coreN,contrasts(t,d===0?7:15));
    if(q>=2.1){
      let wire='';
      for(let i=1;i<localIds.length;i++){
        const a=p+q*i;
        wire+='M'+p+' '+a+'h'+s+'M'+a+' '+p+'v'+s;
      }
      rule(m,wire,grid,q>=6 ? .55 : .32);
    }
    if(q>1){
      rule(m,'M'+p+' '+(p+coreN)+'h'+coreN+'v-'+coreN,contrasts(t,42),d===0?1:.55);
    }
    if(!lens){
      for(const a of [e[1],e[2]]){
        rule(m,'M'+p+' '+a+'h'+z+'M'+a+' '+p+'v'+z,contrasts(t,d===0?33:28),d===0?1:Math.min(z/78,.85));
      }
      if(!d&&!pair){
        // Faint continuations make the row and column of an off-diagonal
        // incidence readable without filling empty coordinates with facts.
        let lanes='';
        for(let i=1;i<localIds.length;i++){
          const v=p+q*i;
          lanes+='M'+e[1]+' '+v+'H'+e[3]+'M'+v+' '+e[1]+'V'+e[3];
        }
        rule(m,lanes,contrasts(t,8),.5);
        const lineAt=a=>'M'+p+' '+a+'H'+e[3]+'M'+a+' '+p+'V'+e[3];
        let cuts=lineAt(p+coreN);
        for(const a of [e[1],e[2]])cuts+=lineAt(a+(e[2]-e[1])*localShare)+lineAt(a+(e[2]-e[1])*(1-childShare));
        rule(m,cuts,contrasts(fg,12),.7,{'stroke-dasharray':'2 3'});
      }
    }
    if(pair)return;
    if(d===0){
      // At 2.011 the row and column are the possible connections of the
      // same object. Its position can belong to a child block, too.
      if(reading.object!=null){
        const point=endpoint(camera,reading.object);
        const band=nodes.get(keyFor(point.path,point.v));
        if(band){
          const start=band.center-band.pitch/2;
          box(m,p,start,z,band.pitch,t,{opacity:.16});
          box(m,start,p,band.pitch,z,t,{opacity:.16});
        }
      }
      if(reading.boundary)box(m,p,p,z,z,'none',{stroke:t,'stroke-width':2});
      if(reading.mesh){
        // The descriptive mesh is independent of the finer address grid.
        let mesh='';
        for(let i=1;i<8;i++){
          const a=z*i/8;
          mesh+='M'+p+' '+(p+a)+'h'+z+'M'+(p+a)+' '+p+'v'+z;
        }
        if(reading.triangular)for(let i=-7;i<=7;i++){
          const a=z*Math.abs(i)/8,b=z-a;
          mesh+='M'+(p+(i>0?a:0))+' '+(p+(i<0?a:0))+'l'+b+' '+b;
        }
        rule(m,mesh,contrasts(t,40),1,{'data-mesh':reading.triangular?'triangles':'squares'});
      }
      const h=margin*.48;
      const fs=Math.min(14,Math.max(11,q+1));
      const step=q<5.8?4:q<10.8?2:1;
      for(const [i,v] of localIds.entries()){
        if(i%step)continue;
        const center=p+(i+.5)*q;
        const ink=i<16?t:quiet;
        word(layer,center,h,letters[v],fs,ink,{'font-style':'italic'});
        word(layer,h,center,letters[v],Math.min(fs,Math.max(11,q)),ink,{'font-style':'italic'});
      }
      if(!lens)for(const [i,side] of children.entries()){
        const lo=e[1+i],hi=e[2+i],length=hi-lo;
        const split=lo+length*localShare;
        const half=(hi-split)/2;
        const ink=color[side];
        const lab=(a,tag,sz,c)=>{
          word(layer,a,h,tag,sz,c,{'font-weight':600});
          word(layer,h,a,tag,sz,c,{'font-weight':600});
        };
        lab((lo+split)/2,side,16,ink);
        if(half>=19){
          lab(split+half*.5,side+'A',11,ink);
          lab(split+half*1.5,side+'B',11,ink);
        }
        rule(layer,'M'+(lo+2)+' '+(p-3)+'H'+(hi-2)+'M'+(p-3)+' '+(lo+2)+'V'+(hi-2),ink,1.6);
      }
    }
  }
  /** Coordinate rulers for the two non-uniform ranges. Each nested rule
   * starts and ends on the exact cuts used by BOTH axes of its block.
   * The path letters double as targets for zooming back to an ancestor. */
  function pairedAxes(layer){
    const strip=margin,small=width<440;
    for(const path of foci){
      const focus=frames.get(path),ink=focus.tone;
      const n=levels.length,label=compactPath(path),spacing=Math.min(small?14:20,(span-4)/label.length);
      const mid=frames.get(path[0]).left+span/2;
      const step=(strip-4)/Math.max(1,n-1);
      // A fold gets its own non-interactive space, so neither prefix
      // letter is lost and every displayed letter still names a real frame.
      let next=0;
      for(const [slot,tag] of [...label].entries()){
        const pos=mid+spacing*(slot-(label.length-1)/2);
        word(layer,pos,strip*.49,tag,small?12:15,ink,{'font-weight':600});
        word(layer,strip*.49,pos,tag,small?12:15,ink,{'font-weight':600});
        if(tag==='…')continue;
        const i=next++,depth=levels[i];
        const parent=frames.get(path.slice(0,depth));
        const a=parent.left,b=a+parent.extent,h=strip+2+i*step;
        const tint=contrasts(ink,i===n-1?92:40+40*i/n);
        rule(layer,'M'+a+' '+origin+'V'+h+'H'+b+'V'+origin+
          'M'+origin+' '+a+'H'+h+'V'+b+'H'+origin,tint,i===n-1?1.65:.95);
        // Axis targets are resolved using the same coordinates as the
        // labels. They never cover a cell or a neighbouring interval.
        parent.range=[pos-spacing/2,pos+spacing/2];
      }
      // The lower-left rectangle is the off-diagonal B to A projection.
      // Its 16 diamonds belong to the same rows and columns as the facts.
      if(path[0]==='B'){
        const other=frames.get(foci[0]);
        const n=vertexOf.size*focus.pitch;
        box(layer,other.left,focus.left,n,n,ink,{'fill-opacity':.035,
          stroke:contrasts(ink,42),'stroke-dasharray':'2 3','data-projection':'B'});
      }
    }
  }

  // Fine copies are drawn as geometry, never a picture of the root. A missing
  // fact keeps its address and outline even when its parent link is present.
  function paintFacts(layer){
    const batches=new Map();
    const r=n=>Math.round(n*100)/100;
    for(const f of marks){
      const {x,y,tone,on,depth}=f;
      const pitch=Math.min(f.w,f.h);
      let w=Math.min(f.w*.72,pitch*1.7),h=Math.min(f.h*.72,pitch*1.7);
      if(f.map)w=h=Math.min(8,Math.max(.65,pitch*(pair ? .82 : f.letter==='A'?1.62:1.24)));
      else if(depth>0){
        w=Math.min(f.w*.92,Math.max(.55,w*1.2));
        h=Math.min(f.h*.92,Math.max(.55,h*1.2));
      }
      if(!pair&&depth===0&&!f.map&&pitch<4.6){
        w=Math.max(w,Math.min(4.8,f.w*1.28));h=Math.max(h,Math.min(4.8,f.h*1.28));
      }
      const x0=r(x-w/2),y0=r(y-h/2);
      const d=f.map?'M'+r(x)+' '+y0+'L'+r(x+w/2)+' '+r(y)+' '+r(x)+' '+r(y+h/2)+' '+x0+' '+r(y)+'Z':
        'M'+x0+' '+y0+'h'+r(w)+'v'+r(h)+'h-'+r(w)+'Z';
      const stroke=on?'none':tone;
      const sw=on?0:Math.min(1.6,Math.max(.18,pitch*.16));
      // Keep every physical link legible. The passage's own relations
      // receive a slightly stronger square, separate from the active trace.
      if(!pair&&f.emphasis&&emphasis.size<24){
        const reach=Math.max(3,Math.min(15,pitch*.54));
        box(layer,x-reach,y-reach,reach*2,reach*2,contrasts(tone,16),
          {stroke:contrasts(tone,68),'stroke-width':.9,rx:1.5,'data-emphasis':f.alias});
      }
      const frame=frames.get(f.path);
      const opacity=pair&&pitch<.85 ? .4 : f.map?(f.suffix ? .8 : .98):depth>1 ? .9 : 1;
      const fade=reading.quiet&&(!on||f.map)?0:f.alias!==undefined&&emphasis.size&&!f.emphasis ? .43 : 1;
      const attrs={fill:on?tone:bg,stroke,'stroke-width':sw,opacity:opacity*fade};
      if(f.alias!==undefined||(!f.map&&frame.terminal)||(f.map&&!depth&&!f.suffix)){
        const info=f.map?{'data-pair':f.letter+':'+f.from.v}:{'data-address':addr(f),'data-present':on};
        if(f.alias!==undefined)info['data-edge']=f.alias;
        drawTo(frame.group,'path',{d,...attrs,...info,'data-x':x,'data-y':y});
      }else{
        const key=tone+' '+on+' '+sw+' '+opacity;
        if(!batches.has(key))batches.set(key,{attrs,d:''});
        batches.get(key).d+=d;
      }
    }
    for(const batch of batches.values())drawTo(layer,'path',{...batch.attrs,d:batch.d});
  }

  /** One arrowhead in screen units; distinguish absence from projection. */
  function inkArrow(g,d,x,y,t,rotation,style,length=8){
    const stroke=style==='map'?'1 4':style==='off'?'5 4':'none';
    rule(g,d,t,1.9,{'stroke-linecap':'round','stroke-linejoin':'round','stroke-dasharray':stroke});
    drawTo(g,'path',{d:'M0 0L-'+length+' '+(-.49*length)+'V'+(.49*length)+'Z',fill:t,
      transform:'translate('+x+' '+y+') rotate('+rotation+')'});
  }

  /** Place corresponding copies and arrows in their physical diagonal blocks.
   * For a deep hit, apply the leading-letter rule to the remaining suffix.
   */
  function markPair(g,hit){
    if(!isWire(hit.id)||lens)return;
    const suffix=hit.path.slice(camera.length+1);
    const spots=new Set();
    for(const letter of children){
      if(!main['project'+letter])continue;
      if(pair&&foci.includes(hit.path)&&letter!=='B')continue;
      const {sign,object}=projectAddress(camera,letter,suffix);
      const from=lookup.get(sign+'@'+hit.id),to=lookup.get(object+'@'+hit.id);
      if(!from||!to)continue;
      spots.add(from);spots.add(to);
      // Mark both endpoint correspondences, if resolvable at this scale.
      if(wires.includes(hit.id))for(const v of [hit.from.v,hit.to.v]){
        const spot=cellByKey.get(keyFor(sign,v)+'/'+keyFor(object,v));
        if(spot?.map)drawTo(g,'circle',{cx:spot.x,cy:spot.y,r:Math.min(5,spot.h*1.2),
          fill:'none',stroke:spot.tone,'stroke-width':1});
      }
      // Dotted arrows point from the copy to its referent. A quadratic
      // curve leaves space between the path and the blocks on the diagonal.
      const vx=to.x-from.x,vy=to.y-from.y,len=Math.hypot(vx,vy);
      if(len<20)continue;
      const lift=pair?-len*.32:Math.min(78,len*.30);
      const cx=(from.x+to.x)/2-vy/len*lift,cy=(from.y+to.y)/2+vx/len*lift;
      const entry=Math.atan2(to.y-cy,to.x-cx),exit=Math.atan2(cy-from.y,cx-from.x);
      const gap=target=>Math.min(12,Math.max(6,target.w*.75+3));
      const ax=from.x+Math.cos(exit)*gap(from),ay=from.y+Math.sin(exit)*gap(from);
      const bx=to.x-Math.cos(entry)*gap(to),by=to.y-Math.sin(entry)*gap(to);
      const d='M'+ax+' '+ay+'Q'+cx+' '+cy+' '+(bx-6*Math.cos(entry))+' '+(by-6*Math.sin(entry));
      const connector=drawTo(g,'g',{'data-corresponds':letter,'data-sign':addr(from),'data-object':addr(to),
        'data-match':from.on===to.on});
      rule(connector,d,bg,4,{opacity:.85});
      inkArrow(connector,d,bx,by,color[letter],entry*180/Math.PI,'map',8);
      if(pair&&letter==='B'&&foci.includes(hit.path)){
        // The symbol compares exactly these two cells. The book header
        // still evaluates the entire infinite projection.
        const mx=(ax+2*cx+bx)/4,my=(ay+2*cy+by)/4;
        drawTo(connector,'circle',{cx:mx,cy:my,r:width<400?9:12,fill:bg,stroke:contrasts(color.B,55)});
        word(connector,mx,my,from.on===to.on?'=':'≠',width<400?15:20,fg,{'font-weight':600});
      }
    }
    for(const point of spots){
      if(point===hit||pair&&foci.includes(hit.path))continue;
      const size=Math.max(10,Math.min(17,point.w+4)),markSize=Math.max(5,Math.min(11,point.w*.8));
      box(g,point.x-size/2,point.y-size/2,size,size,bg,{stroke:point.tone,'stroke-width':1.35,rx:2});
      box(g,point.x-markSize/2,point.y-markSize/2,markSize,markSize,point.on?point.tone:bg,
        {stroke:point.tone,'stroke-width':1});
    }
  }

  /** Follow both sets of row and column bands to the same two axes.
   * Only the pinned side gets the active marker and the heavier stroke. */
  function showHit(f){
    if(pair&&isWire(f.id)&&foci.includes(f.path)){
      const mate=lookup.get(foci.find(path=>path!==f.path)+'@'+f.id);
      if(mate)routeCell(mate,true);
    }
    routeCell(f,false);
  }

  /** Route from the row label through the selected cell to the column label. */
  function routeCell(f,other){
    const {x,y,map,on,row,col}=f;
    const p=origin,z=size;
    const guide=drawTo(highlight,'g',{'data-kind':map?'correspondence':on?'on':'off',
      [other?'data-mate':'data-active']:addr(f),opacity:other ? .76 : 1});
    const tint=f.tone;
    const style=map?'map':on?'on':'off';
    const head=Math.min(8,margin*.32,Math.max(4,y-p+1));
    const labelWidth=point=>Math.max(18,pointName(point).length*7.7+8);
    const low=pair?12:Math.max(21,labelWidth(f.to)/2+3);
    // The shaft runs from the row label through the chosen matrix cell to
    // the column label. The dot at the bend is the selected relation itself.
    box(guide,p,y-Math.max(2.2,row.pitch/2),z,Math.max(4.4,row.pitch),tint,{opacity:.15});
    box(guide,x-Math.max(2.2,col.pitch/2),p,Math.max(4.4,col.pitch),z,tint,{opacity:.15});
    if(map){
      for(const point of [row,col]){
        const side=Math.max(6,point.pitch*.97);
        box(guide,point.center-side/2,point.center-side/2,side,side,bg,{stroke:tint,'stroke-width':1.4,rx:side/2});
      }
    }else if(!other)markPair(guide,f);
    const left=pair?p-3:margin-4,top=pair?p-3:margin-6;
    const line='M'+left+' '+y+'H'+x+'V'+(top+head-1);
    inkArrow(guide,line,x,top,tint,-90,style,head);
    const side=Math.max(7,Math.min(f.w,f.h)*.88);
    const indicator=map?drawTo(guide,'path',{d:'M'+x+' '+(y-side*.69)+'l'+side*.69+' '+side*.69+' -'+side*.69+' '+side*.69+' -'+side*.69+' -'+side*.69+'Z',fill:tint}):
      box(guide,x-side/2,y-side/2,side,side,on?tint:bg);
    indicator.setAttribute('stroke',other?tint:fg);
    if(pair&&!other&&isWire(f.id))box(guide,x-side/2-3,y-side/2-3,side+6,side+6,'none',
      {stroke:tint,'stroke-width':1.4,rx:2});
    indicator.setAttribute('stroke-width','1.35');
    const axisFont=13;
    const endX=Math.max(low,Math.min(width-low,x));
    const startY=Math.max(p+4,Math.min(p+z-5,y));
    const start=pointName(f.from),end=pointName(f.to);
    // The readout supplies longer addresses; axes stay on the exact band.
    const rowName=start.length<=3&&margin>=31?start:letters[f.from.v];
    const rowWidth=margin-4,offset=pair?margin:0;
    box(guide,offset,startY-10,rowWidth,20,tint,{rx:3});
    word(guide,offset+rowWidth/2,startY,rowName,rowName.length>1?11:axisFont,bg,{'font-weight':600});
    const colName=!pair&&end.length<=4?end:letters[f.to.v];
    const colWidth=colName.length*7.7+8;
    const cx=colName===end?endX:Math.min(width-colWidth/2,x);
    box(guide,cx-colWidth/2,offset,colWidth,margin-4,tint,{rx:3});
    word(guide,cx,offset+(margin-4)/2,colName,axisFont,bg,{'font-weight':600});
  }

  /** Draw an ephemeral selection. Empty cells have no fact, hence no arrow. */
  function trace(mark,child='',row=null,col=null){
    highlight.replaceChildren();
    if(child&&pair)for(const path of foci){
      const {left,extent}=frames.get(path+child);
      box(highlight,left,left,extent,extent,color[child],{'fill-opacity':.09,stroke:color[child],'stroke-width':1.8});
    }
    const frame=child&&!pair&&frames.get(camera+child);
    if(frame){
      const {left,extent}=frame;
      box(highlight,left+1,left+1,extent-2,extent-2,color[child],
        {'fill-opacity':.08,stroke:color[child],'stroke-width':2});
    }
    if(mark)showHit(mark);
    else if(row&&col){
      const cross=drawTo(highlight,'g',{'data-kind':'empty'});
      box(cross,origin,row.center-row.pitch/2,size,row.pitch,fg,{opacity:.07});
      box(cross,col.center-col.pitch/2,origin,col.pitch,size,fg,{opacity:.07});
    }
  }

  /** Resolve a screen point against the same bands used for painting.
   * Gaps where a deeper preview stops have no row/column until enlarged.
   */
  function hitAt(clientX,clientY,selected){
    const rect=paper.getBoundingClientRect();
    const x=(clientX-rect.left)*width/rect.width,y=(clientY-rect.top)*width/rect.height;
    let child='';
    if(!lens&&!pair)for(const c of children){
      const {left,extent}=frames.get(camera+c);
      const inside=z=>z>=left&&z<left+extent;
      if((inside(x)&&inside(y))||(inside(x)&&y<origin)||(inside(y)&&x<origin))child=c;
    }
    // Only the focus's two child squares advance the pair. Their
    // enclosing blocks remain available for inspecting individual cells.
    let target='';
    if(pair){
      const axis=x<margin?y:y<margin?x:-1;
      for(const frame of frames.values()){
        if(frame.range&&axis>=frame.range[0]&&axis<frame.range[1])target=frame.path;
        if(!frame.parent?.terminal)continue;
        const inside=z=>z>=frame.left&&z<frame.left+frame.extent;
        if(inside(x)&&inside(y))child=frame.path.at(-1);
      }
    }
    const local=value=>bands.find(b=>Math.abs(b.center-value)<b.pitch/2+.00001);
    const row=local(y),col=local(x);
    let hit=row&&col?cellByKey.get(keyFor(row.path,row.v)+'/'+keyFor(col.path,col.v)):null;
    // The two highlighted squares are larger than an empty cell on a
    // small screen. Accept their visible area without masking nearby facts.
    if(pair&&selected&&!hit&&!child&&!target){
      for(const path of foci){
        const point=lookup.get(path+'@'+selected.id);
        if(!point)continue;
        const radius=Math.max(3.5,Math.min(point.w,point.h)*.44)+(point===selected?3:0);
        if(Math.abs(x-point.x)<=radius&&Math.abs(y-point.y)<=radius){hit=point;break}
      }
    }
    return {hit,child,target,row,col};
  }

  // Rebuild the static drawing once per render. Hover only repaints the
  // last layer so a selected edge is never used as a second hit target.
  paper.setAttribute('height',width);
  paper.setAttribute('viewBox','0 0 '+width+' '+width);
  paper.setAttribute('data-camera',camera);
  paper.setAttribute('data-paired',String(!!pair));
  paper.replaceChildren();
  const base=drawTo(paper,'g',{'class':'fm-bare'});
  for(const frame of frames.values())panel(base,frame);
  paintFacts(drawTo(paper,'g',{'class':'fm-bare'}));
  if(pair){
    pairedAxes(base);
    for(const frame of frames.values())if(frame.range){
      const [a,b]=frame.range;
      const attrs={'data-prefix':frame.path,'class':'cursor-interaction'};
      box(paper,a,0,b-a,margin,'transparent',attrs);
      box(paper,0,a,margin,b-a,'transparent',attrs);
    }
    for(const path of foci)for(const letter of children){
      const {left,extent}=frames.get(path+letter);
      box(paper,left,left,extent,extent,'transparent',{'data-go':letter,'data-from':path});
    }
  }else if(!lens)for(const letter of children){
    const {left,extent}=frames.get(camera+letter);
    box(paper,left,left,extent,extent,'transparent',{'data-go':letter});
  }
  const highlight=drawTo(paper,'g',{'class':'fm-bare'});
  return {foci,lookup,direct,guides,pointName,hitAt,trace};
}
