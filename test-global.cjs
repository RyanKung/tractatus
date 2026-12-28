// Run with node test-global.cjs. Check the infinite tree independently
// of how many copies of the network happen to be visible in the reader.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(file=>
  fs.readFileSync(path.join(__dirname,'src',file),'utf8')).join('\n');
const {wires,junctionLinks,depictions,setEverywhere,setOrbit,frameAt,defaultFrame,writeFrame,languageScope,cleanArchive}=
  vm.runInNewContext(source+'\n;({wires,junctionLinks,depictions,setEverywhere,setOrbit,frameAt,defaultFrame,writeFrame,languageScope,cleanArchive})');

// Saved history and its arrays must remain unchanged across edits.
function lock(state){
  for(const entry of Object.values(state))Object.freeze(entry);
  return Object.freeze(state);
}
const reload=state=>lock(cleanArchive(JSON.parse(JSON.stringify(state))));
const bit=(state,at,id)=>frameAt(state,at).bits[id];
function edit(state,at,id,on){
  const frame=frameAt(state,at);
  frame.bits[id]=on;
  return lock(writeFrame(state,at,frame));
}

// Check counts, judgments and the actual two endpoints of every reported
// mismatch. A globally missing stroke may appear on either side locally.
function check(state,at,countA,countB,joined=countA===0&&countB===0){
  const {pictures:[,a,b],join}=languageScope(state,at);
  assert.deepEqual([a.differenceCount,b.differenceCount],[countA,countB],at||'root');
  assert.deepEqual([a.truth,b.truth,join.truth],[countA===0,countB===0,joined],at||'root');
  for(const picture of [a,b]){
    assert.equal(picture.differences.length>0,picture.differenceCount>0);
    for(const d of picture.differences){
      assert.equal(d.signOn,bit(state,d.sign,d.id));
      assert.equal(d.objectOn,bit(state,d.object,d.id));
      assert.notEqual(d.signOn,d.objectOn);
    }
  }
}

const empty=lock({}),fifth='AAAAA',deep='ABABB'.repeat(410);
const stroke=31,slot=wires.indexOf(stroke);
const left=depictions[1].links[slot],right=depictions[2].links[slot];
const locations=['','A','B',fifth,'BABAA','BBBBB',deep];

// Keep the original fifth-level cut. Each extension restores exactly the
// judgment whose remaining differences have just been removed.
const single=edit(empty,fifth,stroke,false);
const chain=lock(setOrbit(single,fifth,stroke,false));
const all=reload(setEverywhere(chain,fifth,stroke,false));
check(single,'',2,1);
check(chain,'',0,Infinity);
assert.deepEqual(all,setEverywhere(single,fifth,stroke,false));
assert.deepEqual(all,setEverywhere(empty,deep,right,false));
assert.deepEqual(reload({'**':[stroke,stroke,32,left,right,-1],'***':[stroke]}),all);
for(const at of locations){
  for(const id of [stroke,left,right])assert.equal(bit(all,at,id),false);
  check(all,at,0,0);
  assert.equal(writeFrame(all,at,frameAt(all,at)),all);
}

// A local reconnection via the parent's A alias breaks agreement at the
// root. Reset restores the global default even inside a child frame.
const point=reload(edit(all,'AAAA',left,true));
assert.equal(bit(point,fifth,stroke),true);
assert.equal(bit(point,fifth+'A',stroke),false);
check(point,'',2,1);
check(point,fifth,1,0);
assert.deepEqual(writeFrame(point,'AAAA',defaultFrame(point,'AAAA')),all);
assert.deepEqual(setEverywhere(point,'B',right,false),all);

// Reopen just the A* chain over a globally missing stroke. B's mismatches
// are infinite again. Closing one stroke creates a finite A discrepancy.
const open=reload(setOrbit(point,fifth,stroke,true));
for(const at of ['',fifth,'A'.repeat(2048)]){
  assert.equal(bit(open,at,stroke),true);
  assert.equal(bit(open,at,right),false);
  check(open,at,0,Infinity);
}
check(open,'B',0,0);
const hole=edit(open,fifth,stroke,false);
check(hole,'',2,Infinity);
assert.deepEqual(setOrbit(hole,'',left,false),all);

