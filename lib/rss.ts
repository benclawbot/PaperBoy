import { XMLParser, XMLValidator } from 'fast-xml-parser';
import type { Article, Feed, Topic } from './news-types';
const parser=new XMLParser({ignoreAttributes:false,attributeNamePrefix:'@_',parseTagValue:false,trimValues:true,processEntities:true});
const list=(v:any):any[]=>v==null?[]:Array.isArray(v)?v:[v];
const value=(v:any):string=>typeof v==='string'?v:typeof v==='number'?String(v):v&&typeof v==='object'?value(v['#text']):'';
export function plain(v:any,limit=3000):string {
 return value(v).replace(/<script\b[^>]*>[\s\S]*?<\/script>/gi,'').replace(/<style\b[^>]*>[\s\S]*?<\/style>/gi,'').replace(/<[^>]+>/g,' ').replace(/&(?:amp|lt|gt|quot|apos|nbsp|#39|#x27);/gi,m=>({'&amp;':'&','&lt;':'<','&gt;':'>','&quot;':'"','&apos;':"'",'&nbsp;':' ','&#39;':"'",'&#x27;':"'"}[m.toLowerCase()]??m)).replace(/&#(\d+);/g,(_,n)=>{const x=Number(n);return x>0&&x<0x110000?String.fromCodePoint(x):''}).replace(/\s+/g,' ').trim().slice(0,limit);
}
export function publicUrl(input:string):URL {
 let url:URL;try{url=new URL(input)}catch{throw new Error('Enter a complete HTTPS feed or website URL.')}
 const host=url.hostname.toLowerCase();
 if(url.protocol!=='https:'||url.username||url.password||url.port&&url.port!=='443'||!host.includes('.')||!/[a-z]/i.test(host)||!/^([a-z0-9-]+\.)+[a-z0-9-]+$/.test(host)||/(^|\.)(localhost|local|internal|test|invalid|onion|lan)$/.test(host)||host==='metadata.google.internal')throw new Error('Use a public HTTPS website or RSS feed.');
 url.hash='';return url;
}
export function canonical(input:string):string {const u=publicUrl(input);for(const key of Array.from(u.searchParams.keys()))if(/^utm_|^(fbclid|gclid|mc_cid|mc_eid)$/i.test(key))u.searchParams.delete(key);u.pathname=u.pathname.replace(/\/$/,'')||'/';return u.href}
function safeLink(input:string,base:string):string|null {try{const u=new URL(input,base);if(!input.trim())return null;return canonical(u.href)}catch{return null}}
export function inferTopic(text:string,fallback:Topic):Topic {if(fallback!=='Tech')return fallback;if(/\b(artificial intelligence|openai|anthropic|chatgpt|claude|llm|gpt[- ]?\d|machine learning|generative ai|AI)\b/i.test(text))return 'AI';return fallback}
export function tokens(text:string):string[]{const ignored=new Set(['about','after','again','against','their','there','these','those','which','where','while','would','could','should','first','latest','other','using','being','because','through','from','with','this','that','have','more','than','into','will','your','what','says','also','just','when','over','most','make','some']);return Array.from(new Set((text.toLowerCase().match(/[a-z][a-z0-9-]{3,25}/g)??[]).filter(t=>!ignored.has(t)))).slice(0,24)}
export function parseFeed(xml:string,feed:Pick<Feed,'url'|'name'|'category'|'kind'>):{name:string;articles:Article[]} {
 if(/<!DOCTYPE|<!ENTITY/i.test(xml)||XMLValidator.validate(xml)!==true)throw new Error('This address did not return a valid RSS or Atom feed.');
 const doc=parser.parse(xml);const channel=doc.rss?.channel??doc.feed??doc['rdf:RDF'];if(!channel)throw new Error('No RSS or Atom feed was found at this address.');
 const name=plain(channel.title,120)||feed.name;const items=list(channel.item??channel.entry??doc['rdf:RDF']?.item);
 const articles:Article[]=[];
 for(const item of items){
  const title=plain(item.title,350);const html=value(item['content:encoded'])||value(item.content)||value(item.description)||value(item.summary);
  const links=list(item.link);const rawLink=links.map(l=>typeof l==='string'?l:l?.['@_rel']==='alternate'||!l?.['@_rel']?l?.['@_href']:'').find(Boolean)||value(item.guid);
  const url=safeLink(rawLink||'',feed.url);if(!title||!url)continue;
  const cats=list(item.category).map(c=>plain(c?.['@_term']??c)).join(' ');
  if(/\b(sponsored|partner content|advertorial|press release)\b/i.test(cats)||/\b(coupon codes?|promo codes?)\b/i.test(title))continue;
  const media=[...list(item['media:content']),...list(item['media:thumbnail']),...list(item['media:group']?.['media:content']),...list(item.enclosure)];
  let rawImage=media.find(m=>m?.['@_url']&&(!m['@_type']||String(m['@_type']).startsWith('image/')))?.['@_url']??null;
  if(!rawImage){const match=html.match(/<img\b[^>]*\bsrc\s*=\s*["']([^"']+)["']/i);rawImage=match?.[1]??null}
  const image=rawImage?safeLink(String(rawImage).replace(/&amp;/g,'&'),url):null;
  const dateRaw=value(item.pubDate??item.published??item.updated??item['dc:date']);const timestamp=Date.parse(dateRaw);const date=Number.isFinite(timestamp)&&timestamp<=Date.now()+3600000?timestamp:null;
  const excerpt=plain(html,3000);const category=inferTopic(title+' '+cats,feed.category);
  articles.push({url,title,excerpt,image,date,source:feed.name||name,feedUrl:feed.url,category,tags:tokens(title+' '+cats+' '+excerpt.slice(0,350)),author:plain(item['dc:creator']??item.author?.name??item.author,150),kind:feed.kind});
 }
 articles.sort((a,b)=>(b.date??0)-(a.date??0));return {name,articles:articles.slice(0,45)};
}
async function boundedText(response:Response):Promise<string>{const reader=response.body?.getReader();if(!reader)throw new Error('The feed returned an empty response.');let size=0;const parts:Uint8Array[]=[];while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>2000000){await reader.cancel();throw new Error('This feed exceeds the 2 MB size limit.')}parts.push(value)}const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}return new TextDecoder().decode(bytes)}
export async function requestText(input:string,signal?:AbortSignal):Promise<{text:string;url:string}> {let url=publicUrl(input);const deadline=signal?AbortSignal.any([signal,AbortSignal.timeout(10000)]):AbortSignal.timeout(10000);for(let attempt=0;attempt<4;attempt++){const response=await fetch(url.href,{cache:'no-store',redirect:'manual',headers:{'Cache-Control':'no-cache','User-Agent':'PaperBoy/1.0 (personal RSS reader)','Accept':'application/rss+xml,application/atom+xml,application/xml,application/json,text/xml,text/html;q=0.8'},signal:deadline});if(response.status>=300&&response.status<400){const target=response.headers.get('location');await response.body?.cancel();if(!target)throw new Error('The source returned an invalid redirect.');url=publicUrl(new URL(target,url).href);continue}if(!response.ok){await response.body?.cancel();throw new Error(`The publisher returned HTTP ${response.status}.`)}return {text:await boundedText(response),url:url.href}}throw new Error('The source redirected too many times.')}
export async function fetchFeed(feed:Pick<Feed,'url'|'name'|'category'|'kind'>,discover=false,signal?:AbortSignal):Promise<{name:string;articles:Article[];url:string}> {const response=await requestText(feed.url,signal);try{return {...parseFeed(response.text,feed),url:feed.url}}catch(error){if(!discover||!/<html\b/i.test(response.text))throw error;const links=response.text.match(/<link\b[^>]*>/gi)??[];for(const tag of links){if(!/application\/(rss|atom)\+xml/i.test(tag))continue;const href=tag.match(/\bhref\s*=\s*["']([^"']+)["']/i)?.[1];if(!href)continue;const url=publicUrl(new URL(href.replace(/&amp;/g,'&'),response.url).href).href;const result=await requestText(url,signal);return {...parseFeed(result.text,{...feed,url}),url}}throw new Error('No RSS link was found on this website. Try its direct feed URL.')}
}
