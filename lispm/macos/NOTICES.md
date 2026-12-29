# Tractatus for macOS

The original LispM reader code in [lispm/](https://github.com/RyanKung/tractatus/tree/v0.1.0/lispm) is © 2026 Ryan Kung and licensed under GPL-3.0-or-later. See COPYING. This license applies to the reader code. The web edition and the texts retain their existing attribution. See [edition notes](https://github.com/RyanKung/tractatus/blob/v0.1.0/README.md).

The German text follows the 1922 transcription from [The Ludwig Wittgenstein Project](https://www.wittgensteinproject.org/w/index.php?title=Logisch-philosophische_Abhandlung&oldid=11292). The Chinese, English, Japanese and Spanish readings are abridged.

## Components and sources

- [LispM UI 0.17.0](https://github.com/LispMachineLab/lispm-ui/tree/4fbdfbb0f339911fc635767a6dff5ca15dc7051f) includes the launcher and packaging support. Copyright Ryan.K and contributors, AGPL-3.0-or-later. See COPYING.LispM-UI and launcher.c. The app includes the Lisp sources in Contents/Resources/app/lisp.
- [GNU Emacs 31.1](https://github.com/emacs-mirror/emacs/tree/a360712c9d272d950d8d8255ef74570f7e90b7d9), copyright Free Software Foundation, Inc. and contributors, GPL-3.0-or-later. See Contents/Resources/etc/COPYING and the notices shipped with Emacs.
- The embedded runtime comes from [Emacs+ stable cask build 364](https://github.com/d12frosted/homebrew-emacs-plus/releases/tag/cask-stable-364). Its [build scripts, patches and dependency recipes](https://github.com/d12frosted/homebrew-emacs-plus/tree/bfeebbd66e4fe91f3402b235f79f7dde22d8adea) are available separately. Bundled libraries retain their own licenses.
- [Tractatus build instructions](https://github.com/RyanKung/tractatus/blob/v0.1.0/lispm/README.md) cover the runtime, launcher, icons and resource layout. The launcher, bundle metadata and startup configuration are specific to this reader.
