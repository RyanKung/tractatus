# Tractatus for LispM

Read all 526 propositions with the German text alongside English, Chinese, Japanese or Spanish abridgments. Cut one arrow inside a nested picture and follow the change back to the outermost propositions.

[Download for Apple Silicon](https://github.com/RyanKung/tractatus/releases/download/v0.1.0/Tractatus-0.1.0-macOS-arm64.zip) · [LispM App Store](https://github.com/LispMachineLab/lispm-store/blob/main/catalog.eld) · [Web edition](https://ryankung.github.io/tractatus/)

![Proposition 4.001 in the standalone macOS app](../docs/screenshots/network.png)

## Install

**Standalone Mac app** · On Apple Silicon with macOS 15 or later, download the ZIP from [Releases](https://github.com/RyanKung/tractatus/releases/tag/v0.1.0), unzip it and move Tractatus.app to Applications. The book, GNU Emacs and LispM UI are included. The build has an ad hoc signature and no Apple notarization. [Gatekeeper](https://support.apple.com/102445) may block it. The release includes a SHA-256 file and a detached GPG signature for that file.

**LispM App Store** · In LispM Desktop open App Store, press `g` to check for updates, search for **Tractatus**, then choose **Get**. Open it from Applications. This requires a [catalog containing Tractatus](https://github.com/LispMachineLab/lispm-store/blob/main/catalog.eld). The Store installs LispM UI and the book from pinned Git revisions. No standalone Mac app is needed.

![The same selection in two nested matrix blocks after disconnecting a link](../docs/screenshots/matrix.png)

## Reading

English opens on first launch. The language menu also offers Chinese, Japanese, German, Spanish and the system preference. The four translations use the same abridged readings as the web edition. German text appears alongside the translation by default. Formulas use text notation and seven inline German illustrations use their captions.

| Key | Action |
| --- | --- |
| ← → or `p` `n` | Read in the printed order of all 526 propositions |
| `i` or `/` | Type an exact number, or use completion to search titles and text |
| `l` / `d` | Select a language / toggle the German parallel text |
| `m` | Switch between the graph and matrix, keeping the same selection |
| `a` `b` | Enter a branch. In paired mode both sides descend together |
| `j` | Enter a full path such as `ABAAAA` |
| Backspace / Esc / `0` | Move up one level / move up one level / return to the root |
| `c` | Compare the two outer branches at the same suffix, or leave comparison |
| `e` / `x` | Select an edge by name / toggle its presence |
| `s` | Open Link matches to cut or restore a whole chain or every copy of the selected stroke |
| `v` then `a` or `b` | Withdraw or restore the local projection |
| `u` | Undo navigation or edits without switching view or language |
| Tab / Return | Move to a control / activate it |
| `g` / `q` | Redraw / leave the reader |

Try `i` → `4.001` → Return, then `j` → `AAAAA` → Return. If another relation is selected, use `e` to choose `k → l`. Press `x` to cut that occurrence. Outer A now has two differences and B has one. Press `c`, then `m`. The two magnified cells belong to `AAAAA` and `BAAAA`. Clicking the matching cell in the other branch cuts it and restores agreement for B. The first cut remains. Click a false outer judgment to visit a differing stroke. The A ↔ B control beneath the figure also enters comparison. Link matches applies a change to an entire chain or to every copy.

The arrows in the fixed header turn pages. Select a chapter number to go to the start of that section. The line beneath the header tracks progress. On a narrow display the proposition comes first and the diagram follows. The colors follow the active LispM palette in an existing Emacs session.

Hover a matrix cell or arrow to see its endpoints and physical address. Select it, then click again to edit it. Marked counterparts are directly editable. Rows are sources and columns are destinations. Blank positions have no edge. On a terminal, select a text arrow or cell with Tab and Return and press `x` to edit.

The reading, language, selected relation, view, path and edits are saved in `lispm-tractatus.eld` under `user-emacs-directory`. Set `lispm-tractatus-state-file` to nil before opening for a temporary session. Undo history is local to the open buffer. The browser and Emacs keep separate saves.

## Implementation and checks

The reader loads the five editions, translations, topic links and visual scores directly from `../src`. The diagram uses the web graph’s 60 vertices and 149 visible edges. Child aliases resolve to the same fact on either side of a zoom. The edit model compares every depth, independently of the drawing’s finite detail. The native edition focuses on reading and editing these links. It omits the browser’s drag-to-compose gestures and free-form formula builder.

Run `make -C lispm check` to verify the graph export, compile a temporary copy with warnings treated as errors, run Checkdoc and execute the ERT suite. Checks require Node and GNU `timeout`. Run `node lispm/export-graph.cjs` after changing the topology or address rules in the web reader.

## Run from source

Use Emacs 30.1 or later with SVG support for the graphical edition. Keep `lispm/` and `src/` together. From the repository root, check out [LispM UI 0.17.0](https://github.com/LispMachineLab/lispm-ui/releases/tag/v0.17.0) at the same revision as the Store.

```sh
git clone https://github.com/LispMachineLab/lispm-ui.git ../lispm-ui
git -C ../lispm-ui checkout --detach "$(cat lispm/lispm-ui.rev)"
export LISPM_UI="$PWD/../lispm-ui"
./lispm/Tractatus.command
```

You can also put the LispM UI checkout and this directory on Emacs's load path and run `M-x lispm-tractatus` after loading the package. The reader uses the public figure component when available. With 0.17.0 it lays out its own square diagrams with the same mouse coordinates. It never loads Desktop.

## Build the standalone app

On Apple Silicon install Xcode command line tools and `rsvg-convert` from librsvg. Set `LISPM_UI` as above. Set `EMACS_APP` to a self-contained Emacs.app with SVG support. The release uses [Emacs+ build 364 for arm64, macOS 15](https://github.com/d12frosted/homebrew-emacs-plus/releases/download/cask-stable-364/emacs-plus-31.1-arm64-15.zip), SHA-256 `76acc048cf3413ae15fc099ef7242143add7e6ab348bd84f7341b6419320a38a`.

```sh
make -C lispm check
EMACS_APP=/Applications/Emacs.app make -C lispm release
```

The [manifest](macos/Tractatus.eld) lists the files shipped in the bundle. The [build script](macos/build.sh) uses LispM UI's packager and verifies the signature. The ZIP and checksum go in `lispm/dist/`. The standalone app saves its place under `~/Library/Application Support/com.github.ryankung.tractatus/`. The Store edition uses the host's Emacs directory.

## License and credits

Copyright 2026 Ryan Kung. The LispM reader code is licensed under [GPL-3.0-or-later](COPYING). This applies to the reader code in this directory. See [component licenses and sources](macos/NOTICES.md) and the [edition notes](../README.md) for the book and the web edition.
