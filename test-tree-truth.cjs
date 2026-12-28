// Run with node test-tree-truth.cjs. Load the reader's own evaluator, but
// derive the expected answers from the edits, without calling compareTrees.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(file=>
  fs.readFileSync(path.join(__dirname,'src',file),'utf8')).join('\n');
const {wires,junctionLinks,frameAt,writeFrame,languageScope}=vm.runInNewContext(
  source+'\n;({wires,junctionLinks,frameAt,writeFrame,languageScope})');

// Exercise the same read, edit, save sequence used at a zoomed-in location.
function flip(archive,location,id){
  const frame=frameAt(archive,location);
  frame.bits[id]=!frame.bits[id];
  return writeFrame(archive,location,frame);
}

// The visible verdict, the list of discrepancies and the conjunction must
// agree. A null verdict denotes a missing projection or a disconnected κ.
function check(archive,location,expected,counts){
  const {pictures,join}=languageScope(archive,location);
  const [,a,b]=pictures;
  assert.deepEqual([a.truth,b.truth,join.truth],expected);
  assert.deepEqual([a.readable,b.readable,join.readable],expected.map(x=>x!==null));
  if(counts)assert.deepEqual([a.differences.length,b.differences.length],counts);
  return {a,b};
}

const intact=[true,true,true];
const mismatched=[false,false,false];
const matchedCopies=[false,true,false];
check({},'',intact,[0,0]);

// At depth five, an isolated break is always on A's object side. In the
// left half it is also on A's sign side, at a different relative position.
// B sees the break exactly once. Neither root picture has lost a local wire.
const strokes=[...wires,...junctionLinks];
assert.equal(strokes.length,26);
for(let n=0;n<32;n++){
  const location=n.toString(2).padStart(5,'0').replaceAll('0','A').replaceAll('1','B');
  const left=location[0]==='A';
  const other=(left?'B':'A')+location.slice(1);
  for(const id of strokes){
    const broken=flip({},location,id);
    const {a,b}=check(broken,'',mismatched,[left?2:1,1]);
    assert(a.whole&&b.whole);
    assert([...a.differences,...b.differences].every(d=>d.id===id));
    // Here the broken wire belongs to the top of the current frame, so
    // its own A changes and its B still agrees. A lost κ input also
    // disconnects this frame's conjunction, leaving the root κ intact.
    check(broken,location,[false,true,junctionLinks.includes(id)?null:false],[1,0]);
    check(broken,other,intact,[0,0]);

    // Matching the opposite copy restores B even though A remains false.
    // Undo in insertion order to leave a single break on the opposite side.
    const mirrored=flip(broken,other,id);
    check(mirrored,'',matchedCopies,[3,0]);
    const repaired=flip(mirrored,location,id);
    check(repaired,'',mismatched,[left?1:2,1]);
    check(flip(repaired,other,id),'',intact,[0,0]);
  }
}

// Matching gaps are meaningful even in the visible sign. Different gaps
// with the same count must disagree. Removing a projection affects only
// the picture that uses it and the conjunction that needs it.
const gaps={A:[31],B:[31]};
const {a,b}=check(gaps,'',matchedCopies,[3,0]);
assert(!a.whole&&!b.whole);
check({A:[31],B:[12]},'',mismatched,[3,2]);
check({A:[-1,31],B:[31]},'',[null,true,null]);
check({A:[31],B:[-1,31]},'',[false,null,null]);
check({AAAAA:[-1,0,32],BAAAA:[136]},'',intact,[0,0]);

// A corresponding pair inside AB restores that frame's B. Both edits are
// still in the left half of the root, so its own B continues to disagree.
// Use a suffix far beyond the rendered detail at either scale.
const suffix='BAAB'.repeat(512);
const nested={['ABA'+suffix]:[31],['ABB'+suffix]:[31]};
check(nested,'AB',matchedCopies,[3,0]);
check(nested,'',mismatched,[4,2]);
check(nested,'B',intact,[0,0]);
console.log('Verified 32 fifth-level paths × 26 strokes, matched breaks, repairs, projections and nested judgments.');
