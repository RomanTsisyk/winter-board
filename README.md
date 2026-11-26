# Winter Board

**Snow on your Jira board: icicles grow on cards that have been waiting too long, and nothing leaves your browser.**

A small Chrome extension (Manifest V3) that gives Jira Cloud boards a cosmetic winter theme. The only permission it asks for by name is `storage`, plus access to `*.atlassian.net` pages so it can restyle them. It makes no network requests of its own.

> **Status:** early. It passes its tests on the fake board included in this repository and has had first runs on one real Jira Cloud board, where the garland, heading, column and card decorations appeared. Fixes for card decorations drawn twice and for missing icicles are not yet confirmed on a real site.

![Winter Board on the demo board, light theme](docs/screenshots/board-light.png)

![Winter Board on the demo board, dark theme](docs/screenshots/board-dark.png)

*Both screenshots show the real unpacked extension on the included fake board. All names and tickets are invented.*

## Features

- **Cards that age visibly.** When a card shows a "days in column" value such as `10d`, it gets frost (5 days), then a snow cap and icicles (10 days), then long icicles, an icy tint and a snowflake (20 days). The three thresholds are adjustable.
- **Winter village.** A snowy village and sky behind the board, with glass-like columns, in a light and a dark version.
- **Baubles under every card**, hanging from a small pine garland.
- **Dressed-up heading.** A robot in a knitted hat, snow on the letters, and an optional local font of your choice.
- **Extras.** A snowman in an empty column, a tree in the last column that gains one ornament per card (a star at eight), and a light garland under the top bar. The snowman and tree appear only when the column is tall enough.
- **Light and dark.** Follows the page's `data-color-mode`, otherwise your system setting.
- **Calm when you need it.** A switch for every effect, a motion switch, and no animation at all with "Reduce motion" turned on in your system.
- **One shortcut.** `Alt+Shift+W` turns everything on or off.
- **Turns itself off.** By default the theme stops after **15 January 2027**. Change or clear that date in the popup under "Thresholds and date".
- **Fails soft.** If an element it needs is not found, that effect stays off and the popup says what is missing.

## Install (load unpacked)

1. Download or clone this repository and keep the folder somewhere permanent.
2. Open `chrome://extensions` and turn on **Developer mode**.
3. Click **Load unpacked** and select the `extension/` folder.
4. Open or reload a board. Click the extension icon and open **This tab** to see which effects are working.
5. After editing any file, press the reload button on `chrome://extensions`, then reload the board.

Chrome will tell you the extension can read and change data on `atlassian.net`. That is what any content script that restyles a page needs.

**Recommended:** limit it to your own site. In `extension/manifest.json`, replace `https://*.atlassian.net/*` with `https://your-site.atlassian.net/*` in both places (`content_scripts[0].matches` and `web_accessible_resources[0].matches`), then reload the extension.

## Try it

### On the fake board

You need Node 18 or newer and a recent Chrome. There are no packages to install.

```bash
node tests/e2e.mjs              # headless; screenshots and report go to tests/out/
node tests/e2e.mjs --headful    # watch it in a visible Chrome window
```

The test loads the real unpacked extension into a temporary Chrome profile and serves `dev/fake-board.html` under a made-up `atlassian.net` address by intercepting the request. All host names are set to resolve to nothing. The profile is removed when the run ends.

- If Chrome is not found, set its path: `CHROME_PATH=/path/to/chrome node tests/e2e.mjs`.
- `--out <dir>` changes where screenshots are written.
- `--font <file.ttf>` also checks the optional font slot; without it that check is reported as skipped.

You can open `dev/fake-board.html` directly as a file, but it will look plain: the content script runs only on `atlassian.net`. The page makes no external requests, and it offers a few helpers:

- `?break=` followed by any of `age`, `draggable`, `h1`, `banner`, `pseudo` (comma-separated), or `all`, simulates markup the extension cannot use;
- in the console: `fake.setTheme('light'|'dark'|'auto')`, `fake.rerender()`, `fake.filter(true|false)`, `fake.addCards(n)`, `fake.openModal()`, `fake.closeModal()`.

### On your own Jira Cloud site

1. Use a site and project where you are free to experiment.
2. Open a board. Its address must contain `/boards/` (or `RapidBoard`).
3. If your board offers a **Days in column** option in its view or card settings, turn it on. Without a visible day count the ageing effects stay off.
4. Load the extension as above and reload the board.
5. To see icicles right away, set the thresholds in the popup to 1, 2 and 3 days.

This path has only been partly tried. Expect to adjust selectors.

## Privacy

What follows comes from reading the code in `extension/`.

**Where it runs.** The content script is loaded on all `https://*.atlassian.net/*` pages. It changes something only on pages whose address looks like a board; elsewhere it just checks the address about once a second.

**What it reads on a board page**

- the page path and query string, to decide whether this is a board;
- page structure: elements, `data-testid` and class names, computed styles and sizes, and the colour mode;
- text inside cards and columns, to find day counts such as `10d` and the column counters;
- the board heading, which it copies into a `data-wb-text` attribute on that same heading to draw the snow on the letters.

