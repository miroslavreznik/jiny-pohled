const root = document.getElementById('jiny-pohled');
const messages = JSON.parse(document.getElementById('message-data').textContent);
const byId = new Map(messages.map((message) => [message.id, message]));
const ids = [...byId.keys()];
const storageKey = 'jiny-pohled:reading:v1';
const baseUrl = new URL(root.dataset.baseUrl);
const get = (name) => document.getElementById(`jp-${name}`);
let order = [];
let position = -1;
let displayedId = '';

function shuffle(items) {
  const shuffled = [...items];
  for (let index = shuffled.length - 1; index > 0; index -= 1) {
    const swap = Math.floor(Math.random() * (index + 1));
    [shuffled[index], shuffled[swap]] = [shuffled[swap], shuffled[index]];
  }
  return shuffled;
}

function restore() {
  try {
    const saved = JSON.parse(localStorage.getItem(storageKey));
    const validPosition = Number.isInteger(saved?.position) && saved.position >= 0 && saved.position < saved.order?.length;
    if (!Array.isArray(saved?.order) || !validPosition) return;
    const unique = new Set(saved.order);
    if (unique.size !== saved.order.length || !saved.order.every((id) => byId.has(id))) return;
    const additions = ids.filter((id) => !unique.has(id));
    order = [...saved.order, ...shuffle(additions)];
    position = saved.position;
  } catch {
    // Reading remains available if browser storage is unavailable or invalid.
  }
}

function persist() {
  try {
    localStorage.setItem(storageKey, JSON.stringify({ order, position }));
  } catch {
    // Continue the current round in memory when the browser cannot save it.
  }
}

function storyUrl(id) {
  return new URL(`pribeh/${id}/`, baseUrl).href;
}

function display(id, updateUrl = true) {
  const message = byId.get(id);
  displayedId = id;
  get('title').textContent = message.title;
  get('number').textContent = message.number;
  get('fact').textContent = message.fact;
  get('story').textContent = message.story;
  get('stat-source').href = message.statSource;
  get('story-source').href = message.storySource;
  get('intro').hidden = true;
  get('message').hidden = false;
  get('share').hidden = false;
  get('linkedin').hidden = false;
  get('linkedin').href = `https://www.linkedin.com/sharing/share-offsite/?url=${encodeURIComponent(storyUrl(id))}`;
  get('next-label').textContent = position === order.length - 1 ? 'Zamíchat nové kolo' : 'Další zpráva';
  get('position').textContent = `${position + 1} z ${order.length}`;
  get('feedback').textContent = '';
  get('manual-copy').hidden = true;
  document.title = `${message.title} · Jiný pohled`;
  document.querySelector('link[rel="canonical"]').href = storyUrl(id);
  if (updateUrl) history.replaceState(null, '', new URL(storyUrl(id)).pathname);
}

function nextMessage() {
  if (position + 1 >= order.length) {
    order = shuffle(ids);
    if (order.length > 1 && order[0] === displayedId) {
      const swap = 1 + Math.floor(Math.random() * (order.length - 1));
      [order[0], order[swap]] = [order[swap], order[0]];
    }
    position = -1;
  }
  position += 1;
  display(order[position]);
  persist();
}

async function shareMessage() {
  const message = byId.get(displayedId);
  const url = storyUrl(displayedId);
  if (navigator.share) {
    try {
      await navigator.share({ title: `${message.title} · Jiný pohled`, url });
      return;
    } catch (error) {
      if (error.name === 'AbortError') return;
    }
  }
  try {
    await navigator.clipboard.writeText(url);
    get('feedback').textContent = 'Odkaz na příběh je zkopírovaný.';
  } catch {
    get('copy-url').value = url;
    get('manual-copy').hidden = false;
    get('copy-url').focus();
    get('copy-url').select();
    get('feedback').textContent = 'Odkaz si můžeš zkopírovat z pole.';
  }
}

restore();
const linkedId = root.dataset.storyId;
if (byId.has(linkedId)) {
  if (order.length === 0) order = shuffle(ids);
  const existingPosition = order.indexOf(linkedId);
  if (existingPosition > position) {
    order.splice(existingPosition, 1);
    order.splice(position + 1, 0, linkedId);
    position += 1;
    persist();
  }
  display(linkedId, false);
} else if (position >= 0) {
  display(order[position]);
}

get('next').hidden = false;
get('next').addEventListener('click', nextMessage);
get('share').addEventListener('click', shareMessage);
