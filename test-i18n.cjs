// Run after python3 build.py. Check the exact offline book without a network,
// browser dependency, or replacement translations in the test.
const assert=require('node:assert/strict');
const fs=require('node:fs');
const vm=require('node:vm');
const path=require('node:path');
const read=file=>fs.readFileSync(path.join(__dirname,file),'utf8');
const source=read('src/i18n.js');
const html=read('index.html');
const embedded=html.match(/<script type="application\/json" id="wbook-i18n">(.*)<\/script>/);
assert(embedded,'Build the offline edition before checking its languages');
const [paragraphs,topics,front,translations,messages,guides,prefaces]=JSON.parse(embedded[1]);

// Only the shell attribute capture uses the DOM at initialization. Simulate an
// empty shell here so language selection and formatting can run independently.
function reader(navigator,stored=null,widgetState=null){
  return vm.runInNewContext(source+'\n;({locale,localeChoice,tr,truthLetter,fold,editionNote,preface})',{
    window:{openai:widgetState&&{widgetState}},localStorage:{getItem:()=>stored},
    navigator,messages,guides,prefaces,front,worldCoords:{length:60},edges:{length:149},
    root:{querySelectorAll:()=>[]},esc:value=>value
  });
}

// Each list is ordered. A later supported preference beats an unsupported
// first choice, and an empty list still allows the single language property.
const cases=[
  [{languages:['fr-FR','es-419','en-US'],language:'fr-FR'},'es'],
  [{languages:['zh-Hant-TW','de']},'zh'],
  [{languages:['it-IT','JA-jp']},'ja'],
  [{languages:['de_CH','es']},'de'],
  [{languages:[],language:'ja-JP'},'ja'],
  [{language:'zh-CN'},'zh'],
  [{languages:['fr-CA','uk'],language:'de-AT'},'de'],
  [{languages:['esoteric','fr','it-IT']},'en'],
  [{},'en']
];
for(const [prefs,expected] of cases)assert.equal(reader(prefs).locale,expected);
// Older or unsupported preferences must not break the translation lookup.
const browser={language:'de-CH'};
assert.equal(reader(browser,'es').locale,'es');
for(const stale of ['fr','zh-Hant','constructor','auto','']){
  const restored=reader(browser,stale);
  assert.equal(restored.localeChoice,'auto');
  assert.equal(restored.locale,'de');
}
assert.equal(reader(browser,null,{privateContent:{localeChoice:'ja'}}).locale,'ja');
assert.equal(reader(browser,null,{localeChoice:'zh'}).locale,'zh');
assert.equal(reader(browser,'es',{privateContent:{id:'1'}}).locale,'de');
const {fold}=reader({});
assert.equal(fold('４．００１'),'4.001');
assert.equal(fold('PROPOSICIÓN'),'proposicion');
assert.equal(fold('Sätze'),'satze');
assert.notEqual(fold('が'),fold('か'));

// Require every ID to have the same reading in the source and the built book.
// Test truth glyphs separately from translated labels in larger text.
const languages={zh:'chinese',ja:'ja',en:'en',de:'german',es:'es'};
// Keep translated prose out of code. Only the inert JSON block holds book text.
assert(!/\p{Script=Han}/u.test(html.replace(embedded[0],'')));
const [header,...rows]=read('src/messages.tsv').trimEnd().split('\n').map(line=>line.split('\t'));
assert.deepEqual(header,['key','zh','ja','en','de','es']);
assert.equal(paragraphs.length,526);
assert.equal(Object.keys(topics).length,116);
for(const [lang,file] of Object.entries(languages)){
  const {tr,truthLetter,editionNote,preface}=reader({language:lang});
  const original=JSON.parse(read('src/'+file+'.json'));
  const column=header.indexOf(lang);
  for(const row of rows)assert.equal(tr(row[0]),row[column],lang+' '+row[0]);
  assert.equal(truthLetter(true)+truthLetter(false),rows.find(row=>row[0]==='truth-letters')[column]);
  assert(tr('level-number',2048).includes('2048'));
  assert.equal((tr('zoom-together','ABAAAA','BBAAAA').match(/[AB]{6}/g)||[]).length,2);
  assert.deepEqual(paragraphs.map(row=>row[0]),Object.keys(original).sort());
  for(const [i,[id,zh,de,key]] of paragraphs.entries()){
    assert(tr(topics[key][1])?.trim(),lang+' topic '+key);
    const reading=lang==='zh'?zh:lang==='de'?de:translations[lang][i];
    assert.equal(reading,original[id],lang+' '+id);
  }
  const guide=editionNote(),intro=preface();
  assert(guide.includes('149')&&guide.includes('60'));
  assert(intro.includes('1918')&&intro.includes('Kürnberger'));
  assert(!/undefined|\{\d+\}/.test(guide+intro));
  if(['de','en','es'].includes(lang))assert(!/\p{Script=Han}/u.test(guide+intro));
}
console.log('Verified browser preferences, search normalization, truth symbols, front matter and 526 readings in five languages.');
