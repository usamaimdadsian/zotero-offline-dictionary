# WordPop Offline Dictionary

Offline English dictionary popups for **Zotero** and **Firefox**, powered by
[Open English WordNet](https://wordnet.rutgers.edu/) (~147,000 words). No
internet connection required.

> **Modified version / fork.** This is based on
> **WordPop Dictionary** by **PhD Labors**, who created the original concept
> and packaging — all credit goes to them. This fork adds a **Firefox
> version**, fixes several word-lookup gaps (see below), and replaces the
> original funding link with the maintainer's own support page.

## What it does

- **Zotero**: highlight text in the PDF/EPUB reader → the definition appears
  inside the text-selection popup.
- **Firefox**: select a word or short phrase on any page (including the
  built-in PDF viewer) → a popup appears next to the selection.
- Handles word forms automatically: plurals (`dogs`→`dog`, `children`→`child`,
  `wolves`→`wolf`, `geese`→`goose`), verb forms (`running`→`run`, `went`→`go`,
  `curtsied`→`curtsy`, `threw`→`throw`), comparatives (`happier`→`happy`),
  British↔American spellings (`colour`→`color`), and PDF ligatures (`ofﬁce`).
- Also resolves Latin/Greek plurals (`media`→`medium`, `curricula`→`curriculum`,
  `nuclei`→`nucleus`), accented words (`café`→`cafe`, `naïve`→`naive`,
  `façade`→`facade`), and modal auxiliaries (`should`, `would`, `could`,
  `ought`, …) that WordNet omits — these have built-in definitions.
- Multi-word phrases: uses the dictionary entry when one exists
  (`climate change`, `artificial intelligence`), otherwise defines the
  individual words (`machine learning` → *machine* + *learning*).
- Unknown words get a "Look up on Wiktionary" link.
- Firefox popup supports dark mode.

## Screenshots

**Firefox** — select a word on any page; `wolves` resolves to *wolf*:

| Light | Dark |
|---|---|
| ![Firefox popup, light mode](docs/images/firefox-popup-light.png) | ![Firefox popup, dark mode](docs/images/firefox-popup-dark.png) |

**Multi-word phrases** use the dictionary entry when one exists:

![Phrase lookup](docs/images/firefox-popup-phrase.png)

## Install

### Zotero (7 – 11)

1. Build (`node scripts/build.js`) or download `wordpop-zotero-*.xpi`.
2. Zotero → **Tools → Plugins → ⚙️ → Install Plugin From File…** → pick the
   `.xpi`. (You can also drag the file onto a Zotero window.)

> If you previously installed the original WordPop or an earlier build of this
> fork, uninstall it first — the plugin IDs differ, so otherwise two popups
> can appear.

### Firefox

**Easiest**: install it from
[addons.mozilla.org](https://addons.mozilla.org/en-US/firefox/addon/wordpop-offline-dictionary/)
— it's listed and signed by Mozilla, so it works in regular Firefox.

If you'd rather install from a local build (or the listing isn't available yet):

- **Quick test (any Firefox)**: `about:debugging` → **This Firefox** →
  **Load Temporary Add-on** → select the `.xpi`. It disappears when Firefox
  restarts.
- **Permanent install (release Firefox)**: sign the `.xpi` for free through
  [addons.mozilla.org/developers](https://addons.mozilla.org/developers/)
  (choose "On your own" / unlisted distribution — automated signing), then
  install the signed `.xpi` via `about:addons` → ⚙️ → **Install Add-on From
  File…**.
- **Permanent, unsigned (Developer Edition / Nightly / ESR only)**: set
  `xpinstall.signatures.required` to `false` in `about:config`, then install
  via `about:addons`.

The dictionary (~13 MB) lives in a single persistent background page shared by
all tabs, so it is loaded once per browser session (~70 MB RAM) rather than
once per tab.

## Custom words (Zotero)

Add your own definitions that override the dictionary in
`<Zotero data directory>/wordpop-words.json`:

```json
{
  "ought": "modal verb — used to indicate duty or correctness"
}
```

The file loads at plugin startup. (Firefox: not supported yet — but note that
the modal auxiliaries, WordNet's biggest omission, now have built-in
definitions and no longer need a custom entry.)

## Build from source

```sh
node scripts/build.js             # → dist/wordpop-zotero-*.xpi, dist/wordpop-firefox-*.xpi
node tests/test-lookup.js         # dictionary lookup test suite
node scripts/make-screenshots.js  # regenerate the README screenshots (needs headless Chromium)
```

Requires Node.js and the `zip` command. No other dependencies.

## Repository layout

```
shared/    dict.js (Open English WordNet data) + lookup.js (morphology/lookup)
zotero/    Zotero plugin (bootstrap.js hooks the reader selection popup)
firefox/   Firefox WebExtension (manifest V2; content script + background page)
scripts/   build.js (packages) + make-screenshots.js (README images)
tests/     lookup tests (run with node)
docs/      README screenshots
```

## Support

WordPop Offline Dictionary is free and open source. If it saves you time, you
can help keep it maintained via the maintainer's support page (the link in the
popup footer). It's pay-what-you-want — every contribution is appreciated:

- **Support page**: https://usamaimd.gumroad.com/l/wordpop-support

## License & attribution

- **Code (this fork's modifications + Firefox port)**: MIT — see
  [LICENSE](LICENSE), copyright Usama Imdad.
- **Dictionary data**: Open English WordNet — see
  [zotero/LICENSE-WordNet.txt](zotero/LICENSE-WordNet.txt).
- **Original WordPop Dictionary**: by PhD Labors. The original extension was
  distributed without a source license; this repository republishes modified
  code for personal/educational use with attribution. If you are the original
  author (or represent them) and have any concern, please
  [open an issue](https://github.com/usamaimdadsian/zotero-offline-dictionary/issues)
  and the repository will be adjusted or taken down.