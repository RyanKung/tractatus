// One frame sees its own facts plus the upper 24 strokes of each child.
// For each visible group, map the owner's edge indices to this frame's
// indices. Ordinary links, including both inputs to κ, stay with the owner.
const addressGroups=[
  {suffix:'',flag:'used',links:new Map()},
  {suffix:'A',flag:'projectA',links:new Map()},
  {suffix:'B',flag:'projectB',links:new Map()}
];
for(const id of edges.keys()){
  const role=edgeRole.get(id);
  const owner=addressGroups[role?.level??0];
  owner.links.set(role?wires[role.slot]:id,id);
}

// The address of a physical stroke survives zooming across a parent/child
// boundary. For example, A's k′ → l′ at the root is A@31 in either view.
function strokeOwner(path,id){
  const role=edgeRole.get(id);
  return {path:path+addressGroups[role?.level??0].suffix,id:role?wires[role.slot]:id};
}
function factAddress(path,id){
  const owner=strokeOwner(path,id);
  return owner.path+'@'+owner.id;
}

// Prefix substitution applies to the entire descendant tree, including
// its junctions. Mapping a sign to its object never aliases their bits.
function projectAddress(path,letter,suffix=''){
  return {sign:path+letter+suffix,object:path+(letter==='B'?'A':'')+suffix};
}

// These are the physical language strokes owned by one address. Its two
// child cores have their own addresses. Projection flags and gray world
// links play no part in comparing the arrangements of signs.
const treeStrokes=[...wires,...junctionLinks].sort((a,b)=>a-b);

// Project the physical curve into one ancestor's disc. A non-descendant
// has no coordinates in this view. Start with the suffix so magnifying a
// deep copy never subtracts two almost identical absolute coordinates.
function strokeLocation(framePath,path,id){
  if(!path.startsWith(framePath)||!treeStrokes.includes(id))return null;
  const suffix=path.slice(framePath.length);
  const {a,b,arc}=edges[id],u=worldCoords[a],v=worldCoords[b];
  // This is the same normal offset as curveGeometry, before clipping
  // the arrowhead against the two vertex glyphs.
  const dx=v[0]-u[0],dy=v[1]-u[1],bend=arc/Math.hypot(dx,dy);
  const control=[(u[0]+v[0])/2-dy*bend,(u[1]+v[1])/2+dx*bend];
  const start=insidePath(suffix,u),end=insidePath(suffix,v),ctrl=insidePath(suffix,control);
  const center=ctrl.map((n,i)=>(start[i]+2*n+end[i])/4);
  return {start,end,ctrl,center};
}

// All outer comparisons incident on one physical stroke, in the direction
// sign → object. At the root B has no direct edge to the selected stroke.
// Its pair is the A copy just reached by the first comparison.
function outerCorrespondences(archive,path,id){
  const owner=strokeOwner(path,id);
  if(!treeStrokes.includes(owner.id))return null;
  const here=owner.path,rootFrame=frameAt(archive,''),positions=new Map(),pairs=[];
  // One address may be both an object and a sign. Reuse a single mark.
  function position(key){
    if(!positions.has(key))positions.set(key,{
      path:key,on:frameAt(archive,key).bits[owner.id],selected:key===here
    });
    return positions.get(key);
  }
  function compare(letter,suffix){
    const {sign,object}=projectAddress('',letter,suffix);
    const from=position(sign),to=position(object);
    pairs.push({letter,from,to,match:from.on===to.on});
  }
  position(here);
  if(rootFrame.projectA){
    compare('A',here);
    if(here.startsWith('A'))compare('A',here.slice(1));
    // At the beginning of an A chain, show the next step of the
    // recursion as well, so that A's own copy is still visible.
    else compare('A','A'+here);
  }
  if(rootFrame.projectB)compare('B',here.slice(1));
  return {owner,positions,pairs};
}

// Change just this occurrence, even inside an infinite chain or global
// rule. writeFrame preserves every other change in the same neighbourhood.
function flipOccurrence(archive,path,id){
  if(!treeStrokes.includes(id))return archive;
  const frame=frameAt(archive,path);
  frame.bits[id]=!frame.bits[id];
  return writeFrame(archive,path,frame);
}

