// Run with node test-addresses.cjs. Exercise the exact graph and address
// code used by the browser, including JSON save/restore across VM realms.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(name=>
  fs.readFileSync(path.join(__dirname,'src',name),'utf8')).join('\n');
const {worldCoords,insidePath,withinBranch,childScale,
  initial,edges,depictions,wires,junctionLinks,frameAt,writeFrame,cleanArchive,
  factAddress,projectAddress,compareTrees,languageScope}=vm.runInNewContext(source+
  '\n;({worldCoords,insidePath,withinBranch,childScale,'+
  'initial,edges,depictions,wires,junctionLinks,frameAt,writeFrame,cleanArchive,'+
  'factAddress,projectAddress,compareTrees,languageScope})');
const json=value=>JSON.parse(JSON.stringify(value));

// A frame has 149 distinct local appearances. Of these, exactly 24 refer
// to the same physical strokes seen when entering each child.
const rootIDs=new Set(edges.map((_,i)=>factAddress('',i)));
assert.equal(rootIDs.size,edges.length);
assert.equal(factAddress('',31),'@31');
assert.equal(factAddress('',84),'A@31');
assert.equal(factAddress('',108),'B@31');
assert.equal(factAddress('BA',84),'BAA@31');
for(const [level,letter] of [[1,'A'],[2,'B']]){
  const overlap=edges.map((_,id)=>factAddress(letter,id)).filter(k=>rootIDs.has(k));
  assert.equal(overlap.length,wires.length);
  // A camera step preserves endpoints and curvature, including a mixed
  // two-step path where reversing the order of the maps would be visible.
  for(const [mask,vertex] of depictions[0].vertices){
    const point=worldCoords[vertex];
    const child=worldCoords[depictions[level].vertices.get(mask)];
    assert.deepEqual(withinBranch(letter,point),child);
    assert.deepEqual(insidePath('B'+letter,point),withinBranch('B',child));
  }
  for(const [slot,id] of depictions[level].links.entries()){
    assert.equal(factAddress('',id),factAddress(letter,wires[slot]));
    assert.equal(edges[id].arc,edges[wires[slot]].arc*childScale);
  }
}

// A maps onto its parent and B onto A. All suffixes travel unchanged,
// so a junction or another depiction can be compared at matching positions.
const deep='ABBA'.repeat(512);
for(const prefix of ['','A','BA',deep]){
  for(const suffix of ['','A','B','BBA',deep]){
    const first=projectAddress(prefix,'A',suffix);
    const second=projectAddress(prefix,'B',suffix);
    assert.equal(first.object,prefix+suffix);
    assert.equal(first.sign,prefix+'A'+suffix);
    assert.equal(second.object,first.sign);
    assert.equal(second.sign,prefix+'B'+suffix);
    for(const id of junctionLinks){
      assert.equal(factAddress(second.sign,id),prefix+'B'+suffix+'@'+id);
      assert.equal(factAddress(second.object,id),factAddress(first.sign,id));
      assert.notEqual(factAddress(first.sign,id),factAddress(first.object,id));
    }
  }
}

// The original single-world frame lacks an archive. A full frame as well
// as a shorter historical vector can seed the new sparse representation.
const empty=Object.freeze({});
assert.deepEqual(json(frameAt()),{bits:json(initial),used:true,projectA:true,projectB:true});
assert.equal(writeFrame(empty,'',frameAt()),empty);
for(const n of [40,74,initial.length]){
  const bits=initial.slice(0,n).map(v=>!v);
  const legacy=Object.freeze({bits:Object.freeze(bits),used:false});
  const saved=writeFrame(empty,'',legacy);
  const restored=frameAt(cleanArchive(json(saved)),'');
  assert.deepEqual(json(restored.bits),json([...bits,...initial.slice(n)]));
  assert.equal(restored.used,false);
  assert.equal(restored.projectA,true);
  assert.equal(restored.projectB,true);
  assert.deepEqual(json(writeFrame(saved,'',frameAt())),{});
}

// Editing a deep occurrence costs one path, regardless of how many strokes
// are toggled. Nothing is allocated for its ancestors or its sibling.
const child=frameAt(empty,deep+'A');
child.used=false;
child.bits[31]=false;
child.bits[32]=true;
child.bits[junctionLinks[0]]=false;
const archive=writeFrame(empty,deep+'A',child);
assert.deepEqual(Object.keys(archive),[deep+'A']);
assert(JSON.stringify(archive).length<deep.length+40);
assert.deepEqual(json(frameAt(archive,deep+'B')),json(frameAt()));
assert.deepEqual(json(frameAt(archive,deep+'A')),json(child));
const parent=frameAt(archive,deep);
assert.equal(parent.bits[84],false);
assert.equal(parent.bits[108],true);
assert.equal(parent.bits[31],true);
assert.equal(parent.bits[32],false);
assert.equal(parent.bits[junctionLinks[0]],true);
assert.equal(parent.projectA,false);
const verdict=languageScope(archive,deep);
assert.equal(verdict.pictures[1].truth,null);
assert.equal(verdict.pictures[2].truth,false);

