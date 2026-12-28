// Run after python3 build.py. Same browser settings as check-reading.cjs.
// node check-matrix.cjs 390 1280   or   node check-matrix.cjs --quick 320 --locale=de-DE
'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const url = pathToFileURL(require.resolve('./index.html')).href;
const args = process.argv.slice(2);
const locale = args.find(a => a.startsWith('--locale='))?.slice(9) || 'zh-CN';
const widths = args.filter(a => /^\d+$/.test(a)).map(Number);
// Sort as text so 1.1 and 1.11 retain their printed order.
const ids = Object.keys(require('./src/chinese.json')).sort();
assert.equal(ids.length, 526);

// A physical stroke can appear in the current level or in its parent's
// miniature. Compare addresses and existence bits for all 149 visible links.
// Run the page walk in Chromium to avoid copying each SVG to the test runner.
function walk({ids, quick}) {
  const el = name => document.getElementById('w' + name);
  const root = document.getElementById('welt526'), graph = el('map'), matrix = el('matrixMap');
  const facts = drawing => {
    const rows = Array.from(drawing.querySelectorAll('[data-edge]'), node =>
      [node.dataset.address, node.dataset.present]);
    return new Map(rows);
  };
  // A quick run uses the book's index to skip to representative passages.
  const sample = ['1', '1.1', '2.01', '2.1513', '3.14', '4.001', '4.25', '5', '6.54', '7'];
  const sequence = quick ? sample : ids;
  for (const [i, id] of sequence.entries()) {
    if (i && quick) {
      el('find').click();
      el('input').value = id;
      el('input').dispatchEvent(new Event('input'));
      el('results').querySelector('[data-do="go.' + id + '"]').click();
    } else if (i) el('next').click();
    const check = (ok, reason) => { if (!ok) throw Error(id + ' — ' + reason); };
    const passage = el('text').textContent;
    // Alternate the direction so both views turn real pages.
    const views = i % 2 ? ['matrix', 'network'] : ['network', 'matrix'];
    let before;
    for (const [n, view] of views.entries()) {
      const button = el(view + 'View');
      check(button.getClientRects().length && !button.disabled, 'inaccessible ' + view);
      if (n) button.click();
      const selected = view === 'network' ? graph : matrix;
      const saved = JSON.parse(localStorage.getItem('tlp-1922-locus'));
      check(root.dataset.view === view && selected.getClientRects().length, 'missing ' + view);
      check(el('number').textContent === id && saved.id === id && el('text').textContent === passage, 'changed passage');
      check(root.dataset.address === 'AA' && saved.path === 'AA', 'changed level');
      check(root.dataset.selected === 'AA@31', 'changed physical selection');
      check(document.documentElement.scrollWidth <= innerWidth + 1, 'horizontal overflow');
      const after = facts(selected);
      check(after.size === 149 && after.get('AA@31') === 'false' && after.get('AAA@31') === 'true', 'lost edit or alias');
      if (before) check([...before].every(([key, value]) => after.get(key) === value), 'different world');
      before = after;
    }
  }
  return sequence.length;
}

// Convert the cell centre to viewport coordinates for real pointer events.
async function cellCentre(matrix, address) {
  await matrix.scrollIntoViewIfNeeded();
  return matrix.locator('[data-address="' + address + '"]').evaluate(cell =>
    new DOMPoint(+cell.dataset.x, +cell.dataset.y).matrixTransform(cell.getScreenCTM()).toJSON());
}

