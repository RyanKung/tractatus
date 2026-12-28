// Run with node test-orbits.cjs. Exercise the model used by the reader
// independently of the browser and its rendering depth.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(file=>
  fs.readFileSync(path.join(__dirname,'src',file),'utf8')).join('\n');
const {wires,junctionLinks,depictions,setOrbit,frameAt,defaultFrame,writeFrame,languageScope,cleanArchive}=
  vm.runInNewContext(source+'\n;({wires,junctionLinks,depictions,setOrbit,frameAt,defaultFrame,writeFrame,languageScope,cleanArchive})');

// Freeze the saved state recursively so a new operation cannot corrupt
// the very same arrays that Back will later restore.
function lock(value){
  if(value&&typeof value==='object'&&!Object.isFrozen(value)){
    for(const child of Object.values(value))lock(child);
    Object.freeze(value);
  }
  return value;
}

// A local change must survive a JSON round trip through the reader.
const reload=state=>cleanArchive(JSON.parse(JSON.stringify(state)));
const bit=(state,location,id)=>frameAt(state,location).bits[id];
function edit(state,location,id,on){
  const frame=frameAt(state,location);
  frame.bits[id]=on;
  return writeFrame(lock(state),location,frame);
}

// The conjunction is unreadable if either projection or a κ input is missing.
function check(state,location,a,b,joined=a&&b){
  const {pictures,join}=languageScope(state,location);
  assert.deepEqual([pictures[1].truth,pictures[2].truth,join.truth],[a,b,joined],
    'Wrong judgment at '+(location||'root'));
}

const empty=lock({});
const fifth='AAAAA',deep='A'.repeat(2048);
const stroke=31,slot=wires.indexOf(stroke);
const left=depictions[1].links[slot],right=depictions[2].links[slot];

// Propagate an existing fifth-layer gap both outward and indefinitely
// inward. No path containing B belongs to this orbit. At every all-A
// location, B still differs at infinitely many positions.
const single=edit(empty,fifth,stroke,false);
const series=lock(setOrbit(lock(single),fifth,stroke,false));
check(single,'',false,false);
assert.equal(bit(single,'',stroke),true);
for(const at of ['', 'A','AAAA',fifth,fifth+'A',deep]){
  assert.equal(bit(series,at,stroke),false);
  assert.equal(bit(series,at,left),false);
  assert.equal(bit(series,at,right),true);
  assert.equal(bit(series,'B'+at,stroke),true);
  check(series,at,true,false);
}
check(series,'B',true,true);
assert.equal(languageScope(series).pictures[2].differenceCount,Infinity);
assert.equal(languageScope(series,'B').pictures[2].differenceCount,0);
assert.equal(writeFrame(series,fifth,frameAt(series,fifth)),series);
assert.equal(JSON.stringify(setOrbit(empty,deep,stroke,false)),JSON.stringify(series));
assert.deepEqual(reload({'*A':[31],'*BA':[-1,84,31,31,32],'*B!':[31]}),
  reload(setOrbit(empty,'BA',stroke,false)));

// Visit an arbitrarily deep copy and restore just one stroke using its
// alias in the parent. The parent and child must see the same exception.
const exception=reload(edit(series,deep,left,true));
assert.equal(bit(exception,deep,stroke),false);
assert.equal(bit(exception,deep+'A',stroke),true);
assert.equal(bit(exception,deep+'AA',stroke),false);
check(exception,'',false,false);
assert.equal(languageScope(exception).pictures[1].differenceCount,2);
check(writeFrame(exception,deep,defaultFrame(exception,deep)),'',true,false);
check(exception,deep,false,false);
check(exception,deep+'AA',true,false);
check(edit(exception,deep+'A',stroke,false),'',true,false);
const reapplied=setOrbit(lock(exception),'',left,false);
assert.equal(bit(reapplied,deep+'A',stroke),false);
check(reapplied,'',true,false);
const restored=reload(setOrbit(lock(reapplied),deep,stroke,true));
for(const at of ['',fifth,deep,deep+'A']){
  assert.equal(bit(restored,at,stroke),true);
  check(restored,at,true,true);
}

// A mixed path loses only *leading* As. AABA, BA and ABA all describe
// one family. Its members never include BAA, B or an unrelated tail.
const mixed=lock(setOrbit(empty,'AAB',left,false));
for(const at of ['BA','ABA','AABA',deep+'BA'])assert.equal(bit(mixed,at,stroke),false);
for(const at of ['','A','AAB','BAA','BBA','BAB',deep+'B'])assert.equal(bit(mixed,at,stroke),true);
check(mixed,'',true,false);
check(mixed,'B',false,false);
check(mixed,'BA',false,true);
check(mixed,'BAB',true,true);

