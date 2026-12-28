// Run after python3 build.py. Full: node check-reading.cjs 390 1280
// Sample every chapter: node check-reading.cjs --quick 320 --locale=de-DE
// PLAYWRIGHT_CORE and CHROMIUM_PATH can point to existing local installations.
'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');

// Textual sorting preserves the printed order even for integer-like JSON keys.
const ids = Object.keys(require('./src/chinese.json')).sort();
assert.equal(ids.length, 526);
const url = pathToFileURL(require.resolve('./index.html')).href;
const args = process.argv.slice(2);
const locale = args.find(a => a.startsWith('--locale='))?.slice(9) || 'zh-CN';
const widths = args.filter(a => /^\d+$/.test(a)).map(Number);
const quick = args.includes('--quick');
// Adjacent passages can intentionally share an image. --strict treats that
// diagnostic as a failure, useful when editing the visual score.
const strict = args.includes('--strict');

// Work inside the loaded page so no intermediate SVGs cross the browser pipe.
// Inspect the public DOM and offline bookmark without injecting application state.
function walk({ids, quick}) {
  const byId = id => document.getElementById('w' + id);
  const map = byId('map'), prev = byId('prev'), next = byId('next');
  const buttons = [prev, next];
  const position = node => {
    const {left, top, width, height} = node.getBoundingClientRect();
    return [left, top, width, height];
  };
  // All clicks use the original two centres, regardless of the current labels.
  const anchors = buttons.map(position), mapBox = position(map);
  const arrows = buttons.map(el => el.querySelector('.turnArrow'));
  const arrowBoxes = arrows.map(position);
  const centres = anchors.map(([x, y, w, h]) => [x + w / 2, y + h / 2]);
  const stays = (node, box) => position(node).every((v, i) => Math.abs(v - box[i]) < .51);
  const check = (ok, what) => {
    if (!ok) throw Error(byId('number').textContent + ' — ' + what);
  };
  const bookmark = () => JSON.parse(localStorage.getItem('tlp-1922-locus'));
  // The first circle of every site is centred on the underlying world object.
  // A node's size, shape and annotation are allowed to change with the reading.
  function vertices() {
    const sites = [];
    for (const node of map.querySelectorAll('[data-vertex]')) {
      const circle = node.querySelector('circle');
      const id = Number(node.dataset.vertex);
      check(circle && !sites[id], 'missing or repeated vertex ' + id);
      sites[id] = [circle.getAttribute('cx'), circle.getAttribute('cy')];
    }
    check(sites.length === 60 && sites.filter(Boolean).length === 60, 'expected 60 objects');
    return JSON.stringify(sites);
  }
  // Preserve identity, endpoints, physical address and the actual control point
  // of each quadratic. Highlighted tips may move to clear a larger node ring.
  function edges() {
    const links = [];
    for (const node of map.querySelectorAll('[data-edge]')) {
      const {edge, address, from, to, kind, present} = node.dataset;
      const shaft = node.querySelector('path.paint');
      const control = shaft?.getAttribute('d').match(/Q\s*([^ ]+)/)?.[1];
      check(control && address && from && to && !links[edge], 'missing or repeated link ' + edge);
      check(present === 'true' || present === 'false', 'missing existence bit ' + edge);
      check(shaft.hasAttribute('stroke-dasharray') === (present === 'false'), 'wrong stroke ' + edge);
      links[edge] = [address, from, to, kind, control, present];
    }
    check(links.length === 149 && links.filter(Boolean).length === 149 &&
      new Set(links.map(row => row[0])).size === 149, 'expected 149 distinct links');
    return links;
  }
  // Compare the actual SVG ink, excluding accessible hints and application data.
  // The FNV-1a hash flags possible duplicates, not semantic equivalence.
  function inkHash() {
    const ink = map.innerHTML.replace(/\s(?:data|aria)-[\w-]+="[^"]*"/g, '');
    let hash = 2166136261;
    for (let i = 0; i < ink.length; i++) hash = Math.imul(hash ^ ink.charCodeAt(i), 16777619);
    return hash;
  }
  // Smoke runs use the normal reader search to cross gaps between windows.
  const windows = [['1','2.012'], ['2.1512','2.16'], ['3.14','3.1431'], ['4','4.002'],
    ['4.46','4.461'], ['5','5.01'], ['5.15','5.152'], ['5.6','5.62'], ['6','6.002'],
    ['6.24','6.3'], ['6.53','7']];
  const sequence = ids.map((_, i) => i).filter(i => !quick ||
    windows.some(([start, end]) => ids[i] >= start && ids[i] <= end));
  function find(id) {
    byId('find').click();
    byId('input').value = id;
    byId('input').dispatchEvent(new Event('input'));
    byId('results').querySelector('[data-do="go.' + id + '"]').click();
    window.scrollTo(0, 0);
  }
  const objects = vertices(), facts = edges(), duplicates = [];
  let previousHash, previousIndex, edited = false;
  // On the return journey, disconnect b → c directly on the graph. Only its
  // existence bit may change. Test that edit across all earlier chapters.
  for (const forward of [true, false]) {
    for (const i of forward ? sequence : [...sequence].reverse()) {
      const id = ids[i], adjacent = Math.abs(i - previousIndex) === 1;
      if (adjacent) {
        const k = Number(forward);
        const hit = document.elementFromPoint(...centres[k])?.closest('button');
        check(hit === buttons[k] && !hit.disabled, 'original click target unavailable going to ' + id);
        hit.click();
      } else if (previousIndex !== undefined && previousIndex !== i) find(id);
      check(byId('number').textContent === id && map.dataset.proposition === id, 'expected ' + id);
      check(prev.disabled === (i === 0) && next.disabled === (i === ids.length - 1), 'book boundary');
      check(byId('prev') === prev && byId('next') === next && byId('map') === map, 'replaced persistent element');
      check(buttons.every((node, k) => stays(node, anchors[k])), 'pager moved');
      check(arrows.every((el, k) => stays(el, arrowBoxes[k])), 'arrow moved inside target');
      check(stays(map, mapBox), 'map moved');
      check(document.documentElement.scrollWidth <= innerWidth + 1, 'horizontal overflow');
      if (!forward && id === '6.241') {
        const input = map.querySelector('[data-hit="worldbit24"]');
        check(input && facts[24][5] === 'true', 'missing editable p');
        input.dispatchEvent(new MouseEvent('click', {bubbles:true}));
        facts[24][5] = 'false';
        edited = true;
      }
      check(vertices() === objects, 'object geometry changed');
      const links = edges();
      check(JSON.stringify(links) === JSON.stringify(facts), 'link geometry, address or truth changed');
      if (previousIndex !== undefined) {
        const saved = bookmark();
        check(saved?.id === id && saved.e === 24 && saved.path === '', 'lost reading or selection');
        check(links.every((row, j) => String(saved.bits[j]) === row[5]), 'saved world differs from map');
      }
      if (forward) {
        const hash = inkHash();
        if (adjacent && previousHash === hash) duplicates.push(ids[previousIndex] + ' → ' + id);
        previousHash = hash;
      }
      previousIndex = i;
    }
  }
  check(edited, 'missed edit');
  return {pagesEachWay:sequence.length, centres, duplicates};
}

