"""Build an offline reading instrument from the book, visual score and map code."""
from pathlib import Path
import html, json, re, sys
# Keep numbered order as text. Converting to decimal numbers would lose distinctions.
base=Path(__file__).resolve().parent
src=base/'src'
def read(name):
    """Read a UTF-8 project asset."""
    return (src/name).read_text(encoding='utf8')
def encode(value):
    """Prevent book text from ending its enclosing script element."""
    return json.dumps(value,ensure_ascii=False,separators=(',',':')).replace('<',r'\u003c').replace(chr(92)+'"',r'\u0022')
de=json.loads(read('german.json'))
cn=json.loads(read('chinese.json'))
front=json.loads(read('front.json'))
assert list(de)==list(cn)==sorted(cn) and len(cn)==526
assert list(cn)[:9]==['1','1.1','1.11','1.12','1.13','1.2','1.21','2','2.01']
assert all(tag not in ''.join(de.values()) for tag in ('<script','<iframe','<img','src='))
# Align by full textual ID before dropping repeated keys for the offline book.
translations={}
for locale in ('ja','en','es'):
    edition=json.loads(read(f'{locale}.json'))
    assert list(edition)==list(cn),f'Incorrect numbering in {locale}'
    assert all(isinstance(v,str) and v.strip() for v in edition.values())
    translations[locale]=list(edition.values())

# UI strings are plain text. They may be used in both HTML attributes and SVG.
header,*rows=read('messages.tsv').splitlines()
assert header.split('\t')==['key','zh','ja','en','de','es']
messages={lang:{} for lang in header.split('\t')[1:]}
for row in rows:
    key,*values=row.split('\t')
    assert re.fullmatch(r'[a-z][a-z0-9-]*',key) and len(values)==len(messages) and key not in messages['en'],key
    assert not any(c in row for c in '<>&"'),key
    for lang,value in zip(messages,values):
        assert value.strip() and sorted(re.findall(r'{\d+}',values[0]))==sorted(re.findall(r'{\d+}',value)),(key,lang)
        messages[lang][key]=value
guides=json.loads(read('guides.json'))
prefaces=json.loads(read('prefaces.json'))
assert set(guides)==set(messages) and set(prefaces)==set(guides)-{'de'}
for lines in guides.values():
    assert len(lines)==9 and all(lines) and re.findall(r'{\d+}',''.join(lines))==['{0}','{1}']
assert all(len(lines)==11 and all(lines) for lines in prefaces.values())
# Each breakpoint introduces one new reading topic until the next one in textual order.
breaks={}
for line in read('subjects.tsv').splitlines():
    key,mode,caption,refs=line.split('\t')
    assert key in cn and set(refs.split())<=set(cn)
    assert key not in breaks and caption in messages['en'],caption
    breaks[key]=[mode,caption,refs.split()]
assert list(breaks)==[k for k in cn if k in breaks]
# Every proposition has its own entry. Never carry the last instruction
# forward over a missing row or choose a drawing from a numeric suffix.
scenes={'world','local','picture','language','recursion','logic','limit'}
terms=set('''all facts gaps space layers edge ends object near shape path second
sign marks pair projection compare names words context p q inputs outputs
conditions negate nor conjunction disjunction entail taut contradiction iterate
equal count chance grid triangles law boundary eye outside veil bare silence'''.split())
score={}
for name in ('score-123.tsv','score-45.tsv','score-67.tsv'):
    for row in read(name).splitlines():
        if not row or row.startswith('#'):continue
        key,scene,focus=row.split('\t')
        words=focus.split()
        assert key in cn and key not in score and scene in scenes,row
        assert words and set(words)<=terms and len(set(words))==len(words),row
        score[key]=[scene,words]
assert list(score)==list(cn),'Missing or unordered visual readings'
# Never infer the commentator's cross-references from decimal proximity.
body=[]
for key in de:
    if key in breaks:topic=key
    assert key[0]==topic[0] and cn[key] and de[key]
    body.append([key,cn[key],de[key],topic,*score[key]])
maps='\n'.join(read(file) for file in ('recursion.js','fractal.js','correspondence.js','paired.js'))
script=(read('reader.js').replace('/*I18N*/',read('i18n.js'))
        .replace('/*GRAPH*/',read('graph.js')+chr(10)+read('addresses.js'))
        .replace('/*LANGUAGE*/',read('language.js')).replace('/*RECURSION*/',maps)
        .replace('/*READING*/',read('reading.js'))
        .replace('/*MATRIX*/',read('matrix-plot.js')+chr(10)+read('matrix.js')))
shell=read('reader.html')
# Catch missing captions at build time, even on rarely visited pages.
required=set(re.findall(r"\btr\('([^']+)'",script))
required.update(re.findall(r'data-i18n(?:-aria-label|-placeholder)?="([^"]+)',shell))
assert not required-messages['en'].keys(),required-messages['en'].keys()
data=[body,breaks,front,translations,messages,guides,prefaces]
fragment=shell.replace('/*STYLE*/',read('reader.css')+chr(10)+read('matrix.css')).replace('/*SCRIPT*/',script).replace('/*DATA*/',encode(data))
assert len(fragment.encode())<1000000
# The host version and the offline edition share all text and all interaction code.
if len(sys.argv)>1:
    # The conversation can open on one missing stroke without making
    # that example the starting position of the offline book.
    embedded=fragment
    if len(sys.argv)>2 and sys.argv[2]=='--reading':
        # Resume an embedded matrix at a specific numbered passage. Use
        # the existing reader data format and never seed the offline file.
        position=json.loads(Path(sys.argv[3]).read_text(encoding='utf8'))
        if position.get('chapter') not in cn:raise ValueError('Unknown proposition')
        start=html.escape(encode(position),quote=True)
        embedded=embedded.replace('id="welt526"',f'id="welt526" data-start-reading="{start}"',1)
    elif len(sys.argv)>2:
        gap=sys.argv[2]
        if not re.fullmatch(r'[AB]+@[0-9]+',gap):
            raise ValueError('Expected an address and wire ID, e.g. AAAAA@31')
        attributes=f'data-start-gap="{gap}"'
        # Optional restored occurrences of this stroke over a global gap.
        paired='--paired' in sys.argv[3:]
        restored=list(dict.fromkeys(arg for arg in sys.argv[3:] if arg!='--paired'))
        if paired:attributes+=' data-start-paired="true"'
        if restored:
            if not all(re.fullmatch('[AB]+',path) for path in restored):
                raise ValueError('Expected paths consisting of A and B')
            attributes+=f' data-start-on="{",".join(restored)}"'
        embedded=embedded.replace('id="welt526"',f'id="welt526" {attributes}',1)
    assert len(embedded.encode())<1000000
    Path(sys.argv[1]).write_text(embedded,encoding='utf8')
edition=read('shell.html').replace('/*PAPER*/',read('paper.css')).replace('<!--BOOK-->',fragment)
(base/'index.html').write_text(edition,encoding='utf8')
print('Verified',len(body),'propositions and',len(breaks),'topic anchors.',len(edition.encode()),'bytes')