**What it changes.** It adds `data-wb-*` attributes to existing elements, sets two CSS variables on `<html>`, and loads a local font if you configure one. It adds no elements, edits no text and sends nothing to Jira.

**What it stores.** Your settings (on or off, effect switches, thresholds, end date) in `chrome.storage.local` under the key `wb`. A second key, `wbDev`, is read for debugging and is written only by the test. Board content is not stored.

**Network.** The extension code contains no `fetch`, `XMLHttpRequest`, WebSocket or beacon calls and loads no remote scripts, styles, images or fonts. The popup has one ordinary link to the Creative Commons licence, which opens only if you click it.

**Also worth knowing.** Messages starting with `[winter-board]` may appear in the page console. For troubleshooting it also prints the structure of one card there (tag names, `data-testid` values with issue keys masked, sizes and background colours, no card text). The extension's images and fonts are web-accessible to `atlassian.net` pages, so such a page could detect that the extension is installed.

## Adapting selectors

Every Jira selector lives in `extension/src/selectors.js`. Each key holds a list of candidates that are tried in order, and the first one that works wins: either a CSS selector or a built-in `@strategy` (implemented in `tagger.js`). The `data-testid` values there are **unverified guesses**; on the fake board the structural fallbacks do the work.

1. Open your board, then DevTools, then Console. Read `dev/recon-snippet.js` and paste it in.

   It only reads the DOM: no network, no page changes, no storage. It prints structure: attribute names, masked `data-testid` values (digits become `#`, parts with capitals or non-ASCII characters become `*`), flags, counts and some style values. It is written to leave out ticket text, names, URLs and the host name, which has been checked only on the fake board. Readable parts of `data-testid` values are printed as they are. **Review the output before you share it with anyone.**

2. Add what you find as the first entry of the matching list.

   | Key in `selectors.js` | Field in the output |
   |---|---|
   | `card` | `card.testid` |
   | `cardSurface` | `card.surfaces[0].testid` (or keep `@self`) |
   | `cardAge` | the `testid` or `inside` of the `card.numberLeaves` entry whose `kind` is `Nd` |
   | `column` | `column.testid`, or the entry in `columnChain` whose siblings are the other columns |
   | `columnCount` | `columns[0].countLeaves[0].testid` |
   | `title` | `h1.testid` |
   | `topNav` | `nav.testid` |

   Write them as `'[data-testid="…"]'`. Where a value contains `#` or `*`, use the readable part with `^=` or `*=`. Selectors for `cardSurface` and `cardAge` are matched inside a card, and `columnCount` inside a column. For `title`, use `'h1[data-testid="…"]'`.

3. Check a selector in the console with `document.querySelectorAll('<selector>').length`.
4. Reload the extension and the board. The popup should show `working` for each effect.

In the same file, `ageText` is the pattern for the day count (English, Ukrainian and Russian day units; the first number is taken as days) and `boardUrl` is the pattern for board addresses, which has not been checked against newer Jira URL forms.

If an effect reports `missing: free ... ::after` (or `::before`), the page already draws something in that slot and the extension leaves it alone.

## Known limits

- **Only partly tried on a real Jira.** Real markup may differ in ways that disable or misplace effects.
- Checked on macOS with Google Chrome 158. Other systems and browsers are untested.
- Age is read from text such as `10d` or `10 days`. An indicator drawn as dots or icons is not read.
- Not checked against real boards: long virtualised columns, swimlanes, cards that clip overflow, keyboard focus outlines.
- The tree assumes the last column is the finished one.
- The snow on the heading assumes it fits on one line. Headings longer than 120 characters are left alone.
- The keyboard shortcut and the `off` badge are not covered by the test.

## Project layout

```
extension/       the extension (select this folder in "Load unpacked")
  manifest.json
  src/           content scripts, styles, service worker, selector map, settings
  popup/         switches, thresholds, end date, tab status
  assets/ icons/ drawings and icons
  fonts/         empty slot for an optional font (see its README)
  NOTICE.txt     attribution
dev/             fake board and read-only reconnaissance snippet
tests/           end-to-end test
tools/           asset and icon generators, minimal DevTools Protocol client
docs/            screenshots
```

`node tools/gen-assets.mjs` regenerates the drawings in `extension/assets/` and `node tools/make-icons.mjs` the PNG icons (it needs Chrome). Both overwrite the existing files.

An optional heading font is described in [`extension/fonts/README.txt`](extension/fonts/README.txt). No font files are included.

## Attribution

The robot in the heading, popup and icons:

> The Android robot is reproduced or modified from work created and shared by Google and used according to terms described in the [Creative Commons](https://creativecommons.org/licenses/by/3.0/) 3.0 Attribution License.

Modification made here: a knitted hat was added. Android is a trademark of Google LLC. See [`extension/NOTICE.txt`](extension/NOTICE.txt).

The village, baubles, icicles, frost, snowman, trees and garland are original drawings made for this project.

## Disclaimer

This project is not affiliated with or endorsed by Atlassian or Google. Jira is a product of Atlassian.

## License

[MIT](LICENSE) for the code and the original drawings. The Android robot is not covered by it: it is used under the Creative Commons Attribution 3.0 terms described in [Attribution](#attribution).
