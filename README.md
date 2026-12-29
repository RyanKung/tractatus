# Tractatus

Read Ludwig Wittgenstein’s *Tractatus Logico-Philosophicus* from 1 to 7 on one editable diagram. Cut an arrow at [1.21](https://ryankung.github.io/tractatus/#p-1.21). The gap stays there as you turn the page. By [4.25](https://ryankung.github.io/tractatus/#p-4.25), a proposition that describes that arrow has become false.

[Read online](https://ryankung.github.io/tractatus/) · [Download the offline HTML](https://raw.githubusercontent.com/RyanKung/tractatus/main/index.html) · [Build from source](#build-and-test)

## Read in the browser

Open the [web reader](https://ryankung.github.io/tractatus/) or save [index.html](index.html) and open it locally. The single file contains all 526 propositions, the illustrations and the interaction code.

- **Turn pages** with the arrows beside the proposition number, the left and right arrow keys, or a horizontal swipe across the text. The header stays in place. The left arrow goes back one proposition in printed order and keeps your edits. **Back** undoes the last navigation or edit.
- **Find a passage** with `/` or **Index**. Search by number, topic, text in the current language or the German original. Full-width digits work, and Latin accents are optional. **Numbering** follows the book’s hierarchy. **Read from here** follows the diagram.
- **Share a location** by appending a number and optionally a branch path to the URL, as in [2.01](https://ryankung.github.io/tractatus/#p-2.01) or [2.1513 at AA](https://ryankung.github.io/tractatus/#p-2.1513/AA). A path opens that position in the recipient’s own diagram.
- **Choose a language** beside **Index**. The browser edition uses the first supported language in the browser’s preferences, falling back to English. Choose English, Chinese, Japanese, German or Spanish to override it. **Browser default** clears the override. The diagram, selection and undo history survive a language change.

The browser saves your place when local storage is available. It stores the language separately under `tlp-1922-locale`. With storage disabled, a manual language choice lasts for the current page. Embedded readers use a private snapshot with limited space for edits.

### Follow one edit through the book

Start with the original arrangement. At [1.21](https://ryankung.github.io/tractatus/#p-1.21), click the highlighted `b → c`. A solid arrow becomes dashed. At 2 and 2.01 the two objects are still there. The combination is possible and absent.

At [2.141](https://ryankung.github.io/tractatus/#p-2.141), the teal path `j → k → l` depicts the red path `b → c → d`. The teal path is intact, yet the picture is false. Choose **Depict this picture**. Another path now depicts `j → k → l`. This second picture is true. **Previous picture** returns to the first with the gap still in place.

At 4.25, `R(b,c)` is false. At 4.46, `p ∨ ¬p` is still true. Further on, 6.341 and 6.342 lay square and triangular grids over the same links. At 6.54 you can hide the reading marks. At 7 only the links that hold and the objects they connect remain. Return to 1.21 to rejoin `b → c`.

### Find the picture, thought and sign

At 2.141 click the teal point `k` to see which object it represents. The fine dotted line leads to [2.1514](https://ryankung.github.io/tractatus/#p-2.1514). **Remove mapping** leaves both paths in the world and withdraws the comparison. **Choose a picture** lets another intact path depict the same situation. **Swap roles** requires two intact paths.

Click the body of a teal arrow to highlight the thought and what it depicts (3 and 3.5). Click the inscription beside it to read the proposition (3.12 and 4). **Change notation** switches between `R(a,b)` and `a R b` without changing the mapping. Switching from `∧` to `∨` changes the truth conditions.

At [3.14](https://ryankung.github.io/tractatus/#p-3.14) follow `j → k → l` and `i → f → l` to their meeting point. Hide the formulas and the construction is still visible. Return to [1.1](https://ryankung.github.io/tractatus/#p-1.1) and hover over `l` to find it among the other facts of the world.

Cutting `b → c` makes `p` and `p ∧ q` false while leaving all 16 signs intact. Cutting `j → k` instead breaks part of the sign itself. Ten constructions depend on that link. Rejoin it to read them again.

### Build propositions from p and q

The teal subgraph has 16 points and 24 directed links. Each round point takes the joint negation of its inputs. With one input this gives ordinary negation. With two it is true only when both inputs are false. At `l`, the inputs `¬p` and `¬q` yield `p ∧ q`.

Drag `¬p` onto `¬q` to select that point, or select a sign by position and choose **Joint negation with…**. Repeated joint negation gives 2, 5, 10 and finally 16 distinct truth conditions for two elementary propositions. Equivalent formulas share a point. You can choose any of the 149 links as `p` or `q` and explore further combinations in the reading pane.

## Read a picture of the network

At [4.001](https://ryankung.github.io/tractatus/#p-4.001), A depicts the entire network of propositions, including A and B. B depicts the network inside A. The two arrows into `κ` form the sign for `A ∧ B`. Cut one input and the conjunction is incomplete. Remove A’s projection instead and the arrangement in A remains available for B to depict, but A no longer makes an assertion.

Press `A` or `B`, scroll over a branch or pinch to zoom. The path `BA` means B followed by the A inside it. Each level has its own A and B. The header keeps the judgments for the outermost pair. Press `0` to return to the overview.

### Network and matrix

The two views share a page, path, selection and edits throughout the book. Switching views consumes no undo step. The paired view folds away outside the passages on recursive depiction and reopens when you return.

| Network | Matrix | Meaning |
| --- | --- | --- |
| Solid arrow | Filled cell | The link holds. |
| Dashed arrow | Hollow cell | The link is possible and absent. |
| No arrow | Blank cell | There is no such link. |
| Fine dotted mapping | Diamond | A point represents another point. This correspondence is separate from the editable links. |

Rows give sources and columns give destinations. Hover over a cell to preview its arrow. Select it and choose **Cut** or **Rejoin**. Enter A or B through its diagonal block. **Zoom in on this level** enlarges the local cells. Escape leaves that close-up or moves up one level.

At `AA`, the `k → l` inside A has the address `AAA@31`. In the network it appears as `k′ → l′`. Zoom into A and the same link becomes `k → l`. The link at `AA@31` can be edited independently.

Select a colored arrow to see the corresponding links at their actual positions. A numbered ring marks overlapping links. Click the number to separate them. Select a path such as `ABAAAA ↤ BBAAAA` to enlarge both branches together. They share the suffix `BAAAA`, each inside its own chain of ancestors. Click either child to descend together, or a parent path to move both sides back. At depth ten the display starts folding intermediate levels behind an ellipsis. The dotted arrow’s `=` or `≠` compares just the marked pair. The outer judgments cover every level.

### What changes at depth five?

Open [4.001 at AAAAA](https://ryankung.github.io/tractatus/#p-4.001/AAAAA) with all projections and construction links intact. Change only `k → l`. Each row continues from the last.

| Action | Differences for outer A | Differences for outer B |
| --- | --- | --- |
| Cut at `AAAAA` | 2 | 1 |
| Cut its counterpart at `BAAAA` | 3 | 0 |
| Cut at `ABAAAA` | 3 | 1 |
| Cut at `BBAAAA` | 4 | 0 |

A single cut at `AAAAA` changes both `AAAAA ↦ AAAA` and `AAAAAA ↦ AAAAA` for A. For B it changes `BAAAA ↦ AAAAA`. Open the difference count to visit each pair. After the second cut B is true again. A now has a third mismatch at `ABAAAA ↦ BAAAA`. The third cut moves that mismatch one level deeper.

For every suffix `s`, outer A compares `As` with `s`, and outer B compares `Bs` with `As`. The same rule starts afresh at each level. The comparison covers the 24 construction links and the two inputs to `κ` at every address. It compares the presence of those links directly. Gray background links, dotted mappings and the truth values of nested assertions do not enter the count. An active projection is true exactly when the count is zero.

### Keep the gap and restore agreement

Start again with just the gap at `AAAAA`. Under **Link matches**, choose **Cut chain** along outermost A. The same link is now absent at the root, `A`, `AA`, `AAA` and so on. Outer A is true. B differs at infinitely many positions.

Choose **Cut everywhere** to leave the gap in every branch. Both pictures now agree. To see why this is necessary, suppose A and B are both true. Removing a leading A preserves the link’s state. A leading B can be replaced by A and then removed. Every path reduces to the root.

A chain changes only the leading run of A’s. For `AABA` it includes `BA`, `ABA`, `AABA`, `AAABA` and so on. **Rejoin**, **Rejoin chain** and **Rejoin everywhere** restore one position, one chain or all copies of the selected link. **Reset level** clears local edits and projection settings while keeping the broader rules.

## Text and interpretation

The German text follows [The Ludwig Wittgenstein Project’s transcription of the 1922 edition](https://www.wittgensteinproject.org/w/index.php?title=Logisch-philosophische_Abhandlung&oldid=11292). Formulas have been reset and diagrams redrawn with reference to [Klement’s parallel edition](https://people.umass.edu/klement/tlp/tlp.pdf).

The Chinese edition retains nine supplied translations from 1 through 2.01 and abridges the remaining propositions. The English, Japanese and Spanish readings of all 526 propositions derive from the Chinese readings. The dedication, motto and preface were translated separately from German.

In 3.144 Wittgenstein compares names to points and propositions to arrows. The choice of paths, recursive pictures, truth rules, ten entry points, 116 topics and cross-references is this edition’s interpretation. So are the uses of boundaries, grids and disappearing labels in the later passages.

## Build and test

Run `python3 build.py` from the repository root to regenerate `index.html`. The build uses the Python standard library. It checks edition numbering and order, topics, cross-references, message placeholders and one visual instruction per proposition. Proposition numbers are strings so that 2.01 and 2.1 remain distinct.

```sh
python3 build.py
for test in test-*.cjs; do node "$test" || exit 1; done
```

The Node tests cover the graph, truth conditions, shared links, correspondence, paired zoom, chain and global edits, bookmarks and localization. The browser checks need Chromium and `playwright-core`. Set `CHROMIUM_PATH` and `PLAYWRIGHT_CORE` to use local installations.

```sh
node check-locale.cjs 320 390 1280
node check-reading.cjs --strict 390 1280
node check-matrix.cjs 390 1280
```

The reading and matrix checks traverse the book at each specified width. Add `--quick` to sample passages or `--locale=de-DE` to change languages.

### Seed an embedded reading

Each command also writes an embeddable fragment to the specified file. A saved bookmark takes precedence. The offline edition keeps its own starting position.

```sh
python3 build.py book.html AAAAA@31
python3 build.py paired.html ABAAAA@31 AAAAA BAAAA ABAAAA --paired
python3 build.py saved.html --reading position.json
```

The first opens at the fifth level with `k → l` cut. The second cuts the link everywhere, rejoins it at three addresses and opens the paired view at `ABAAAA`. The last reads a position such as the following from `position.json`.

```json
{"chapter":"2.1513","path":"AA","pin":{"path":"AA","id":31},"changes":{"AAAA":[31]}}
```

### Source guide

| Files under `src/` | Purpose |
| --- | --- |
| `german.json`, `chinese.json`, `en.json`, `ja.json`, `es.json` | Five editions keyed by proposition number |
| `front.json`, `prefaces.json`, `guides.json` | German front matter, translations and reading guides |
| `messages.tsv`, `i18n.js` | Interface and topic labels in `key`, `zh`, `ja`, `en`, `de`, `es` order, language selection and search. Keep all numbered placeholders when translating. |
| `subjects.tsv` | First proposition of each topic, diagram type, ASCII message ID and cross-references |
| `score-123.tsv`, `score-45.tsv`, `score-67.tsv`, `reading.js` | Each proposition’s number, scene and focus, and how they apply to the current selection |
| `graph.js`, `addresses.js` | Geometry, truth functions, shared physical addresses and comparison across all depths |
| `language.js`, `recursion.js` | Construction of signs, projections and truth conditions |
| `fractal.js`, `correspondence.js`, `paired.js` | Nested layouts, editable matches and simultaneous zoom |
| `matrix-plot.js`, `matrix.js`, `matrix.css` | Block layout, cell selection, arrow previews and editing |
| `reader.js`, `reader.html`, `reader.css`, `shell.html`, `paper.css` | Reader controls, diagrams, offline document and color themes |

Each level displays 60 objects and 149 possible links, 141 initially present. The construction reuses seven points and seven links of the original 15-point, 40-link graph. Each child shares its upper 24 links with its parent. A child is drawn at 46% of the parent’s scale. Zooming switches to its own coordinates, so the screen’s resolution limits visible detail without setting a maximum path length.

Bookmarks store changes relative to the initial arrangement. The key `**` marks global cuts, `*` followed by a shortest chain address marks chain exceptions, and a plain path marks individual exceptions. A global operation clears narrower exceptions for that link. The evaluator compares these rules and their finite exceptions directly, so it can detect infinitely many mismatches without expanding an infinite tree.
