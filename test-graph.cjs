// Run without a browser or third-party packages. Evaluate the same graph
// definitions that build.py inlines in the offline reader.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const path=require('node:path');
const vm=require('node:vm');
const source=fs.readFileSync(path.join(__dirname,'src','graph.js'),'utf8');
const json=vm.runInNewContext(source+
  '\nJSON.stringify({worldCoords,letters,edges,initial,wires,vertices:[...vertexOf],inputs:[...incoming],outputs:[...outgoing]})');
const {worldCoords,letters,edges,initial,wires,vertices,inputs,outputs}=JSON.parse(json);
const ids=new Map(vertices),inputsAt=new Map(inputs),outputsAt=new Map(outputs);
// The original drawing identified a truth condition with its four bits in
// FF, FT, TF, TT order. Preserve the direction and parents of every node.
const parents=new Map([
  [12,[]],[10,[]],[3,[12]],[1,[12,10]],[5,[10]],
  [0,[12,3]],[4,[10,3]],[8,[3,5]],[2,[12,1]],[14,[1]],
  [15,[0]],[11,[0,4]],[9,[2,4]],[7,[0,8]],[6,[1,8]],[13,[0,2]]
]);
assert.equal(ids.size,parents.size);
assert.equal(new Set(ids.values()).size,parents.size);
assert.equal(wires.length,24);
assert.equal(new Set(wires).size,wires.length);
assert.deepEqual(wires.filter(i=>i<40).sort((a,b)=>a-b),[7,12,13,15,19,29,31]);
assert.equal([...ids.values()].filter(i=>i<15).length,7);
assert.equal(letters.length,worldCoords.length);
assert.equal(new Set(letters).size,worldCoords.length);
assert.equal(new Set(worldCoords.map(String)).size,worldCoords.length);
assert.equal(new Set(edges.map(e=>[e.a,e.b].join('/'))).size,edges.length);
assert.equal(initial.length,edges.length);
for(const [i,e] of edges.entries()){
  assert(worldCoords[e.a]&&worldCoords[e.b]&&e.a!==e.b);
  assert(Number.isFinite(e.bend));
  assert(edges.some(next=>next.a===e.b&&next.b!==e.a),'No onward path for '+i);
  assert.equal(wires.includes(i),!!e.wire);
  if(!e.wire)continue;
  assert(initial[i]);
  assert.equal(e.a,ids.get(e.wire.from));
  assert.equal(e.b,ids.get(e.wire.to));
  assert(outputsAt.get(e.wire.from).includes(i));
}
for(const [mask,args] of parents){
  assert.deepEqual(inputsAt.get(mask).map(i=>edges[i].wire.from),args);
  if(args.length)assert.equal(mask,~args.reduce((a,b)=>a|b,0)&15);
}
// Ordinary world links reach the subgraph from outside and lead back out.
const members=new Set(ids.values());
assert(edges.some(({a,b})=>!members.has(a)&&members.has(b)));
assert(edges.some(({a,b})=>members.has(a)&&!members.has(b)));
const reached=new Set([0]);
for(const v of reached)for(const e of edges)if(e.a===v||e.b===v)reached.add(e.a).add(e.b);
assert.equal(reached.size,worldCoords.length);
console.log('Verified',ids.size,'conditions and',wires.length,'arrows in a connected world of',worldCoords.length,'vertices and',edges.length,'links.');