// Revisit a compound reading with its first link false (set on the
// return walk). The surrounding disjunction and its first term disagree.
// Assert the truth by comparing the same localized verdicts across pages.
async function checkCrossings(page) {
  const map = page.locator('#wmap');
  const visit = async address => {
    await page.goto(url + '#p-' + address);
    await page.waitForFunction(id => document.getElementById('wnumber').textContent === id,
      address.split('/')[0]);
  };
  const choose = action => page.locator('[data-do="' + action + '"]').first().evaluate(b => b.click());
  const verdict = () => page.locator('#wstudy .status').first().textContent();
  const present = i => map.locator('[data-edge="' + i + '"]').getAttribute('data-present');
  const saved = () => page.evaluate(() => JSON.parse(localStorage.getItem('tlp-1922-locus')));
  await visit('3');
  await choose('other');
  const disjunction = await verdict();
  await visit('4.2');
  assert.equal(await verdict(), disjunction);
  await choose('next');
  const first = await verdict();
  assert.notEqual(first, disjunction);
  assert.equal((await saved()).line, 'or');
  await choose('prev');
  assert.equal(await verdict(), disjunction);
  await visit('4.25');
  assert.equal(await verdict(), first);
  // Pick a non-default stroke and follow it to a different chapter.
  await page.selectOption('#wplace', 'edge31');
  await map.locator('[data-hit="worldbit31"]').dispatchEvent('click');
  await choose('next');
  assert.equal((await saved()).e, 31);
  await visit('5');
  await choose('switch');
  assert.equal(await present(31), 'true');
  // At the transition into the recursive reading, preserve the camera.
  await visit('2.15121');
  await choose('more');
  const zoom = (await saved()).zoom;
  assert.ok(zoom > 1);
  for (let step = 0; step < 4; step++) await choose('next');
  assert.equal((await saved()).zoom, zoom);
  // A missing occurrence belongs to a physical branch, even off its page.
  await visit('4.001/AAAAA');
  await choose('bit.31');
  await choose('next');
  await page.reload();
  assert.equal(await map.getAttribute('data-address'), 'AAAAA');
  assert.equal(await present(31), 'false');
  await choose('prev');
  assert.equal(await present(31), 'false');
  // A pair collapses while reading another portion of the world. Returning
  // to a depiction restores the two addresses, even after reloading.
  await visit('2.1514/ABAAAA');
  await map.locator('[data-edge="31"]').dispatchEvent('click');
  await map.locator('[data-hit="visitStroke:ABAAAA"]').first().dispatchEvent('click');
  assert.equal(await map.getAttribute('data-paired'), 'true');
  await choose('next');
  await choose('next');
  assert.equal(await map.getAttribute('data-paired'), 'false');
  await page.reload();
  await choose('prev');
  await choose('prev');
  assert.equal(await map.getAttribute('data-paired'), 'true');
  assert.equal(await map.getAttribute('data-trace-path'), 'ABAAAA');
  assert.equal(await map.locator('[data-pair-focus]').count(), 2);
}