// The outer A identifies paths s and As. Removing only the leading As
// gives the unique shortest address in a chain. "**" sets the default for
// the entire tree, "*BA" flips it at BA, ABA, AABA, …, and ordinary keys
// flip one occurrence. "*" alone is the chain through the root.
const globalKey='**';
const globalGaps=archive=>archive[globalKey]??[];
const orbitBase=path=>path.replace(/^A+/,'');
const onlyRules=archive=>Object.fromEntries(Object.entries(archive).filter(([key])=>key.startsWith('*')));

// Effective missing strokes before point exceptions. A chain can restore
// an otherwise absent stroke as well as remove a present one.
function orbitGaps(archive,path){
  const global=globalGaps(archive),chain=archive['*'+orbitBase(path)]??[];
  if(!global.length)return chain;
  if(!chain.length)return global;
  return global.filter(id=>!chain.includes(id)).concat(chain.filter(id=>!global.includes(id)));
}

// Replace one structural stroke at the chosen scope. Drop only narrower
// exceptions to this rule. Copy entries on change so one undo can recover
// all previous placements, including other cuts at the same addresses.
function setRule(archive,id,rule,on){
  if(!treeStrokes.includes(id))return archive;
  const everywhere=rule===globalKey;
  const inherited=initial[id]!==(!everywhere&&globalGaps(archive).includes(id));
  const result={...archive};
  for(const [key,entry] of Object.entries(archive)){
    if(!entry.includes(id))continue;
    const chain=key.startsWith('*')?key:'*'+orbitBase(key);
    if(!everywhere&&chain!==rule)continue;
    const others=entry.filter(i=>i!==id);
    if(others.length)result[key]=others;else delete result[key];
  }
  if(on!==inherited)result[rule]=[...(result[rule]??[]),id].sort((a,b)=>a-b);
  return result;
}

// One A chain is determined by the physical owner's path, even for a
// stroke clicked through its parent. The full tree needs only its slot.
function setOrbit(archive,path,id,on){
  const owner=strokeOwner(path,id);
  return setRule(archive,owner.id,'*'+orbitBase(owner.path),on);
}
function setEverywhere(archive,path,id,on){
  return setRule(archive,strokeOwner(path,id).id,globalKey,on);
}

// Both compared prefixes can contain only As, in which case their
// defaults agree everywhere. After a B, each chain rule has at most one
// occurrence under that prefix. Collect these suffixes and all point
// exceptions from both sides, including overlapping parent/child edits.
function compareTrees(archive={},path='',letter='A'){
  const {sign:source,object:target}=projectAddress(path,letter);
  const suffixes=new Set();
  const leftBase=orbitBase(source),rightBase=orbitBase(target);
  const tails=[];
  for(const key of Object.keys(archive)){
    // The global rule applies equally to both endpoints of every pair.
    if(key===globalKey)continue;
    if(key.startsWith('*')){
      const base=key.slice(1);
      for(const prefix of [leftBase,rightBase]){
        if(prefix&&base.startsWith(prefix))suffixes.add(base.slice(prefix.length));
      }
      if(Boolean(leftBase)!==Boolean(rightBase))tails.push(base);
      continue;
    }
    if(key.startsWith(source))suffixes.add(key.slice(source.length));
    if(key.startsWith(target))suffixes.add(key.slice(target.length));
  }
  // A comparison between a repeating side and a finite one has infinitely
  // many differences per rule. Pick successive examples for the detail
  // panel. Their number has no bearing on truth or cardinality.
  for(let suffix of tails){
    for(let example=0;example<3;example++){
      while(suffixes.has(suffix))suffix='A'+suffix;
      suffixes.add(suffix);
    }
  }
  const differences=[];
  const ordered=[...suffixes].sort((a,b)=>a.length-b.length||a.localeCompare(b));
  for(const suffix of ordered){
    const {sign,object}=projectAddress(path,letter,suffix);
    const left=archive[sign]??[],right=archive[object]??[];
    const leftGaps=orbitGaps(archive,sign),rightGaps=orbitGaps(archive,object);
    for(const id of treeStrokes){
      const signOn=(initial[id]!==leftGaps.includes(id))!==left.includes(id);
      const objectOn=(initial[id]!==rightGaps.includes(id))!==right.includes(id);
      if(signOn!==objectOn)differences.push({suffix,id,sign,object,signOn,objectOn});
    }
  }
  // Finite comparisons still return every pair. The finite witness list
  // of an infinite comparison must never be displayed as an exact count.
  if(tails.length)differences.infinite=true;
  return differences;
}