// A second family A*BA intersects the subtree B only at BA. The global
// operation clears both families and their exceptions in either direction.
const two=reload(setOrbit(hole,'AAB',left,true));
for(const at of ['BA','ABA','AABA'])assert.equal(bit(two,at,stroke),true);
for(const at of ['B','BAA','BBA',fifth])assert.equal(bit(two,at,stroke),false);
check(two,'B',2,1);
check(two,'BA',1,0);
check(two,'',2,Infinity);
assert.deepEqual(setEverywhere(two,'BA',left,false),all);
assert.deepEqual(setEverywhere(two,'',stroke,true),cleanArchive({}));

// Two global cuts can be restored independently. Gray facts stay local.
const other=wires.find(id=>id!==stroke);
const both=reload(setEverywhere(all,'A',other,false));
check(both,'',0,0);
assert.deepEqual(setEverywhere(both,'B',other,true),all);
assert.deepEqual(setEverywhere(both,'A',left,true),setEverywhere(empty,'',other,false));
assert.deepEqual(setEverywhere(both,'A',32,false),both);

// Reopen one chain for both wires, then replace just one rule. The
// other wire must retain both its global and its chain settings.
const oneOpen=lock(setOrbit(both,'AA',other,true));
const bothOpen=reload(setOrbit(oneOpen,'AA',stroke,true));
check(bothOpen,'',0,Infinity);
assert.deepEqual(setEverywhere(bothOpen,'B',right,false),oneOpen);
assert.deepEqual(setEverywhere(bothOpen,'B',other,true),open);
assert.deepEqual(setEverywhere(oneOpen,'AA',other,true),all);
assert.deepEqual(setOrbit(bothOpen,'A',stroke,false),oneOpen);
assert.deepEqual(setOrbit(oneOpen,'A',other,false),both);

// A saved rule cannot change a projection, an ordinary fact, or a child
// alias. Only canonical structural positions are accepted.
assert.deepEqual(cleanArchive({'**':[31,-1,32,left,right,31],'***':[other]}),all);

// Preserve a different family, a point override on it, an ordinary gray
// fact and a withdrawn projection sharing the selected stroke's address.
const mixed=lock(setOrbit(two,'A',other,false));
const frame=frameAt(mixed,'A');
frame.used=false;
frame.bits[32]=true;
frame.bits[other]=true;
const saved=lock(writeFrame(mixed,'A',frame));
for(const on of [false,true]){
  const state=reload(setEverywhere(saved,'',left,on));
  assert.equal(bit(state,'A',stroke),on);
  assert.equal(bit(state,'A',32),true);
  assert.equal(bit(state,'A',other),true);
  assert.equal(bit(state,'AA',other),false);
  assert.equal(bit(state,'B',other),true);
  const {pictures:[,a,b],join}=languageScope(state);
  assert.deepEqual([a.truth,b.truth,join.truth],[null,false,null]);
  assert.deepEqual([a.differenceCount,b.differenceCount],[2,Infinity]);
}

// Every structural position works, including the two inputs to κ.
// Matching gaps leave A and B true even when κ itself is unreadable.
for(const id of [...wires,...junctionLinks]){
  const cut=reload(setEverywhere(edit(empty,'BABAA',id,false),'BABAA',id,false));
  for(const at of locations){
    assert.equal(bit(cut,at,id),false);
    check(cut,at,0,0,junctionLinks.includes(id)?null:true);
  }
  const restored=reload(setEverywhere(cut,deep,id,true));
  assert.deepEqual(restored,cleanArchive({}));
  check(restored,'',0,0);
}
console.log('Verified global edits, point and A* exceptions, projections, κ and restoration.');
