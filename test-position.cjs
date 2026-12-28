// Run with node test-position.cjs. The position of a stroke is fixed by
// its physical address, independently of which correspondence is selected.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(name=>
  fs.readFileSync(path.join(__dirname,'src',name),'utf8')).join('\n');
const {worldCoords,edges,offsets,childScale,wires,depictions,treeStrokes,strokeOwner,strokeLocation}=
  vm.runInNewContext(source+'\n;({worldCoords,edges,offsets,childScale,wires,depictions,treeStrokes,strokeOwner,strokeLocation})');

// Construct a quadratic in its own frame. Displace the control point
// along the unit normal, then evaluate the curve at t = 1/2.
function curve(id){
  const {a,b,arc}=edges[id],start=worldCoords[a],end=worldCoords[b];
  const angle=Math.atan2(end[1]-start[1],end[0]-start[0])+Math.PI/2;
  const normal=[Math.cos(angle),Math.sin(angle)];
  const mid=start.map((s,i)=>(s+end[i])/2);
  const ctrl=mid.map((m,i)=>m+arc*normal[i]);
  const center=mid.map((m,i)=>m+arc*normal[i]/2);
  return {start,end,ctrl,center};
}

// Compose the offsets from the outside in without calling the renderer's
// insidePath, which applies the individual maps in the opposite order.
function check(actual,local,suffix,description){
  assert.ok(actual,description);
  let scale=1,x=0,y=0;
  for(const letter of suffix){
    x+=scale*offsets[letter][0];
    y+=scale*offsets[letter][1];
    scale*=childScale;
  }
  for(const key of ['start','end','ctrl','center']){
    const [u,v]=local[key],point=actual[key];
    assert.equal(point.length,2,description);
    const error=Math.hypot(point[0]-(x+scale*u),point[1]-(y+scale*v));
    assert.ok(error<1e-13,description+' '+key+' error '+error);
  }
}

// A parent draws the same physical wire under a different local index.
// Both endpoints and the bent part must agree with that original curve.
for(const [level,branch] of [[1,'A'],[2,'B']]){
  for(const [slot,id] of depictions[level].links.entries()){
    const owner=strokeOwner('BA',id);
    assert.equal(owner.path,'BA'+branch);
    assert.equal(owner.id,wires[slot]);
    check(strokeLocation('BA',owner.path,owner.id),curve(id),'','alias '+id);
  }
}

// In the user's example the two sixth-level copies differ only at
// the first step. They are translated by the whole root branch spacing.
// AABAAAA and BAAAA are also outside the selected ABAAAA frame.
const selected='ABAAAA',mate='BBAAAA';
const deep='ABBA'.repeat(512);
assert.equal(treeStrokes.length,26);
assert.equal(strokeLocation('','',32),null); // A gray world link has no tree projection.
for(const id of treeStrokes){
  const local=curve(id);
  const left=strokeLocation('',selected,id),right=strokeLocation('',mate,id);
  assert.ok(left.center[0]<0&&right.center[0]>0);
  assert.ok(Math.abs(right.center[0]-left.center[0]-(offsets.B[0]-offsets.A[0]))<1e-13);
  assert.ok(Math.abs(right.center[1]-left.center[1])<1e-13);
  for(const key of ['',mate,'AABAAAA','BAAAA','ABAAA','ABAAAB']){
    assert.equal(strokeLocation(selected,key,id),null,key+' outside '+selected);
  }
  for(const key of ['',selected,mate,'AABAAAA','BAAAA',selected+'A',selected+'B']){
    // Going far into a branch must not change the relative coordinates.
    // Computing deep absolute coordinates and then subtracting loses them.
    for(const prefix of ['',deep]){
      for(let n=0;n<=key.length;n++){
        const frame=prefix+key.slice(0,n);
        check(strokeLocation(frame,prefix+key,id),local,key.slice(n),key+'@'+id+' depth '+frame.length);
      }
      if(key.startsWith('B'))assert.equal(strokeLocation(prefix+'A',prefix+key,id),null);
      if(key.startsWith('A'))assert.equal(strokeLocation(prefix+'B',prefix+key,id),null);
    }
  }
}
// Exercise the same camera and grouping pass as paintMap without a DOM.
// The root and both branch views should be restrictions of one comparison.
const camera={path:'',zoom:1,px:0,py:0};
const view={state:camera,outline:140,teal:'t',red:'r',tones:['r','t','b'],
  mDist:(a,b)=>Math.hypot(a[0]-b[0],a[1]-b[1])};
const projection=fs.readFileSync(path.join(__dirname,'src','correspondence.js'),'utf8');
const {outerCorrespondences,projectCorrespondences,markedOccurrence}=vm.runInNewContext(
  source+'\n'+projection+'\n;({outerCorrespondences,projectCorrespondences,markedOccurrence})',view);
function visible(frame,id,origin=selected){
  camera.path=frame;
  const links=outerCorrespondences({},origin,id);
  projectCorrespondences(links);
  for(const mark of links.marks){
    assert.equal(markedOccurrence({links},mark.path,id),mark);
    const local=strokeLocation(frame,mark.path,id);
    for(const key of ['start','ctrl','end','center']){
      const projected=local[key].map((n,i)=>view.outline*(n*camera.zoom+(i?camera.py:camera.px)));
      assert.ok(view.mDist(mark[key],projected)<1e-10);
    }
  }
  return links;
}
for(const radius of [140,296,390]){
  view.outline=radius;
  for(const id of treeStrokes){
    for(const [frame,paths] of [['',[selected,mate,'AABAAAA','BAAAA']],['A',[selected,'AABAAAA']],
        ['B',[mate,'BAAAA']],[selected,[selected]],[mate,[mate]],['AAA',[]]]){
      const trace=visible(frame,id);
      assert.deepEqual(Array.from(trace.marks,m=>m.path).sort(),paths.sort());
      if(frame===selected)assert.equal(markedOccurrence({links:trace},mate,id),null);
    }
  }
  // At full scale three consecutive A copies share a hit target.
  const cluster=visible('',31,'AAAAA').groups.find(group=>group.items.length>1);
  assert.equal(cluster.prefix,'AAAA');
  assert.equal(cluster.items.length,3);
  const enlarged=visible(cluster.prefix,31,'AAAAA');
  assert.equal(enlarged.groups.length,3);
  assert.ok(enlarged.groups.every(group=>group.items.length===1));
  assert.equal(markedOccurrence({links:enlarged},cluster.prefix,84),enlarged.positions.get('AAAAA'));
}
// A partial zoom may crop the opposite branch. Never pin it to the rim.
Object.assign(camera,{zoom:2,px:.451/.54,py:-.251/.54});
assert.deepEqual(Array.from(visible('',31).marks,m=>m.path).sort(),['AABAAAA',selected]);
console.log('Verified physical curves, 48 aliases, depth 2048, branch clipping, camera zoom and overlapping addresses.');
