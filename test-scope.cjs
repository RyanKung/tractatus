// Run with node test-scope.cjs. Exercise the same model as the reader,
// with no browser, build step or module exports in the graph source.
const assert = require('node:assert/strict');
const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');
const source = ['graph.js','addresses.js'].map(name =>
  fs.readFileSync(path.join(__dirname, 'src', name), 'utf8')).join('\n');
const {edges, letters, initial, depictions, edgeRole, vertexRole, languageScope, writeFrame} =
  vm.runInNewContext(source + '\n;({edges,letters,initial,depictions,edgeRole,vertexRole,languageScope,writeFrame})');

// The joint must use actual ordinary arrows from the two inscriptions.
// Projecting a sign must neither allocate nor rewrite a world link.
const original = JSON.stringify({edges,initial});
const {join} = languageScope();
const inputs = Array.from(join.links);
assert.deepEqual(inputs, [139,141]);
assert.equal(letters[join.vertex], 'κ');
for (const [k,id] of inputs.entries()) {
  assert(initial[id] && !edgeRole.has(id));
  assert.equal(vertexRole.get(edges[id].a).level, k+1);
  assert.equal(edges[id].b, join.vertex);
}

// Independently vary the use of each sign and the presence of each stroke.
// A false picture stays readable. Its successor describes its arrangement
// even when its projection is withdrawn or what it says is false.
function check(bits, uses=[true,true,true]) {
  const [used,projectA,projectB] = uses;
  const archive = writeFrame({}, '', {bits:Object.freeze(bits),used,projectA,projectB});
  const {pictures, join: result} = languageScope(archive);
  const counts = Array.from(depictions, net => net.links.filter(i => bits[i]).length);
  const whole = counts.map((n,k) => n === depictions[k].links.length);
  const readable = [used && whole[0],projectA,projectB];
  // Only one frame can differ from the defaults in this suite. Thus any
  // missing language stroke in it also occurs on A's object side, while
  // B matches exactly when corresponding visible child strokes agree.
  const connected = inputs.every(id => bits[id]);
  const same = depictions[1].links.every((id,k) => bits[id] === bits[depictions[2].links[k]]);
  const truth = [null,projectA ? whole.every(Boolean) && connected : null,projectB ? same : null];
  assert.equal(pictures.length, 3);
  for (const [k,item] of pictures.entries()) {
    assert.equal(item.count, counts[k]);
    assert.equal(item.whole, whole[k]);
    assert.equal(item.used, uses[k]);
    assert.equal(item.readable, readable[k]);
    assert.equal(item.truth, truth[k]);
  }
  const valid = connected && readable[1] && readable[2];
  assert.equal(result.vertex, join.vertex);
  assert.deepEqual(Array.from(result.links), inputs);
  assert.equal(result.whole, connected);
  assert.equal(result.readable, valid);
  assert.equal(result.truth, valid ? truth[1] && truth[2] : null);
}

check(initial);
for (let mask = 0; mask < 8; ++mask) {
  const uses = Object.freeze([1,2,4].map(bit => Boolean(mask & bit)));
  check(initial, uses);
  for (const id of edges.keys()) {
    const bits = Array.from(initial);
    bits[id] = !bits[id];
    check(bits, uses);
  }
}
assert.equal(JSON.stringify({edges,initial}), original);
console.log('Verified the language reading for all 8 projection choices,',
  edges.length, 'independent edits per choice and the shared junction.');
