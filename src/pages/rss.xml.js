import { XMLParser } from 'fast-xml-parser';

const SITE = 'https://gracelandwest.com';
const SOURCE = 'https://buttondown.com/gracelandwest/rss';

function esc(s) {
  return String(s ?? '')
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;');
}

export async function GET() {
  let items = [];

  try {
    const res = await fetch(SOURCE);
    const xml = await res.text();
    const feed = new XMLParser({ ignoreAttributes: false }).parse(xml);
    const raw = feed?.rss?.channel?.item;
    items = Array.isArray(raw) ? raw : raw ? [raw] : [];
  } catch (err) {
    items = [];
  }

  const entries = items
    .map((item) => {
      const title = esc(item.title);
      const link = esc(item.link);
      const date = item.pubDate ? `<pubDate>${esc(item.pubDate)}</pubDate>` : '';
      const body = String(item.description ?? '');

      return `    <item>
      <title>${title}</title>
      <link>${link}</link>
      <guid isPermaLink="true">${link}</guid>
      ${date}
      <description><![CDATA[${body}]]></description>
    </item>`;
    })
    .join('\n');

  const xml = `<?xml version="1.0" encoding="UTF-8"?>
<rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
  <channel>
    <title>Ridiculous Opinions</title>
    <link>${SITE}</link>
    <description>Stupid takes, annoying thoughts, and a whole lot of nonsense, from Randall P. Girdner.</description>
    <language>en-us</language>
    <atom:link href="${SITE}/rss.xml" rel="self" type="application/rss+xml"/>
${entries}
  </channel>
</rss>
`;

  return new Response(xml, {
    headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' },
  });
}
