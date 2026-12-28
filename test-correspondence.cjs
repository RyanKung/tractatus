// Run with node test-correspondence.cjs. Check that the pairs on the map
// and the full-tree verdict compare exactly the same physical strokes.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=['graph.js','addresses.js'].map(file=>
  fs.readFileSync(path.join(__dirname,'src',file),'utf8')).join('\n');
const {treeStrokes,wires,depictions,frameAt,languageScope,outerCorrespondences,flipOccurrence,setEverywhere,setOrbit}=
  vm.runInNewContext(source+'\n;({treeStrokes,wires,depictions,frameAt,languageScope,outerCorrespondences,flipOccurrence,setEverywhere,setOrbit})');

// Verify arrows in the sign → object direction, including the shortest
// path in an A chain, which has no outer A predecessor.
function check(archive,where,id){
  const {owner,pairs,positions}=outerCorrespondences(archive,where,id);
  const here=owner.path;
  assert.equal(positions.get(here).selected,true);
  for(const [key,mark] of positions){
    assert.equal(mark.path,key);
    assert.equal(mark.on,frameAt(archive,key).bits[owner.id]);
    assert.equal(mark.selected,key===here);
  }
  const expected=['A'+here+'>'+here,here.startsWith('A')?here+'>'+here.slice(1):'AA'+here+'>A'+here,
    'B'+here.slice(1)+'>A'+here.slice(1)];
  assert.deepEqual(Array.from(pairs,p=>p.from.path+'>'+p.to.path),expected);
  for(const {letter,from,to,match} of pairs){
    assert.equal(letter,from.path[0]);
    assert.equal(match,from.on===to.on);
    assert.equal(from,positions.get(from.path));
    assert.equal(to,positions.get(to.path));
  }
}

// Restore three occurrences of one globally absent stroke, then click
// the B mate without moving the camera. The two A links stay in place.
for(const id of treeStrokes){
  const off=setEverywhere({},'',id,false);
  const at='ABAAAA',mate='BBAAAA';
  const three=['AAAAA','BAAAA',at].reduce((a,key)=>flipOccurrence(a,key,id),off);
  check(three,at,id);
  const counts=a=>Array.from(languageScope(a).pictures.slice(1),p=>p.differenceCount);
  assert.deepEqual(counts(three),[3,1]);
  const four=flipOccurrence(three,mate,id);
  assert.deepEqual(counts(four),[4,0]);
  assert.deepEqual(flipOccurrence(four,mate,id),three);
  assert.deepEqual(counts(flipOccurrence(three,'AABAAAA',id)),[3,2]);
  for(const location of ['',at,mate,'AAAAA','B','A'.repeat(2048)+'BB'])check(four,location,id);
  const chain=setOrbit(four,'BAAAA',id,true);
  check(chain,at,id);
  assert.deepEqual(flipOccurrence(flipOccurrence(chain,at,id),at,id),chain);
}

// Child aliases, local and outer projection withdrawal, ordinary facts.
for(const [slot,id] of wires.entries()){
  for(const [level,letter] of [[1,'A'],[2,'B']]){
    const alias=depictions[level].links[slot],local='BAB',key=local+letter;
    const edited=flipOccurrence({},key,id);
    assert.deepEqual(outerCorrespondences(edited,local,alias),outerCorrespondences(edited,key,id));
    check(edited,local,alias);
  }
}
for(const [path,letters] of [['A','B'],['B','AA'],['ABAAAA','AAB']]){
  const {pairs}=outerCorrespondences({[path]:[-1]},'ABAAAA',31);
  assert.equal(pairs.map(p=>p.letter).join(''),letters);
}
assert.equal(outerCorrespondences({},'B',32),null);
console.log('Verified outer A/B guides, physical addresses, projections, remote edits and 3/1 → 4/0 on all 26 positions.');