// Use real mouse and keyboard events at a deep link.
async function checkInteraction(page) {
  const matrix = page.locator('#wmatrixMap');
  const graph = page.locator('#wmap');
  const active = () => matrix.locator('[data-active]').getAttribute('data-active');
  const state = async (view, path, selected) => {
    const root = page.locator('#welt526');
    assert.equal(await root.getAttribute('data-view'), view);
    assert.equal(await root.getAttribute('data-address'), path);
    assert.equal(await root.getAttribute('data-selected'), selected);
    assert.equal(await page.textContent('#wnumber'), '2.1513');
    assert.equal(await matrix.isVisible(), view === 'matrix');
    assert.equal(await graph.isVisible(), view === 'network');
  };
  await page.goto(url + '#p-2.1513/AA');
  await page.click('#wmatrixView');
  await page.selectOption('#wmatrixChoice', 'AA@31');
  await state('matrix', 'AA', 'AA@31');
  const point = await cellCentre(matrix, 'AA@32');
  await page.mouse.move(point.x, point.y);
  assert.equal(await active(), 'AA@32');
  assert.equal(await matrix.locator('[data-active]').getAttribute('data-kind'), 'off');
  await page.mouse.move(0, 0);
  assert.equal(await active(), 'AA@31');
  await page.click('#wmatrixEdit');
  await page.reload();
  await state('matrix', 'AA', 'AA@31');
  assert.equal(await matrix.locator('[data-address="AA@31"]').getAttribute('data-present'), 'false');
  await page.click('#wnetworkView');
  await state('network', 'AA', 'AA@31');
  assert.equal(await graph.locator('[data-edge="31"]').getAttribute('data-present'), 'false');
  await page.click('#wmatrixView');
  await matrix.locator('[data-go="A"]').click();
  for (const path of ['AAA', 'AAAA', 'AAAB']) {
    assert.equal(await matrix.locator('[data-block="' + path + '"]').count(), 1);
  }
  await page.selectOption('#wmatrixChoice', 'AAA@31');
  await page.click('#wnetworkView');
  await state('network', 'AAA', 'AAA@31');
  assert.equal(await graph.locator('[data-edge="31"]').getAttribute('data-present'), 'true');
  await page.click('#wmatrixView');
  await page.keyboard.press('Escape');
  assert.equal(await matrix.getAttribute('data-camera'), 'AA');
  // From the parent, select exactly the same child stroke and check that
  // switching to the graph does not substitute the missing parent stroke.
  await page.selectOption('#wmatrixChoice', 'AAA@31');
  await page.click('#wnetworkView');
  await state('network', 'AA', 'AAA@31');
  await page.selectOption('#wplace', 'edge31');
  await page.click('#wmatrixView');
  assert.equal(await active(), 'AA@31');
  await page.click('#wnetworkView');
  await page.goto(url + '#p-1/AA');
  await page.waitForFunction(() => document.getElementById('wnumber').textContent === '1');
}

// Both magnified squares must belong to the root matrix. Check each prefix
// in the SVG ancestry and along the shared row and column coordinate axis.
function checkBlocks(svg, path) {
  const paths = ['A', 'B'].map(letter => letter + path.slice(1));
  const require = (ok, why) => { if (!ok) throw Error(path + ' — ' + why); };
  require(svg.dataset.camera === '' && svg.dataset.paired === 'true', 'lost root camera');
  require(svg.querySelectorAll('[data-pair-focus]').length === 2, 'missing paired focus');
  const ranges = paths.map(leaf => {
    let node = svg.querySelector('g[data-pair-focus="' + leaf + '"]');
    const cells = svg.querySelectorAll('[data-address="' + leaf + '@31"]');
    require(cells.length === 1, 'expected one physical cell in ' + leaf);
    let lo = +cells[0].dataset.x, hi = +cells[0].dataset.y;
    if (lo > hi) [lo, hi] = [hi, lo];
    const extent = +node?.dataset.extent;
    require(extent > svg.viewBox.baseVal.width * .1, 'unmagnified focus ' + leaf);
    const range = [+node.dataset.left, +node.dataset.left + extent];
    for (let i = leaf.length; i >= 0; i--) {
      const prefix = leaf.slice(0, i) || 'root';
      require(node?.dataset.block === prefix, 'missing ancestor ' + prefix);
      const left = +node.dataset.left, right = left + +node.dataset.extent;
      require(left <= lo + .001 && right >= hi - .001 && right - left > hi - lo,
        'misplaced or unscaled child in ' + prefix);
      lo = left; hi = right;
      node = node.parentElement.closest('g[data-block]');
    }
    return range;
  });
  require(ranges[0][1] <= ranges[1][0] + .001, 'overlapping A and B');
  const link = '[data-corresponds="B"][data-sign="' + paths[1] + '@31"][data-object="' + paths[0] + '@31"]';
  require(svg.querySelectorAll(link).length === 1, 'missing B to A projection');
  const bits = paths.map(leaf => svg.querySelector('[data-address="' + leaf + '@31"]').dataset.present);
  const guide = svg.querySelector(link), match = bits[0] === bits[1];
  require(guide.dataset.match === String(match) && guide.textContent === (match ? '=' : '≠'), 'incorrect local comparison');
  require(svg.querySelector('[data-active]')?.dataset.active === path + '@31', 'wrong active arrow');
  require(svg.querySelector('[data-mate]')?.dataset.mate === paths.find(p => p !== path) + '@31', 'wrong mate');
}

