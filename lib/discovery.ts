import { canonical, plain, publicUrl, requestText } from './rss';
import { SOURCES } from './sources';
import type { SuggestedSource } from './news-types';

const normalized=(text:string)=>text.normalize('NFKD').replace(/\p{M}/gu,'').toLowerCase().replace(/[^\p{L}\p{N}]+/gu,' ').trim();
const aliases:Record<string,string>={ai:'artificial intelligence',tech:'technology',crypto:'cryptocurrency'};
export function sourceMatch(topic:string,source:Pick<SuggestedSource,'name'|'description'>){
 const name=new Set(normalized(source.name).split(' ')),description=new Set(normalized(source.description).split(' '));
 // ponytail: keyword coverage, not semantic confidence; add semantic ranking only when ambiguous matches remain a problem.
 return Math.max(...[topic,aliases[topic.toLowerCase()]].filter(Boolean).map(query=>{
  const words=[...new Set(normalized(query).split(' ').filter(word=>word&&!['and','or','the','of','for','in'].includes(word)))];
  return words.length?Math.round(100*words.reduce((sum,word)=>sum+(name.has(word)?2:0)+(description.has(word)?1:0),0)/(3*words.length)):0;
 }));
}
export async function discoverSources(topic:string){
 const candidates:SuggestedSource[]=SOURCES.filter(s=>s.category.toLowerCase()===topic.toLowerCase()).map(s=>({...s,match:sourceMatch(topic,s)}));
 let warning='';
 try{
  const query=aliases[topic.toLowerCase()]??topic;
  const endpoint=new URL('https://cloud.feedly.com/v3/search/feeds');endpoint.searchParams.set('query',query);endpoint.searchParams.set('count','1000');
  const data=JSON.parse((await requestText(endpoint.href)).text);
  if(!Array.isArray(data.results))throw new Error('The source directory returned no results list.');
  for(const entry of Array.isArray(data.results)?data.results:[]){
   if(!entry||typeof entry.feedId!=='string'||!entry.feedId.startsWith('feed/'))continue;
   try{const url=new URL(entry.feedId.slice(5));if(url.protocol==='http:')url.protocol='https:';const safe=publicUrl(url.href).href;
    let homepage=new URL(safe).origin;try{const website=new URL(entry.website);if(website.protocol==='http:')website.protocol='https:';homepage=publicUrl(website.href).href}catch{}
    const source={name:plain(entry.title,120)||new URL(safe).hostname,url:safe,category:topic,kind:'RSS source',description:plain(entry.description,240),homepage};
    candidates.push({...source,match:sourceMatch(topic,source),available:typeof entry.valid==='boolean'?entry.valid:undefined,lastUpdated:typeof entry.lastUpdated==='number'&&Number.isFinite(entry.lastUpdated)&&entry.lastUpdated>0&&entry.lastUpdated<=Date.now()+86400000?entry.lastUpdated:undefined});
   }catch{}
  }
 }catch{warning='The source directory is temporarily unavailable. You can retry or add a feed URL.'}
 const unique=new Map<string,SuggestedSource>();for(const source of candidates){const key=canonical(source.url);if(!unique.has(key))unique.set(key,source)}
 return {sources:[...unique.values()].sort((a,b)=>b.match-a.match),warning};
}
