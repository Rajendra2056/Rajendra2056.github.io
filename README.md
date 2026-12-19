# R-Verse

Free science and computer notes for Class 7 to 10, plus a few small tools and games.
Live at https://rajendrachaudhary.com.np (GitHub Pages, no build step).

## Adding notes

1. Put the PDF in `pdfs/`.
2. Run `python add_notes.py` and answer the questions (title, class, subject, type).
3. Commit and push.

The notes page, the class counts and the "Recently added" list on the home page all read from
`data/notes.json`, so nothing else needs editing. You can also edit that file by hand.

## Folders

- `assets/` shared CSS and JavaScript
- `data/notes.json` the notes catalogue
- `pdfs/` the note files
- `vendor/` third-party libraries kept locally (QR code, jQuery)
- `chess/` chess game; `chess/engine.js` is the computer opponent

## Credits

Chess board: [chessboard.js](https://chessboardjs.com) (MIT). Move rules: [chess.js](https://github.com/jhlywa/chess.js) (BSD).
QR codes: [qrcode-generator](https://github.com/kazuhikoarase/qrcode-generator) (MIT).