// Under B the only gap is BA. A matching gap at BB restores that
// frame's B whether made as one edit or as part of the A*BB family.
// Only the family also restores the same correspondence under AB.
const pair=edit(mixed,'B',right,false);
check(pair,'B',false,true);
check(pair,'AB',false,false);
check(pair,'',false,false);
const both=lock(reload(setOrbit(lock(pair),'B',right,false)));
check(both,'',true,false);
for(const at of ['B','AB',deep+'B'])check(both,at,false,true);
const oneBack=edit(both,'B',right,true);
check(oneBack,'B',false,false);
check(oneBack,'AB',false,true);
check(oneBack,'',false,false);
const justLeft=setOrbit(lock(oneBack),'AABB',stroke,true);
check(justLeft,'',true,false);
assert.equal(bit(justLeft,deep+'BA',stroke),false);
assert.equal(bit(justLeft,deep+'BB',stroke),true);

// Matching the right gap in a single outer B pair leaves all the other
// unmatched pairs. Even adding a second orbit cannot fill an infinite
// tail of B-prefixed positions with distinct suffixes.
const bridged=edit(series,'BAAAA',stroke,false);
check(bridged,'',false,false);
const second=setOrbit(lock(bridged),'BAAAA',stroke,false);
check(second,'',true,false);
assert.equal(bit(second,'BAAAA',stroke),false);
assert.equal(bit(second,'B'+deep,stroke),true);
assert.equal(bit(second,'A'+deep,stroke),false);

// Independent strokes, projection flags and ordinary gray facts sharing
// the same address survive both applying and lifting a rule.
const other=wires.find(id=>id!==stroke);
const before=frameAt(series,fifth);
before.used=false;
before.bits[32]=true;
before.bits[other]=false;
before.bits[stroke]=true;
const saved=writeFrame(series,fifth,before);
const turnedOff=setOrbit(lock(saved),fifth,stroke,false);
const turnedOn=setOrbit(lock(turnedOff),'',stroke,true);
for(const state of [turnedOff,turnedOn]){
  const frame=frameAt(reload(state),fifth);
  assert.equal(frame.used,false);
  assert.equal(frame.bits[32],true);
  assert.equal(frame.bits[other],false);
  assert.equal(frame.bits[stroke],state===turnedOn);
  check(state,'',false,false);
}
check(setOrbit(lock(turnedOn),fifth,other,true),'',true,true);

// Cover all depth-five starting points. Prefixing A preserves membership,
// appending A does not in general. Every listed difference must be visible
// in its actual sign and object even if the total is infinite.
for(let n=0;n<32;n++){
  const path=n.toString(2).padStart(5,'0').replaceAll('0','A').replaceAll('1','B');
  const base=path.slice(path.indexOf('B')<0?path.length:path.indexOf('B'));
  for(const id of [...wires,...junctionLinks]){
    const state=setOrbit(edit(empty,path,id,false),path,id,false);
    const [,a,b]=languageScope(state).pictures;
    assert.equal(a.truth,true);
    assert.equal(b.truth,false);
    assert.equal(b.differenceCount,Infinity);
    assert(b.differences.length>0);
    for(const d of b.differences){
      assert.equal(d.signOn,bit(state,d.sign,d.id));
      assert.equal(d.objectOn,bit(state,d.object,d.id));
      assert.notEqual(d.signOn,d.objectOn);
    }
    assert.equal(bit(state,base,id),false);
    assert.equal(bit(state,deep+base,id),false);
    assert.equal(bit(state,'B'+base,id),true);
    if(base)assert.equal(bit(state,path+'A',id),true);
    assert.equal(languageScope(setOrbit(state,base,id,true)).pictures[2].truth,true);
  }
}

// The entire first stretch of mismatches can be patched on the B side
// without fixing B. Its next reported difference must survive those edits.
let patched=series;
for(let n=0;n<32;n++)patched=edit(patched,'B'+'A'.repeat(n),stroke,false);
const remaining=languageScope(patched).pictures[2];
assert.equal(remaining.differenceCount,Infinity);
assert.equal(remaining.differences[0].suffix,'A'.repeat(32));

// Junction strokes participate in the same comparison. Their local
// absence also removes that frame's conjunction, without silencing A or B.
for(const id of junctionLinks){
  const missing=reload(setOrbit(empty,deep,id,false));
  check(missing,'',true,false,null);
  check(missing,deep,true,false,null);
  check(missing,'B',true,true);
  const local=edit(missing,fifth,id,true);
  check(local,'',false,false,null);
  check(local,fifth,false,false,false);
  check(setOrbit(lock(local),'A',id,true),'',true,true);
}
console.log('Verified infinite A orbits, exceptions, child aliases, mixed paths, κ, persistence and depth 2048.');
