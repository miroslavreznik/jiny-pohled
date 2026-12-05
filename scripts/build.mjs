import { readFile, mkdir, writeFile, cp, access } from 'node:fs/promises';
import { fileURLToPath } from 'node:url';
import path from 'node:path';
import { createHash } from 'node:crypto';

const root = fileURLToPath(new URL('../', import.meta.url));
const output = path.join(root, 'dist');
const config = JSON.parse(await readFile(path.join(root, 'site.config.json'), 'utf8'));
const messages = JSON.parse(await readFile(path.join(root, 'messages.json'), 'utf8'));
const baseUrl = new URL(config.url);
const basePath = baseUrl.pathname;
const escape = (text) => String(text).replace(/[&<>"']/g, (character) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[character]);
const ids = new Set();

for (const message of messages) {
  if (!/^[a-z0-9-]+$/.test(message.id) || ids.has(message.id)) throw new Error(`Invalid or duplicate story id ${message.id}`);
  ids.add(message.id);
  for (const field of ['title', 'number', 'fact', 'story', 'statSource', 'storySource']) {
    if (typeof message[field] !== 'string' || !message[field].trim()) throw new Error(`Missing ${field} in ${message.id}`);
  }
  for (const source of [message.statSource, message.storySource]) {
    if (new URL(source).protocol !== 'https:') throw new Error(`Non-HTTPS source in ${message.id}`);
  }
}
if (messages.length === 0) throw new Error('At least one story is required');
await mkdir(output, { recursive: true });
await cp(path.join(root, 'public'), output, { recursive: true });
await cp(path.join(root, 'scripts/fonts'), path.join(output, 'assets/fonts'), { recursive: true });
const stylesheet = await readFile(path.join(root, 'public/assets/style.css'));
const script = await readFile(path.join(root, 'public/assets/app.js'));
const revision = createHash('sha256').update(stylesheet).update(script).update(JSON.stringify(messages)).digest('hex').slice(0, 10);
const data = JSON.stringify(messages).replace(/</g, '\\u003c');

function renderPage(message) {
  const url = message ? new URL(`pribeh/${message.id}/`, baseUrl).href : baseUrl.href;
  const title = message ? `${message.title} · ${config.title}` : `${config.title} · How do others live?`;
  const description = message ? `${message.number} ${message.fact} ${message.story}` : config.description;
  const imageFile = message ? `${message.id}.png` : 'social.png';
  const image = new URL(`assets/share/${imageFile}`, baseUrl).href;
  return `<!doctype html>
<html lang="en">
<head>
  <meta charset="utf-8">
  <meta name="viewport" content="width=device-width, initial-scale=1">
  <meta name="description" content="${escape(description)}">
  <meta name="theme-color" content="#344a34">
  <meta name="color-scheme" content="light dark">
  <meta name="referrer" content="strict-origin-when-cross-origin">
  <title>${escape(title)}</title>
  <link rel="canonical" href="${escape(url)}">
  <link rel="icon" type="image/png" href="${basePath}assets/share/favicon.png">
  <meta property="og:type" content="website">
  <meta property="og:locale" content="en_GB">
  <meta property="og:site_name" content="${escape(config.title)}">
  <meta property="og:title" content="${escape(title)}">
  <meta property="og:description" content="${escape(description)}">
  <meta property="og:url" content="${escape(url)}">
  <meta property="og:image" content="${escape(image)}?v=${revision}">
  <meta property="og:image:secure_url" content="${escape(image)}?v=${revision}">
  <meta property="og:image:type" content="image/png">
  <meta property="og:image:width" content="1200">
  <meta property="og:image:height" content="630">
  <meta property="og:image:alt" content="${escape(message ? `${message.title}. ${message.number} ${message.fact}` : 'Another Perspective. How do others live?')}">
  <meta name="twitter:card" content="summary_large_image">
  <meta name="twitter:title" content="${escape(title)}">
  <meta name="twitter:description" content="${escape(description)}">
  <meta name="twitter:image" content="${escape(image)}?v=${revision}">
  <link rel="stylesheet" href="${basePath}assets/style.css?v=${revision}">
  <script type="module" src="${basePath}assets/app.js?v=${revision}"></script>
</head>
<body>
  <a class="skip-link" href="#jiny-pohled">Skip to the story</a>
  <header class="site-header">
    <a class="brand" href="${basePath}">${escape(config.title)}</a>
    <span class="position" id="jp-position"></span>
  </header>
  <main id="jiny-pohled" data-story-id="${message?.id ?? ''}" data-base-url="${escape(baseUrl.href)}">
    <div class="reading" id="jp-reading" aria-live="polite" aria-atomic="true">
      <div class="intro" id="jp-intro"${message ? ' hidden' : ''}>
        <h1>How do others live?</h1>
        <p>One verified fact and a short story from everyday life.</p>
      </div>
      <article class="message" id="jp-message" aria-labelledby="jp-title"${message ? '' : ' hidden'}>
        <h1 id="jp-title">${escape(message?.title ?? '')}</h1>
        <p class="stat"><strong class="number" id="jp-number">${escape(message?.number ?? '')}</strong><span class="fact" id="jp-fact">${escape(message?.fact ?? '')}</span></p>
        <p class="story" id="jp-story">${escape(message?.story ?? '')}</p>
        <nav class="sources" aria-label="Story sources">
          <a id="jp-stat-source"${message ? ` href="${escape(message.statSource)}"` : ''} target="_blank" rel="noopener noreferrer">Fact source</a>
          <a id="jp-story-source"${message ? ` href="${escape(message.storySource)}"` : ''} target="_blank" rel="noopener noreferrer">Story source</a>
        </nav>
      </article>
    </div>
    <div class="actions">
      <button class="button primary" type="button" id="jp-next" aria-controls="jp-reading" hidden><span id="jp-next-label">Show me a story</span></button>
      <button class="button secondary" type="button" id="jp-share" hidden>Share this story</button>
      <a class="linkedin" id="jp-linkedin" target="_blank" rel="noopener noreferrer" hidden>Share on LinkedIn</a>
    </div>
    <p class="feedback" id="jp-feedback" role="status" aria-live="polite"></p>
    <div class="manual-copy" id="jp-manual-copy" hidden><label>Story link<input id="jp-copy-url" type="url" readonly></label></div>
    <noscript><nav class="fallback" aria-label="All stories"><p>Choose a story.</p><ul>${messages.map((item) => `<li><a href="${basePath}pribeh/${item.id}/">${escape(item.title)}</a></li>`).join('')}</ul></nav></noscript>
  </main>
  <footer class="site-footer">
    <details><summary>About this project and its sources</summary><div class="about">
      <p>Another Perspective shares short stories about everyday life around the world. Each story pairs a verified fact with links to the original sources.</p>
      <p>Stories are condensed paraphrases of published accounts. Figures refer to the groups, years and definitions described in the text. Each story reflects an individual experience from the time of the original report.</p>
      <p>This browser remembers your reading position and story order. Each story appears once per round.</p>
      <p><a href="${escape(config.repository)}" target="_blank" rel="noopener noreferrer">Project source code</a></p>
    </div></details>
  </footer>
  <script type="application/json" id="message-data">${data}</script>
</body>
</html>
`;
}

for (const message of messages) {
  await access(path.join(output, 'assets/share', `${message.id}.png`));
  const directory = path.join(output, 'pribeh', message.id);
  await mkdir(directory, { recursive: true });
  await writeFile(path.join(directory, 'index.html'), renderPage(message));
}
await access(path.join(output, 'assets/share/social.png'));
await access(path.join(output, 'assets/share/favicon.png'));
await writeFile(path.join(output, 'index.html'), renderPage());
await writeFile(path.join(output, '.nojekyll'), '');
await writeFile(path.join(output, 'sitemap.xml'), `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9"><url><loc>${escape(baseUrl.href)}</loc></url>${messages.map((message) => `<url><loc>${escape(new URL(`pribeh/${message.id}/`, baseUrl).href)}</loc></url>`).join('')}</urlset>\n`);
await writeFile(path.join(output, '404.html'), `<!doctype html><html lang="en"><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><meta name="robots" content="noindex"><title>Page not found · Another Perspective</title><link rel="stylesheet" href="${basePath}assets/style.css"><main><div class="reading intro"><h1>We couldn't find that page.</h1><p><a href="${basePath}">Open Another Perspective</a></p></div></main></html>`);
console.log(`Built ${messages.length + 1} shareable pages for ${baseUrl.href}`);
