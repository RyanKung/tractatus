// The build verifies that every edition has a guide, including Chinese.
const readerLocales=Object.keys(guides);
// Keep language preferences separate from the offline bookmark and undo stack.
const localeStorageKey='tlp-1922-locale';

// Match the ordered list of BCP 47 tags, ignoring script, region and variants.
// The book has one Simplified Chinese reading for all Chinese preferences.
function preferredLanguage(browser){
  for(const tag of [...(browser.languages||[]),browser.language]){
    if(typeof tag!=='string')continue;
    const primary=tag.trim().toLowerCase().split(/[-_]/,1)[0];
    if(readerLocales.includes(primary))return primary;
  }
  return 'en';
}

// Old bookmarks, unknown codes and a missing preference all follow the browser.
function validLocaleChoice(value){
  return readerLocales.includes(value)?value:'auto';
}
// The host may provide the private snapshot directly or inside an envelope.
function embeddedLocale(saved){
  return validLocaleChoice((saved?.privateContent||saved)?.localeChoice);
}
// Storage can be unavailable for local files or sandboxed readers.
function initialLocaleChoice(){
  try{
    if(window.openai?.setWidgetState||window.openai?.widgetState)return embeddedLocale(window.openai.widgetState);
    return validLocaleChoice(localStorage.getItem(localeStorageKey));
  }catch{return 'auto'}
}
// Keep the choice even when the selected language matches the current browser.
let localeChoice=initialLocaleChoice();
// Only automatic selection may change as the browser preferences change.
const resolvedLocale=()=>localeChoice==='auto'?preferredLanguage(navigator):localeChoice;
// The displayed edition is independent of state.lang, which stores logical operations.
let locale=resolvedLocale();
const eastAsian=()=>locale==='zh'||locale==='ja';
// A translator can reorder arguments without modifying formulas or addresses.
const formatMessage=(template,...args)=>template.replace(/\{(\d+)\}/g,(_,i)=>args[i]);
function tr(key,...args){
  const template=messages[locale][key];
  return args.length?formatMessage(template,...args):template;
}
// Use the edition’s initials when marking assignments on the graph.
const truthLetter=truth=>tr('truth-letters')[truth?0:1];

// Fold Latin accents and full-width numbers without changing Japanese voicing.
const fold=value=>value.normalize('NFKD').toLowerCase().replace(/[\u0300-\u036f]/g,'').normalize('NFC');
// Extract readable text from the typeset German, including encoded entities.
// Keep block boundaries and inline punctuation intact in search results.
function plainGerman(html){
  const block=document.createElement('template');
  block.innerHTML=html.replace(/<\/(p|div|td|th)>|<br\s*\/?>/gi,' ');
  return block.content.textContent.replace(/\s+/g,' ').trim();
}

// Label keys remain stable when the interface is translated in place.
const shellLabels=Array.from(root.querySelectorAll('[data-i18n]'));
const shellAttributes=['aria-label','placeholder'].flatMap(attr=>
  Array.from(root.querySelectorAll('[data-i18n-'+attr+']'),node=>
    [node,attr,node.getAttribute('data-i18n-'+attr)]));

// Update the shell and the reading index together. Never change a host page’s
// language or title when only the embedded book has changed languages.
function applyLocale(){
  root.lang=locale==='zh'?'zh-Hans':locale;
  if(document.documentElement.hasAttribute('data-tractatus-book')){
    document.documentElement.lang=root.lang;
    document.title=tr('book-title')+' · '+tr('world-language');
  }
  for(const element of shellLabels)element.textContent=tr(element.dataset.i18n);
  for(const option of root.querySelectorAll('#wlocale option[lang]')){
    option.textContent=messages[option.value]['language-name'];
  }
  for(const [element,attr,key] of shellAttributes)element.setAttribute(attr,tr(key));
  root.querySelector('.imprint span').textContent=eastAsian()?'Tractatus Logico-Philosophicus':'Ludwig Wittgenstein';
  search=ids.map(id=>{
    const entry=book[id];
    entry.reading=locale==='zh'?entry.cn:locale==='de'?entry.german:translations[locale][entry.i];
    return fold([tr(entry.topic[1]),entry.reading,entry.german].join(' '));
  });
}

// Update an open search and the current reading in place. A change of mode
// alone only updates the menu, leaving both the graph and history untouched.
function changeLocale(){
  $('locale').value=localeChoice;
  const next=resolvedLocale();
  if(locale===next)return false;
  locale=next;
  applyLocale();
  previousRoute=-1;
  buildPlaceMenu();
  render();
  if(!$('index').hidden)renderIndex();
  const more=$('extra');
  if(!more.hidden){
    more.hidden=true;
    extra(more.dataset.which,false);
  }
  return true;
}

// Persist only explicit menu changes. Returning to auto removes any override.
function chooseLocale(value){
  localeChoice=validLocaleChoice(value);
  changeLocale();
  if(window.openai?.setWidgetState)return save();
  try{
    if(localeChoice==='auto')localStorage.removeItem(localeStorageKey);
    else localStorage.setItem(localeStorageKey,localeChoice);
  }catch{
    // The chosen language still applies for the rest of this session.
  }
}

// Keep the German typography available alongside each translated preface.
function preface(){
  const heading='<h3>'+tr('front-matter')+'</h3>';
  const original='<div class="orig" lang="de">'+front.Widmung+front.Motto+'<h4>Vorwort</h4>'+front.Vorwort+'</div>';
  if(locale==='de')return heading+original;
  const lines=prefaces[locale];
  const paragraph=line=>'<p>'+esc(line)+'</p>';
  return heading+lines.slice(0,2).map(paragraph).join('')+'<h4>'+tr('preface')+'</h4>'+
    lines.slice(2,-1).map(paragraph).join('')+'<p>L. W.</p><p><i>'+esc(lines.at(-1))+'</i></p>'+
    '<details><summary>'+tr('german-original')+'</summary>'+original+'</details>';
}

// Source links are fixed. Only the prose and the text of each link change.
function editionNote(){
  const original='<a href="https://www.wittgensteinproject.org/w/index.php?title=Logisch-philosophische_Abhandlung&amp;oldid=11292" target="_blank" rel="noopener noreferrer">'+tr('transcription')+'</a>';
  const diagrams='<a href="https://people.umass.edu/klement/tlp/tlp.pdf" target="_blank" rel="noopener noreferrer">'+tr('parallel-edition')+'</a>';
  const guide=guides[locale].map(line=>'<p>'+esc(formatMessage(line,worldCoords.length,edges.length))+'</p>').join('');
  return '<h3>'+tr('map-edition')+'</h3>'+guide+'<p>'+tr('edition-description')+' '+
    tr('german-source',original,diagrams)+'</p>';
}
