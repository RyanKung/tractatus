// Run after python3 build.py with the browser settings from check-matrix.cjs.
// Each width gets an isolated offline reader and its own browser preferences.
'use strict';
const assert = require('node:assert/strict');
const {pathToFileURL} = require('node:url');
const {chromium} = require(process.env.PLAYWRIGHT_CORE || 'playwright-core');
const url = pathToFileURL(require.resolve('./index.html')).href + '#p-2.1513/ABAAAA';
const widths = process.argv.slice(2).map(Number);

// A browser preference change applies immediately in auto mode only.
async function changeBrowser(page, tag) {
  await page.evaluate(tag => {
    Object.defineProperty(navigator, 'languages', {configurable:true, value:[tag]});
    Object.defineProperty(navigator, 'language', {configurable:true, value:tag});
    window.dispatchEvent(new Event('languagechange'));
  }, tag);
}

async function checkReader(page) {
  const choose = value => page.selectOption('#wlocale', value);
  const saved = () => page.evaluate(() => localStorage.getItem('tlp-1922-locale'));
  const language = async (mode, visible = mode) => {
    const tag = visible === 'zh' ? 'zh-Hans' : visible;
    assert.equal(await page.inputValue('#wlocale'), mode);
    assert.equal(await page.getAttribute('#welt526', 'lang'), tag);
    assert.equal(await page.getAttribute('html', 'lang'), tag);
    assert.ok(await page.locator('#wlocale').isVisible());
    assert.ok(await page.evaluate(() => {
      const header = document.querySelector('.mast');
      return header.scrollWidth <= header.clientWidth + 1 && document.documentElement.scrollWidth <= innerWidth + 1;
    }), 'overflow in ' + visible);
  };
  // Check the physical occurrence too, since the parent and copy can differ.
  const reading = async present => {
    assert.equal(await page.textContent('#wnumber'), '2.1513');
    assert.ok(await page.locator('#wmatrixMap').isVisible());
    assert.equal(await page.inputValue('#wmatrixChoice'), 'ABAAAA@31');
    assert.equal(await page.getAttribute('#wmatrixMap [data-address="ABAAAA@31"]', 'data-present'), String(present));
  };
  await page.goto(url);
  await language('auto', 'en');
  await page.click('#wmatrixView');
  await page.selectOption('#wmatrixChoice', 'ABAAAA@31');
  await page.click('#wmatrixEdit');
  const bookmark = () => page.evaluate(() => localStorage.getItem('tlp-1922-locus'));
  const edited = await bookmark();
  await changeBrowser(page, 'ja-JP');
  await language('auto', 'ja');
  await choose('ja'); // Pin the current language without changing the text.
  assert.equal(await saved(), 'ja');
  await changeBrowser(page, 'zh-CN');
  await language('ja');
  const readings = new Set();
  for (const code of ['ja', 'zh', 'en', 'es', 'de']) {
    await choose(code);
    await language(code);
    await reading(false);
    assert.equal(await saved(), code);
    readings.add(await page.textContent('#wtext'));
  }
  assert.equal(readings.size, 5);
  assert.equal(await bookmark(),edited);
  // Closing a native menu should not back out of the current reading.
  await page.locator('#wlocale').press('Escape');
  await reading(false);
  // Undo must reverse the edit and leave the manual language untouched.
  await page.click('#wback');
  await reading(true);
  await language('de');
  await page.click('#wmatrixEdit');
  await page.reload();
  await language('de');
  await reading(false);
  await choose('auto');
  assert.equal(await saved(), null);
  await language('auto', 'en');
  await changeBrowser(page, 'es-MX');
  await language('auto', 'es');
  await page.reload();
  await language('auto', 'en');
  await reading(false);

  // A denied storage getter must still permit in-memory language changes.
  await page.addInitScript(() => Object.defineProperty(window, 'localStorage', {
    get() { throw new DOMException('Storage disabled', 'SecurityError'); }
  }));
  await page.reload();
  await language('auto', 'en');
  await choose('zh');
  await changeBrowser(page, 'de-DE');
  await language('zh');
  await choose('auto');
  await language('auto', 'de');
}

async function run() {
  const browser = await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
  try {
    for (const width of widths.length ? widths : [320, 1280]) {
      const page = await browser.newPage({locale:'en-US', viewport:{width, height:844}, hasTouch:width<500});
      page.setDefaultTimeout(6500);
      const errors = [];
      page.on('pageerror', error => errors.push(error.message));
      await checkReader(page);
      assert.deepEqual(errors, []);
      await page.close();
      console.log('Verified manual and automatic language, reload, edits, undo and denied storage at', width);
    }
  } finally {
    await browser.close();
  }
}
run().catch(error => { console.error(error); process.exitCode = 1; });
