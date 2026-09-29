import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import ts from 'typescript';

// Exercise the real parser and ranking modules with small, original fixtures.
const scratch = path.resolve('.sites-runtime/news-checks');
await mkdir(scratch, { recursive: true });
try {
  for (const name of ['rss', 'ranking']) {
    const source = await readFile(`lib/${name}.ts`, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    });
    await writeFile(path.join(scratch, `${name}.mjs`), outputText);
  }
  const { parseFeed, publicUrl, canonical, fetchFeed } = await import(pathToFileURL(path.join(scratch, 'rss.mjs')).href);
  const { rankArticles } = await import(pathToFileURL(path.join(scratch, 'ranking.mjs')).href);
  const feed = { url: 'https://news.example.com/rss.xml', name: 'Example', category: 'Tech', kind: 'Reporting' };
  const rss = `<?xml version="1.0"?><rss version="2.0"><channel><title>Example News</title><item><title>A useful research update</title><link>https://news.example.com/story?utm_source=rss</link><description><![CDATA[<p>Research, explained.</p><img src="/photo.jpg">]]></description><pubDate>${new Date().toUTCString()}</pubDate></item><item><title>An advert</title><link>https://news.example.com/advert</link><category>Sponsored</category></item></channel></rss>`;
  const parsed = parseFeed(rss, feed);
  assert.equal(parsed.articles.length, 1);
  assert.equal(parsed.articles[0].url, 'https://news.example.com/story');
  assert.equal(parsed.articles[0].image, 'https://news.example.com/photo.jpg');
  assert.equal(parsed.articles[0].excerpt, 'Research, explained.');
  const atom = `<feed xmlns="http://www.w3.org/2005/Atom"><title>Atom News</title><entry><title>OpenAI research</title><link rel="alternate" href="https://news.example.com/atom"/><content type="html">&lt;p&gt;A model update.&lt;/p&gt;&lt;img src=&quot;https://news.example.com/atom.jpg&quot;&gt;</content></entry></feed>`;
  const atomArticle = parseFeed(atom, feed).articles[0];
  assert.equal(atomArticle.category, 'AI');
  assert.equal(atomArticle.image, 'https://news.example.com/atom.jpg');
  assert.equal(atomArticle.date, null);
  for (const unsafe of ['http://example.com/rss', 'https://127.0.0.1/rss', 'https://[::1]/rss', 'https://localhost/rss', 'https://x.internal/rss', 'https://user:pass@example.com/rss', 'https://example.com:8080/rss']) assert.throws(() => publicUrl(unsafe));
  assert.throws(() => parseFeed('<!DOCTYPE rss [<!ENTITY x "bad">]><rss/>', feed));
  assert.equal(canonical('https://news.example.com/story/?utm_medium=rss&gclid=x'), 'https://news.example.com/story');

  const originalFetch = globalThis.fetch;
  const visited = [];
  globalThis.fetch = async (url) => {
    visited.push(String(url));
    return new Response(String(url).endsWith('/rss.xml') ? rss : '<html><head><link rel="alternate" type="application/rss+xml" href="/rss.xml"></head></html>');
  };
  try {
    const discovered = await fetchFeed({ ...feed, url: 'https://news.example.com/' }, true);
    assert.equal(discovered.url, feed.url);
    assert.equal(discovered.articles.length, 1);
    assert.equal(visited.length, 2);
    globalThis.fetch = async () => new Response(null, { status: 302, headers: { location: 'https://127.0.0.1/private' } });
    await assert.rejects(() => fetchFeed(feed), /public HTTPS/);
  } finally { globalThis.fetch = originalFetch; }

  const now = Date.now();
  const article = (n, source = n % 6) => ({ ...parsed.articles[0], title: `Original story ${n}`, url: `https://news.example.com/${n}`, feedUrl: `https://source${source}.example.com/rss`, date: now, tags: ['robotics'] });
  const pool = Array.from({ length: 30 }, (_, n) => article(n));
  const ranked = rankArticles([...pool, { ...pool[0] }], [], false);
  assert.equal(ranked.length, 30);
  const counts = new Map();
  for (const a of ranked.slice(0, 15)) counts.set(a.feedUrl, (counts.get(a.feedUrl) ?? 0) + 1);
  assert.ok([...counts.values()].every(n => n <= 3));
  const relevant = { ...article(100), tags: ['robotics', 'research', 'models', 'engineering'] };
  const unrelated = { ...article(101), tags: ['cooking', 'travel', 'music', 'sports'] };
  const signals = [{ article: JSON.stringify(relevant), opened_at: now, liked: 1, saved: 0, updated_at: now }];
  assert.equal(rankArticles([unrelated, relevant], signals, true)[0].url, relevant.url);
  const paused = rankArticles([unrelated, relevant], signals, false);
  assert.equal(paused[0].score, paused[1].score);
  console.log('Passed: RSS, Atom, images, HTML cleanup, discovery, unsafe URLs, redirects, deduplication, source variety and learning controls.');
} finally { await rm(scratch, { recursive: true, force: true }); }