// Frozen history remains valid after alternating edits from both sides of
// the boundary. Reattaching shared strokes must leave private links alone.
Object.freeze(archive[deep+'A']);
Object.freeze(archive);
assert.equal(writeFrame(archive,deep,parent),archive);
parent.bits[84]=true;
parent.bits[108]=false;
parent.projectA=true;
const next=writeFrame(archive,deep,parent);
assert.deepEqual(json(frameAt(archive,deep+'A')),json(child));
child.bits[31]=true;
child.used=true;
assert.deepEqual(json(frameAt(next,deep+'A')),json(child));
assert.equal(frameAt(next,deep+'B').bits[31],false);
let current=next;
for(let turn=0;turn<50;turn++){
  const letter=turn%2?'B':'A',key=deep+letter;
  const local=frameAt(current,key);
  local.projectB=!local.projectB;
  local.bits[31]=!local.bits[31];
  current=writeFrame(current,key,local);
  const above=frameAt(current,deep);
  assert.equal(above.bits[letter==='A'?84:108],local.bits[31]);
  assert.equal(frameAt(current,key+'B').used,local.projectB);
  assert.equal(writeFrame(current,deep,above),current);
}
for(const suffix of ['A','B',''])current=writeFrame(current,deep+suffix,frameAt());
assert.deepEqual(json(current),{});

// A saved occurrence uses only owner edge IDs. Discard foreign keys,
// copied IDs, ill-typed entries, invalid numbers and duplicate toggles.
const raw=JSON.parse('{"A":[31,-1,84,31,999,-2,1.5,"9",null],"B":"x","AB":[],"AX":[0],"__proto__":[0]}');
assert.deepEqual(json(cleanArchive(raw)),{A:[-1,31]});
for(const value of [null,false,7,[],undefined])assert.deepEqual(json(cleanArchive(value)),{});

// Unedited subtrees agree at any depth. Projections and nonlanguage facts
// can change independently while every language stroke remains identical.
for(const letter of ['A','B']){
  assert.deepEqual(json(compareTrees({},deep,letter)),[]);
  assert.deepEqual(json(compareTrees({'':[-1,0],A:[-1,32],B:[2]},'',letter)),[]);
}

// A broken stroke in A is also the object of AA and B. Comparing only
// the direct root pair or taking just the longest prefix misses a mismatch.
const broken=Object.freeze({A:Object.freeze([31])});
assert.deepEqual(json(compareTrees(broken,'','A')),[
  {suffix:'',id:31,sign:'A',object:'',signOn:false,objectOn:true},
  {suffix:'A',id:31,sign:'AA',object:'A',signOn:true,objectOn:false}
]);
assert.deepEqual(json(compareTrees(broken,'','B')),[
  {suffix:'',id:31,sign:'B',object:'A',signOn:true,objectOn:false}
]);
assert.deepEqual(json(compareTrees(broken,'A','B')),[]);
assert.deepEqual(json(compareTrees({A:[31],AA:[31],'':[31]},'','A')),[
  {suffix:'AA',id:31,sign:'AAA',object:'AA',signOn:true,objectOn:false}
]);

// Different insertion orders produce the same ordered differences. Both
// κ inputs count, including one that occurs only at a deep target address.
const [leftK,rightK]=junctionLinks;
const mixed={
  ['ABA'+deep]:[rightK],
  ABBBA:[leftK],ABBB:[31],ABAA:[leftK,12],ABB:[rightK],ABA:[rightK],
  ABBBAB:[12],ABABAB:[12],A:[31]
};
assert.deepEqual(json(compareTrees(mixed,'AB','B')),[
  {suffix:'A',id:12,sign:'ABBA',object:'ABAA',signOn:true,objectOn:false},
  {suffix:'A',id:leftK,sign:'ABBA',object:'ABAA',signOn:true,objectOn:false},
  {suffix:'B',id:31,sign:'ABBB',object:'ABAB',signOn:false,objectOn:true},
  {suffix:'BA',id:leftK,sign:'ABBBA',object:'ABABA',signOn:false,objectOn:true},
  {suffix:deep,id:rightK,sign:'ABB'+deep,object:'ABA'+deep,signOn:true,objectOn:false}
]);
const allStrokes=[...wires,...junctionLinks].sort((a,b)=>a-b);
const allChanged=compareTrees({[deep+'B']:allStrokes},deep,'B');
assert.deepEqual(Array.from(allChanged,diff=>diff.id),allStrokes);
assert(allChanged.every(diff=>!diff.signOn&&diff.objectOn));
assert.deepEqual(json(compareTrees({A:allStrokes,B:allStrokes},'','B')),[]);
console.log('Verified shared and private occurrences, projections, saved edits and descent to depth',deep.length);
