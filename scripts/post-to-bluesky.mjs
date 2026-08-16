// Posts a random Maurice strip to Bluesky.
//
// Needs two environment variables:
//   BSKY_HANDLE    e.g. gracelandwest.com
//   BSKY_PASSWORD  an APP PASSWORD from Bluesky settings, never the real one
//
// Run locally with:
//   BSKY_HANDLE=... BSKY_PASSWORD=... node scripts/post-to-bluesky.mjs
//
// Add --dry-run to pick a strip and print what it would post without posting.

import { readFile } from 'node:fs/promises';

const PDS = 'https://bsky.social';
const SITE = 'https://gracelandwest.com';
const DRY = process.argv.includes('--dry-run');

const handle = process.env.BSKY_HANDLE;
const password = process.env.BSKY_PASSWORD;

if (!handle || !password) {
  console.error('Missing BSKY_HANDLE or BSKY_PASSWORD');
  process.exit(1);
}

// ---- pick a strip -------------------------------------------------

const data = JSON.parse(await readFile('src/data/maurice.json', 'utf8'));
const strip = data.strips[Math.floor(Math.random() * data.strips.length)];
const panel = strip.panels[0];
const url = `${SITE}/comics/maurice/${strip.number}`;
const text = `Maurice the Beaver #${strip.number}\n${url}`;

console.log(`Picked strip #${strip.number} (${panel})`);

if (DRY) {
  console.log('--- dry run, not posting ---');
  console.log(text);
  process.exit(0);
}

// ---- log in -------------------------------------------------------

async function api(path, options = {}) {
  const res = await fetch(`${PDS}/xrpc/${path}`, options);
  if (!res.ok) {
    throw new Error(`${path} failed: ${res.status} ${await res.text()}`);
  }
  return res.json();
}

const session = await api('com.atproto.server.createSession', {
  method: 'POST',
  headers: { 'Content-Type': 'application/json' },
  body: JSON.stringify({ identifier: handle, password }),
});

const auth = { Authorization: `Bearer ${session.accessJwt}` };

// ---- upload the image ---------------------------------------------

const bytes = await readFile(`public/comics/maurice/strips/${panel}`);

const uploaded = await api('com.atproto.repo.uploadBlob', {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'image/jpeg' },
  body: bytes,
});

// ---- build the link facet -----------------------------------------
// Bluesky needs byte offsets, not character offsets, to know which
// part of the text is a link.

const before = Buffer.byteLength(`Maurice the Beaver #${strip.number}\n`, 'utf8');
const facets = [
  {
    index: { byteStart: before, byteEnd: before + Buffer.byteLength(url, 'utf8') },
    features: [{ $type: 'app.bsky.richtext.facet#link', uri: url }],
  },
];

// ---- post ----------------------------------------------------------

await api('com.atproto.repo.createRecord', {
  method: 'POST',
  headers: { ...auth, 'Content-Type': 'application/json' },
  body: JSON.stringify({
    repo: session.did,
    collection: 'app.bsky.feed.post',
    record: {
      $type: 'app.bsky.feed.post',
      text,
      facets,
      langs: ['en'],
      createdAt: new Date().toISOString(),
      embed: {
        $type: 'app.bsky.embed.images',
        images: [
          {
            image: uploaded.blob,
            alt: `Maurice the Beaver, strip ${strip.number}. A comic strip.`,
          },
        ],
      },
    },
  }),
});

console.log(`Posted strip #${strip.number}`);
