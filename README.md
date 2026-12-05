# Another Perspective

One verified fact and a short true story from everyday life, one click at a time.

Visit [Another Perspective](https://miroslavreznik.github.io/jiny-pohled/).

## Content and sources

`messages.json` contains every story. Each has a stable `id`, title, number, explanation, short story and separate links to the original sources for the fact and the story. Include the data year in the fact when the source provides it. Stories are concise English paraphrases of published accounts, preserving their time context.

Keep existing identifiers when adding content. Give new stories new identifiers. The browser remembers the current round in `localStorage` and appends newly added stories to those still unread. Each new round is shuffled.

## Editing and publishing

Use Node.js 22 or newer. The project uses the Node standard library and fonts bundled in the repository.

After changing the text, regenerate the social images on Windows. The generator uses PowerShell and System.Drawing.

```powershell
node scripts/share-images.mjs
npm run build
npm run preview
```

The preview runs at http://127.0.0.1:4173/jiny-pohled/.

A push to `main` starts GitHub Actions, which builds `dist/` and publishes it to GitHub Pages. The generated `dist/` directory is ignored by Git. Commit the generated PNG images under `public/assets/share/` with the content so CI can publish them on Linux.

Each story has a static page at `/pribeh/<id>/`. Titles, text and Open Graph metadata are present in the initial HTML for readers and social crawlers. The share button opens the device's share sheet or copies the link. The LinkedIn link opens the post composer.

Instrument Serif and Barlow use the SIL Open Font License. Their licenses are included under `scripts/fonts/`.