// The two copies of the same wire remain independently editable.
async function checkPairAndHistory(page) {
  const selected = 'ABAAAA', other = 'BBAAAA';
  const element = id => page.locator('#w' + id);
  const click = id => element(id).click();
  const book = () => page.evaluate(() => JSON.parse(localStorage.getItem('tlp-1922-locus')));
  const matrix = element('matrixMap');
  const present = path => matrix.locator('[data-address="' + path + '@31"]').getAttribute('data-present');
  const verify = async path => {
    await matrix.evaluate(checkBlocks, path);
    assert.equal(await element('matrixChoice').inputValue(), path + '@31');
  };
  await page.goto(url + '#p-4.001/' + selected);
  await page.selectOption('#wtrace','31');
  await page.locator('#wmap [data-hit="visitStroke:' + selected + '"]').evaluate(el => {
    el.dispatchEvent(new MouseEvent('click', {bubbles:true, cancelable:true}));
  });
  const pair = await book();
  assert.equal(pair.paired, true);
  assert.equal(pair.tracePath, selected);
  await click('matrixView');
  await verify(selected);
  assert.deepEqual(await book(), {...pair, view:'matrix'});
  await click('matrixEdit');
  await verify(selected);
  assert.equal(await present(selected),'false');
  assert.equal(await present(other),'true');
  await click('networkView');
  assert.equal(await element('map').getAttribute('data-paired'), 'true');
  const on = path => page.locator('#wmap [data-correspondence="' + path + '@31"]').getAttribute('data-on');
  assert.equal(await on(selected),'false');
  assert.equal(await on(other),'true');
  await click('back');
  assert.deepEqual(await book(),pair);
  await click('matrixView');
  // Previewing the other copy leaves the selection intact until the click.
  const point = await cellCentre(matrix, other + '@31');
  await page.mouse.move(point.x, point.y);
  assert.equal(await matrix.locator('[data-active]').getAttribute('data-active'), other + '@31');
  assert.equal((await book()).pin, selected + '@31');
  await page.mouse.click(point.x, point.y);
  await verify(other);
  await click('matrixEdit');
  await page.reload();
  await verify(other);
  assert.equal(await present(selected),'true');
  assert.equal(await present(other),'false');
  await click('networkView');
  assert.equal(await on(selected),'true');
  assert.equal(await on(other),'false');
  await click('matrixView');
  // Descending either path changes the suffix on both sides. History and
  // the explicit parent gesture must independently recover the same pair.
  await page.keyboard.press('b');
  await verify(other + 'B');
  await click('back');
  await verify(other);
  await page.keyboard.press('a');
  await verify(other + 'A');
  await page.keyboard.press('Escape');
  await verify(other);
  await page.selectOption('#wmatrixChoice', selected + '@31');
  await verify(selected);
  // Both the side selector and the in-matrix controls keep this pair.
  await page.selectOption('#wtrace', '19');
  assert.equal(await element('matrixChoice').inputValue(), selected + '@19');
  await page.selectOption('#wtrace', '31');
  await verify(selected);
  await matrix.locator('[data-from="' + other + '"][data-go="A"]').click();
  await verify(selected + 'A');
  await matrix.locator('[data-prefix="' + selected + '"]').first().click();
  await verify(selected);
  // Beyond nine levels only the middle of the path folds, on both axes.
  for (const key of 'bababa') await page.keyboard.press(key);
  const deep = selected + 'BABABA';
  assert.equal(await matrix.locator('[data-fold="4"]').count(), 2);
  assert.equal(await matrix.locator('[data-pair-focus="' + deep + '"]').count(), 1);
  assert.equal(await matrix.locator('[data-pair-focus="B' + deep.slice(1) + '"]').count(), 1);
  await page.reload();
  assert.equal(await element('matrixChoice').inputValue(), deep + '@31');
  await matrix.locator('[data-prefix="AB"]').last().click();
  await verify('AB');
  await page.locator('[data-do="matrixRoot"]').click();
  await page.selectOption('#wmatrixChoice','@mapA:10');
  assert.equal(await element('matrixEdit').isDisabled(),true);
  await click('networkView');
  assert.equal(await page.locator('#wmap [data-projects][data-current]').count(),1);
  await click('matrixView');
  assert.equal(await element('matrixChoice').inputValue(),'@mapA:10');
  await page.selectOption('#wmatrixChoice','@31');
  await click('matrixLens');
  await click('networkView');
  await click('matrixView');
  assert.equal(await page.locator('#wmatrixMap [data-go]').count(),0);
  await click('matrixLens');
  assert.equal(await page.locator('#wmatrixMap [data-go]').count(),2);
}