// Rule keys permit structural strokes only. Ordinary keys keep backward
// compatibility with local edits, including −1 for a withdrawn projection.
function cleanArchive(raw){
  const clean={};
  if(!raw||typeof raw!=='object'||Array.isArray(raw))return clean;
  for(const [path,entry] of Object.entries(raw)){
    const rule=path===globalKey||/^\*(?:B[AB]*)?$/.test(path);
    if((!rule&&/[^AB]/.test(path))||!Array.isArray(entry))continue;
    const changes=new Set(entry.filter(id=>rule?treeStrokes.includes(id):id===-1||addressGroups[0].links.has(id)));
    if(changes.size)clean[path]=[...changes].sort((a,b)=>a-b);
  }
  return clean;
}

// Resolve just three addresses at any zoom depth. The returned bits are
// writable by the existing reader without modifying any saved snapshot.
function frameAt(archive={},path=''){
  const frame={bits:initial.slice()};
  for(const {suffix,flag,links} of addressGroups){
    const key=path+suffix,changes=archive[key]??[];
    frame[flag]=!changes.includes(-1);
    // A gap rule and its local exception cancel at exactly this address.
    for(const toggles of [orbitGaps(archive,key),changes]){
      for(const id of toggles){
        const index=links.get(id);
        if(index!==undefined)frame.bits[index]=!frame.bits[index];
      }
    }
  }
  return frame;
}

// Reset a view to the repeating pattern, keeping the rules in force.
// This also clears its three visible projection overrides.
function defaultFrame(archive,path){
  return frameAt(onlyRules(archive),path);
}

// Judge the two projections at any address, including the root ('').
// The local stroke count describes the visible sign only. Both a gap and
// a stroke have a counterpart in the full tree. A gap agrees with a gap.
// In particular B compares the arrangements of B and A, never A's truth.
function languageScope(archive={},path=''){
  const frame=frameAt(archive,path);
  const uses=[frame.used,frame.projectA,frame.projectB];
  const pictures=depictions.map(({links},level)=>{
    const count=links.reduce((sum,id)=>sum+Number(frame.bits[id]),0);
    const whole=count===links.length,used=uses[level];
    // The top p,q construction has its own term-by-term evaluation.
    if(level===0)return {count,whole,used,readable:used&&whole,truth:null};
    const differences=compareTrees(archive,path,level===1?'A':'B');
    const differenceCount=differences.infinite?Infinity:differences.length;
    const truth=used?differenceCount===0:null;
    return {count,whole,used,readable:used,truth,differences,differenceCount};
  });
  // A missing input at this κ breaks the conjunction locally. It still
  // participates as a gap in any picture that depicts this junction.
  const whole=junctionLinks.every(id=>frame.bits[id]);
  const readable=whole&&pictures[1].readable&&pictures[2].readable;
  const truth=readable?pictures[1].truth&&pictures[2].truth:null;
  return {frame,pictures,join:{vertex:junction,links:junctionLinks,whole,readable,truth}};
}

// Copy only edited entries. Parent edits must preserve child facts outside
// the shared strokes. A legacy frame may omit newer links or projection flags.
function writeFrame(archive={},path='',frame){
  let result=archive;
  for(const {suffix,flag,links} of addressGroups){
    const key=path+suffix,previous=archive[key]??[];
    const gaps=orbitGaps(archive,key);
    const changes=previous.filter(id=>id!==-1&&!links.has(id));
    if(frame[flag]===false)changes.push(-1);
    for(const [id,index] of links){
      const baseline=initial[index]!==gaps.includes(id);
      if((frame.bits[index]??baseline)!==baseline)changes.push(id);
    }
    changes.sort((a,b)=>a-b);
    if(previous.length===changes.length&&changes.every((id,i)=>id===previous[i]))continue;
    if(result===archive)result={...archive};
    if(changes.length)result[key]=changes;
    else delete result[key];
  }
  return result;
}