// A fresh context per width ensures a genuine first visit and isolated edits.
async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const width of widths.length ? widths : [390, 1280]) {
      const page = await browser.newPage({locale, viewport:{width, height:844}, hasTouch:width < 500});
      const errors = [];
      page.on('pageerror', e => errors.push(e.message));
      await page.goto(url);
      await page.evaluate(() => document.fonts.ready.then(() => true));
      const report = await page.evaluate(walk, {ids, quick});
      console.log(JSON.stringify({width, locale, ...report}));
      // Reload and test real pointer and keyboard events in addition to DOM clicks.
      await page.reload();
      assert.equal(await page.getAttribute('#wmap [data-edge="24"]', 'data-present'), 'false');
      for (const k of [1, 1, 0]) await page.mouse.click(...report.centres[k]);
      assert.equal(await page.textContent('#wnumber'), '1.1');
      await page.keyboard.press('ArrowLeft');
      assert.equal(await page.textContent('#wnumber'), '1');
      // After scrolling into a long passage, the same position on the docked
      // toolbar must still turn a short page without leaving the map offscreen.
      await page.goto(url + '#p-6.54');
      await page.waitForFunction(() => document.getElementById('wnumber').textContent === '6.54');
      await page.evaluate(() => window.scrollTo(0, document.documentElement.scrollHeight));
      const docked = await page.locator('#wnext').boundingBox();
      const click = [docked.x + docked.width / 2, docked.y + docked.height / 2];
      assert.ok(docked.y >= 0 && docked.y < 20, 'toolbar did not dock');
      await page.mouse.click(...click);
      assert.equal(await page.textContent('#wnumber'), '7');
      const end = await page.locator('#wnext').boundingBox();
      assert.ok(Math.abs(docked.x - end.x) < .51 && Math.abs(docked.y - end.y) < .51, 'docked target moved');
      const graph = await page.locator('#wmap').boundingBox();
      assert.ok(graph.y >= end.y + end.height && graph.y < 200, 'map did not return below the toolbar');
      await checkCrossings(page);
      assert.deepEqual(errors, []);
      if (strict) assert.deepEqual(report.duplicates, []);
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => {console.error(error); process.exitCode = 1});
