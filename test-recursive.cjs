// Run with node test-recursive.cjs. Read the exact source used by the offline
// page without adding an export to the browser script or loading a DOM.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = ['graph.js','addresses.js'].map(name =>
  fs.readFileSync(path.join(__dirname, 'src', name), 'utf8')).join('\n');
const {worldCoords,edges,initial,wires,depictions,writeFrame,languageScope,junctionLinks} = vm.runInNewContext(
  source + '\n;({worldCoords,edges,initial,wires,depictions,writeFrame,languageScope,junctionLinks})');

// The saved world addresses each link by index. Freeze both endpoints of
// every pre-existing link, including the eight that start out absent.
const original = [
  [0,1],[2,6],[6,7],[7,10],[5,4],[8,11],[12,14],[9,13],
  [1,6],[2,3],[3,5],[7,9],[9,10],[10,13],[11,12],[5,11],
  [7,0],[5,2],[6,8],[8,5],[4,12],[11,13],[14,11],[0,6],
  [1,2],[3,4],[5,12],[7,8],[10,8],[13,14],[6,5],[10,11],
  [0,9],[1,5],[3,12],[6,10],[2,8],[8,12],[10,14],[4,14],
  [9,15],[8,15],[9,17],[15,17],[8,16],[10,16],[15,18],[15,22],
  [11,22],[13,23],[17,23],[13,19],[16,19],[13,21],[11,21],[17,20],
  [16,20],[7,26],[26,14],[26,13],[14,24],[19,26],[19,24],[20,24],
  [21,25],[22,25],[23,27],[23,25],[24,25],[25,27],[27,12],[12,18],
  [18,27],[24,26]
];
const originalVertices = [13,15,17,10,16,5,22,21,11,20,8,19,9,23,18,14];
const originalLinks = [12,40,41,19,7,13,42,43,44,45,31,15,46,47,48,29,49,50,51,52,53,54,55,56];
assert.equal(initial.length, edges.length);
assert.deepEqual(Array.from(edges.slice(0,74), e => [e.a,e.b]), original);
assert.deepEqual(Array.from(initial.slice(0,74)), original.map((_,i) => i < 32 || i >= 40));
assert.deepEqual(Array.from(wires), originalLinks);
assert.equal(depictions.length, 3);
assert.deepEqual(Array.from(depictions[0].links), originalLinks);
assert.deepEqual(originalVertices.map((_,m) => depictions[0].vertices.get(m)), originalVertices);

// Track ownership across all three levels. Each map is an injection into
// the world, and every link must run from the operand to the result.
const vertexLevel = new Map();
const linkLevel = new Map();
for (const [level, {vertices, links}] of depictions.entries()) {
  assert.equal(vertices.size, 16);
  assert.equal(links.length, 24);
  for (let mask = 0; mask < 16; ++mask) {
    const v = vertices.get(mask);
    assert(Number.isInteger(v) && worldCoords[v], 'Invalid vertex at level ' + level + ', mask ' + mask);
    assert(!vertexLevel.has(v), 'Reused vertex ' + v);
    vertexLevel.set(v,level);
  }
  for (const [slot,id] of links.entries()) {
    const edge = edges[id];
    assert(Number.isInteger(id) && edge, 'Unknown link at level ' + level + ', slot ' + slot);
    assert(!linkLevel.has(id), 'Reused link ' + id);
    linkLevel.set(id,level);
    assert.equal(initial[id], true, 'Absent initial link ' + id);
    const {from,to} = edges[originalLinks[slot]].wire;
    assert.deepEqual([edge.a,edge.b], [vertices.get(from),vertices.get(to)], 'Direction of link ' + id);
    if (level > 0) {
      assert.equal(edge.depicts, depictions[level-1].links[slot], 'Wrong immediate referent of ' + id);
    }
  }
}

// Require ordinary world links going into and out of each subgraph. A
// depicts pointer by itself cannot connect two parts of the world.
const ordinary = [];
for (const [id,e] of edges.entries()) {
  const level = linkLevel.get(id);
  assert.equal(Boolean(e.wire),level === 0,'Unexpected wire membership at ' + id);
  assert.equal(e.depicts != null,level > 0,'Unexpected depiction at ' + id);
  if (level === undefined) ordinary.push(e);
}
for (const level of depictions.keys()) {
  const member = v => vertexLevel.get(v) === level;
  assert(ordinary.some(e => !member(e.a) && member(e.b)), 'No entrance to level ' + level);
  assert(ordinary.some(e => member(e.a) && !member(e.b)), 'No exit from level ' + level);
}

// With finitely many changes, a changed language stroke must eventually
// disagree with a deeper A copy. B only compares the two child arrangements.
function checkEdits(ids) {
  const bits = Array.from(initial);
  const broken = new Set();
  for (const id of ids) {
    bits[id] = !bits[id];
    if (linkLevel.has(id)) broken.add(linkLevel.get(id));
  }
  const allMatch = !broken.size && junctionLinks.every(id => bits[id]);
  const childrenMatch = depictions[2].links.every(id => bits[id] === bits[edges[id].depicts]);
  const expected = [0,1,2].map(level => ({
    whole: !broken.has(level),
    truth: [null,allMatch,childrenMatch][level]
  }));
  const result = languageScope(writeFrame({},'',{bits:Object.freeze(bits)})).pictures;
  assert(Array.isArray(result));
  assert.deepEqual(Array.from(result, ({whole,truth}) => ({whole,truth})), expected,
    'Incorrect status after editing world links [' + ids.join(', ') + ']');
}

// Include all ordinary links and switches that restore initially absent
// links, so unrelated facts cannot influence either judgment.
checkEdits([]);
let pairs = 0;
for (let i = 0; i < edges.length; ++i) {
  checkEdits([i]);
  for (let j = i+1; j < edges.length; ++j) {
    checkEdits([i,j]);
    ++pairs;
  }
}
checkEdits([]);
console.log('Verified 74 original IDs, 3 disjoint levels, 48 immediate references,',
  edges.length,'single edits and',pairs,'pairs.');
