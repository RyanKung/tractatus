// SPDX-License-Identifier: GPL-3.0-or-later
// Run with Node at development time. The reader only needs graph.json.
'use strict';

const fs = require('node:fs');
const path = require('node:path');
const vm = require('node:vm');

// Use the web reader's actual address correspondence, including the two
// inputs to κ. A child's visible index and its own editable index differ.
const sources = ['graph.js', 'addresses.js'].map(name =>
  fs.readFileSync(path.join(__dirname, '..', 'src', name), 'utf8'));
const graph = vm.runInNewContext(sources.join('\n') + `
  JSON.stringify({
    vertices: letters.map((label, id) => {
      const role = vertexRole.get(id);
      return [label, ...worldCoords[id], role?.mask ?? null,
              addressGroups[role?.level ?? 0].suffix];
    }),
    edges: edges.map(({a, b, layer, arc}, id) => {
      const owner = strokeOwner('', id);
      return [a, b, layer, arc, owner.id, owner.path, initial[id]];
    }),
    wires, strokes: treeStrokes, masks: maskNames
  })`, {}, {timeout: 3000}) + '\n';

const output = path.join(__dirname, 'graph.json');
const args = process.argv.slice(2);
if (!args.length) {
  fs.writeFileSync(output, graph, 'utf8');
} else if (args.length === 1 && args[0] === '--check') {
  if (!fs.existsSync(output) || fs.readFileSync(output, 'utf8') !== graph) {
    console.error('Regenerate graph.json with node lispm/export-graph.cjs');
    process.exitCode = 1;
  }
} else {
  console.error('Usage: node lispm/export-graph.cjs [--check]');
  process.exitCode = 2;
}
