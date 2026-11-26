Optional local font for the board heading

No font is included. Without one, the heading uses fonts from your system
(for example Avenir Next on macOS or Segoe UI on Windows), then system-ui.

Suggested font: Unbounded
  Source:  https://github.com/google/fonts/tree/main/ofl/unbounded
  Files:   Unbounded[wght].ttf (variable weight) and OFL.txt (check the exact file name on the page)
  License: SIL Open Font License 1.1 (read OFL.txt)

Steps:
  1. Download the two files yourself from the link above (the extension downloads nothing).
  2. Put them in this folder (extension/fonts/).
  3. In extension/src/config.js set: titleFontFile: 'Unbounded[wght].ttf'
  4. On chrome://extensions press reload for the extension, then reload the board.
  5. The popup, section "This tab", should show "font: loaded".

Other fonts under OFL 1.1:
  Pacifico  https://github.com/google/fonts/tree/main/ofl/pacifico
  Rubik     https://github.com/google/fonts/tree/main/ofl/rubik