// Exercise both a non-recursion chapter and a deep URL with a zoom gesture.
// The indication for p, the compound sign, and the camera must round-trip.
async function checkOrdinaryChapter(page) {
  await page.goto(url+'#p-2.141/ABB');
  await page.waitForFunction(() => document.getElementById('wnumber').textContent === '2.141');
  await page.keyboard.press('b');
  const selected = () => page.evaluate(() => JSON.parse(localStorage.getItem('tlp-1922-locus')));
  const snapshot = await selected();
  assert.equal(snapshot.id,'2.141');
  assert.equal(snapshot.path,'ABBB');
  await page.click('#wnetworkView');
  await page.click('#wmatrixView');
  await page.reload();
  assert.deepEqual(await selected(),snapshot);
  assert.equal(await page.locator('#wmatrixMap').getAttribute('data-camera'),'ABBB');
  await page.click('#wnetworkView');
  assert.deepEqual(await selected(),{...snapshot,view:'network'});
  await page.click('#wmatrixView');
  await page.selectOption('#wmatrixChoice','ABBB@31');
  await page.click('#wmatrixLens');
  await page.locator('[data-do="matrixPair"]').click();
  const matrix = page.locator('#wmatrixMap');
  await matrix.evaluate(checkBlocks,'ABBB');
  await page.click('#wnext');
  await matrix.evaluate(checkBlocks,'ABBB');
  await page.click('#wnetworkView');
  await page.click('#wmatrixView');
  await matrix.evaluate(checkBlocks,'ABBB');
  await page.locator('[data-do="matrixRoot"]').click();
  assert.equal(await matrix.locator('[data-go]').count(),2);
}

// Isolated file origins keep the reader's normal bookmarks untouched.
async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const width of widths.length ? widths : [390, 1280]) {
      const page = await browser.newPage({locale, viewport:{width, height:844}, hasTouch:width < 500});
      page.setDefaultTimeout(6500);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await checkInteraction(page);
      const pages = await page.evaluate(walk, {ids, quick:args.includes('--quick')});
      await checkPairAndHistory(page);
      await checkOrdinaryChapter(page);
      assert.deepEqual(errors, []);
      console.log(JSON.stringify({width, locale, pages}));
      await page.close();
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
