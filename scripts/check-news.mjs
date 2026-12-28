import assert from 'node:assert/strict';
import { readFile, writeFile, mkdir, rm } from 'node:fs/promises';
import { pathToFileURL } from 'node:url';
import path from 'node:path';
import ts from 'typescript';
import { DatabaseSync } from 'node:sqlite';

// Exercise the real parser and ranking modules with small, original fixtures.
const scratch = path.resolve('.sites-runtime/news-checks');
await mkdir(scratch, { recursive: true });
try {
  for (const name of ['rss', 'ranking', 'topics', 'sources', 'discovery', 'article-images']) {
    const source = await readFile(`lib/${name}.ts`, 'utf8');
    const { outputText } = ts.transpileModule(source, {
      compilerOptions: { target: ts.ScriptTarget.ES2022, module: ts.ModuleKind.ES2022 },
    });
    await writeFile(path.join(scratch, `${name}.mjs`), outputText.replace(/from '(\.\/[^']+)'/g,"from '$1.mjs'"));
  }
  const { parseFeed, publicUrl, canonical, fetchFeed } = await import(pathToFileURL(path.join(scratch, 'rss.mjs')).href);
  const { rankArticles } = await import(pathToFileURL(path.join(scratch, 'ranking.mjs')).href);
  const { normalizeTopic } = await import(pathToFileURL(path.join(scratch, 'topics.mjs')).href);
  const { discoverSources, sourceMatch } = await import(pathToFileURL(path.join(scratch, 'discovery.mjs')).href);
  const { articleImage, downloadImage } = await import(pathToFileURL(path.join(scratch, 'article-images.mjs')).href);
  assert.deepEqual(normalizeTopic('  Space   science  '),{name:'Space science',key:'space science'});
  assert.equal(normalizeTopic('CAFE\u0301').key,normalizeTopic('Caf\u00e9').key);
  assert.throws(()=>normalizeTopic('bad\nname'));
  assert.throws(()=>normalizeTopic('x'.repeat(41)));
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
  assert.equal(parseFeed(atom,{...feed,category:'Astronomy'}).articles[0].category,'Astronomy');
  assert.equal(articleImage('<meta content="/photo.jpg?a=1&amp;b=2" property="og:image"><meta name="twitter:image" content="/other.jpg">','https://news.example.com/story'),'https://news.example.com/photo.jpg?a=1&b=2');
  assert.equal(articleImage('<meta property="og:image" content="https://127.0.0.1/private"><meta name="twitter:image" content="/safe.jpg">',feed.url),'https://news.example.com/safe.jpg');
  assert.equal(articleImage('<html>No image metadata</html>',feed.url),null);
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
    globalThis.fetch=async url=>new Response(String(url).includes('search/feeds')?JSON.stringify({results:[{feedId:'feed/http://news.example.com/rss.xml',title:'Sky',valid:true},{feedId:'feed/https://news.example.com/rss.xml',title:'Duplicate'},{feedId:'feed/https://127.0.0.1/private',title:'Unsafe'},{feedId:'feed/https://stale.example.com/rss',lastUpdated:1},{feedId:'feed/https://bad.example.com/rss'}]}):String(url).includes('bad.example.com')?'<html>Not RSS</html>':rss);
    const suggestions=await discoverSources('Astronomy');
    assert.equal(suggestions.sources.length,3);
    assert.equal(suggestions.sources[0].category,'Astronomy');
    assert.equal(suggestions.sources[0].url,feed.url);
    const many=Array.from({length:60},(_,i)=>({feedId:`feed/https://shared.example.com/feed-${i}`,title:i===59?'Nuclear fusion':'Fusion software',description:i===59?'Nuclear fusion research':'Software updates',valid:i!==0,lastUpdated:i===0?1:Date.now()}));
    let directoryCalls=0;
    globalThis.fetch=async url=>{directoryCalls++;assert.equal(new URL(url).searchParams.get('count'),'1000');return new Response(JSON.stringify({results:[...many,many[0],{feedId:'feed/https://127.0.0.1/private',title:'Unsafe'}]}))};
    const all=await discoverSources('Nuclear fusion');
    assert.equal(directoryCalls,1);assert.equal(all.sources.length,60);assert.equal(all.sources[0].url,'https://shared.example.com/feed-59');
    assert.ok(all.sources.every((source,i)=>!i||all.sources[i-1].match>=source.match));
    assert.ok(all.sources.some(source=>source.url==='https://shared.example.com/feed-0'&&source.available===false&&source.lastUpdated===1));
    assert.equal(sourceMatch('Énergie solaire',{name:'Energie solaire',description:'Énergie solaire'}),100);
    assert.equal(sourceMatch('日本',{name:'日本',description:'日本'}),100);
    assert.equal(sourceMatch('solid-state batteries',{name:'Solid state batteries',description:'solid-state batteries'}),100);
    assert.equal(sourceMatch('fusion',{name:'confusion',description:'refusion'}),0);
    globalThis.fetch=async()=>new Response(new Uint8Array([137,80,78,71]),{headers:{'Content-Type':'image/png'}});
    assert.equal((await downloadImage('https://news.example.com/photo.png')).headers.get('content-type'),'image/png');
    globalThis.fetch=async()=>new Response('<html>blocked</html>',{headers:{'Content-Type':'text/html'}});
    await assert.rejects(()=>downloadImage('https://news.example.com/blocked.png'),/readable image/);
    globalThis.fetch=async()=>new Response(null,{status:302,headers:{location:'https://127.0.0.1/private'}});
    await assert.rejects(()=>downloadImage('https://news.example.com/redirect.png'),/public HTTPS/);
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
  // Run the real API and SQL against SQLite, with only identity and network replaced.
  const sqlite=new DatabaseSync(':memory:');
  for(const name of ['0000_past_killer_shrike.sql','0001_ordinary_nomad.sql'])sqlite.exec(await readFile('drizzle/'+name,'utf8'));
  const db={prepare(sql){return {bind(...args){const statement=sqlite.prepare(sql);return {
    async first(){return statement.get(...args)??null},async all(){return {results:statement.all(...args)}},
    async run(){return {meta:{changes:Number(statement.run(...args).changes)}}},
  }}}},async batch(statements){sqlite.exec('BEGIN');try{const results=[];for(const statement of statements)results.push(await statement.run());sqlite.exec('COMMIT');return results}catch(error){sqlite.exec('ROLLBACK');throw error}}};
  globalThis.__paperboyCheck={db,user:{userId:'check-one'}};
  await writeFile(path.join(scratch,'auth.mjs'),'export async function getChatGPTUser(){return globalThis.__paperboyCheck.user}');
  for(const [name,file] of [['news-store','lib/news-store.ts'],['route','app/api/news/route.ts'],['image-route','app/api/news/image/route.ts']]){
    let source=await readFile(file,'utf8');
    source=source.replace("import { env } from 'cloudflare:workers';","const env={DB:globalThis.__paperboyCheck.db};")
      .replaceAll("'@/app/chatgpt-auth'","'./auth.mjs'").replace(/'@\/lib\/([^']+)'/g,"'./$1.mjs'").replace(/from '(\.\/[^']+)(?<!\.mjs)'/g,"from '$1.mjs'");
    await writeFile(path.join(scratch,name+'.mjs'),ts.transpileModule(source,{compilerOptions:{target:ts.ScriptTarget.ES2022,module:ts.ModuleKind.ES2022}}).outputText);
  }
  const api=await import(pathToFileURL(path.join(scratch,'route.mjs')).href);
  const imageApi=await import(pathToFileURL(path.join(scratch,'image-route.mjs')).href);
  const get=(refresh=false)=>api.GET(new Request('https://paperboy.example.com/api/news'+(refresh?'?refresh=1':'')));
  const post=body=>api.POST(new Request('https://paperboy.example.com/api/news',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(body)}));
  try{
    globalThis.fetch=async()=>new Response(rss);
    let edition=await (await get()).json();assert.equal(edition.feeds.length,7);assert.deepEqual(edition.topics,['AI','Tech','Crypto']);
    // A warm edition must still contact publishers on first load/manual refresh.
    let requests=0;const newerRss=rss.replace('A useful research update','Latest publisher story').replace('/story?utm_source=rss','/latest?utm_source=rss');
    globalThis.fetch=async(url,options)=>{requests++;assert.equal(options.cache,'no-store');assert.equal(options.headers['Cache-Control'],'no-cache');return new Response(newerRss)};
    edition=await (await get()).json();assert.equal(requests,0);assert.ok(edition.articles.some(a=>a.title==='A useful research update'));
    edition=await (await get(true)).json();assert.equal(requests,7);assert.ok(edition.articles.some(a=>a.title==='Latest publisher story'));assert.ok(!edition.articles.some(a=>a.title==='A useful research update'));
    globalThis.fetch=async()=>{throw new Error('Publisher temporarily offline')};
    edition=await (await get(true)).json();assert.ok(edition.articles.some(a=>a.title==='Latest publisher story'));assert.ok(edition.feeds.every(f=>f.status==='Using last successful update'));
    globalThis.fetch=async()=>new Response(rss);
    assert.equal((await post({action:'topic_add',name:'Astronomy'})).status,200);
    assert.equal((await post({action:'topic_add',name:' astronomy '})).status,409);
    assert.equal((await post({action:'topic_add',name:''})).status,400);
    assert.equal((await post(null)).status,400);
    assert.equal((await post({action:'add',url:feed.url,category:'Unknown'})).status,400);
    const skyRss=rss.replaceAll('news.example.com','sky.example.com').replace('<img src="/photo.jpg">','');
    globalThis.fetch=async()=>new Response(skyRss);
    const insertFeed=sqlite.prepare('INSERT INTO feeds (id,user_id,url,name,category,kind,enabled) VALUES (?,?,?,?,?,?,1)');
    for(let i=0;i<28;i++)insertFeed.run('extra-'+i,'check-one',`https://extra${i}.example.com/rss`,'Extra '+i,'Tech','Custom source');
    const followed=await (await post({action:'add',url:'https://sky.example.com/rss',category:'Astronomy'})).json();assert.ok(followed.id);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM feeds WHERE user_id = ?').get('check-one').n,36);
    sqlite.prepare("UPDATE feed_cache SET articles = json_set(articles, '$[0].category', 'Other account topic') WHERE url = ?").run('https://sky.example.com/rss');
    const story='https://sky.example.com/story';
    assert.equal((await post({action:'article',event:'save',value:true,url:story,feedUrl:'https://sky.example.com/rss'})).status,200);
    assert.equal(JSON.parse(sqlite.prepare('SELECT article FROM interactions WHERE user_id = ? AND url = ?').get('check-one',story).article).category,'Astronomy');
    globalThis.fetch=async url=>String(url).endsWith('.png')?new Response(new Uint8Array([137,80,78,71]),{headers:{'Content-Type':'image/png'}}):new Response('<meta property="og:image" content="https://sky.example.com/found.png">');
    assert.equal((await (await post({action:'image',url:story})).json()).image,'https://sky.example.com/found.png');
    const cache=JSON.parse(sqlite.prepare('SELECT articles FROM feed_cache WHERE url = ?').get('https://sky.example.com/rss').articles);assert.equal(cache[0].image,'https://sky.example.com/found.png');
    assert.equal((await imageApi.GET(new Request('https://paperboy.example.com/api/news/image?url='+encodeURIComponent(story)))).status,200);
    assert.equal((await post({action:'topic_remove',name:'Astronomy'})).status,200);
    assert.equal(sqlite.prepare('SELECT COUNT(*) AS n FROM feeds WHERE id = ?').get(followed.id).n,0);
    assert.equal(JSON.parse(sqlite.prepare('SELECT article FROM interactions WHERE user_id = ? AND url = ?').get('check-one',story).article).image,'https://sky.example.com/found.png');
    assert.equal((await post({action:'topic_remove',name:'Crypto'})).status,200);
    globalThis.fetch=async()=>new Response(rss);
    edition=await (await get()).json();assert.ok(!edition.topics.includes('Crypto'));assert.ok(!edition.feeds.some(f=>f.category==='Crypto'));assert.equal(edition.saved.length,1);
    globalThis.__paperboyCheck.user={userId:'check-two'};
    assert.equal((await post({action:'image',url:story})).status,404);
    assert.equal((await imageApi.GET(new Request('https://paperboy.example.com/api/news/image?url='+encodeURIComponent(story)))).status,404);
    globalThis.__paperboyCheck.user={userId:'legacy'};sqlite.prepare('INSERT INTO preferences(user_id,initialized) VALUES (?,1)').run('legacy');
    edition=await (await get()).json();assert.equal(edition.feeds.length,0);assert.equal(edition.topics.length,3);
    globalThis.__paperboyCheck.user=null;assert.equal((await get()).status,401);
  }finally{globalThis.fetch=originalFetch;delete globalThis.__paperboyCheck;sqlite.close()}
  console.log('Passed: forced refresh, cached reload, publisher failure fallback, RSS, custom topics, discovery, image downloads, persistence, topic removal, saved stories, legacy migration, account isolation, ranking and URL safety.');
} finally { await rm(scratch, { recursive: true, force: true }); }
