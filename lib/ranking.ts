import type { Article } from './news-types';
export type Signal={article:string;opened_at:number;liked:number;saved:number;updated_at:number};
export function rankArticles(articles:Article[],signals:Signal[],learning:boolean):Article[]{
 const weights=new Map<string,number>();const sources=new Map<string,number>();let reads=0;
 if(learning)for(const row of signals){if(!row.opened_at&&!row.liked)continue;let article:Article;try{article=JSON.parse(row.article)}catch{continue}const age=Math.max(0,(Date.now()-row.updated_at)/86400000);const weight=(row.liked?3:0)+(row.opened_at?1:0);const decayed=weight*Math.exp(-age/30);reads++;for(const tag of article.tags)weights.set(tag,(weights.get(tag)??0)+decayed);sources.set(article.feedUrl,(sources.get(article.feedUrl)??0)+decayed)}
 const seenUrls=new Set<string>();const seenTitles=new Set<string>();const unique:Article[]=[];
 for(const a of articles){const title=a.title.toLowerCase().replace(/[^\p{L}\p{N}]/gu,'');if(seenUrls.has(a.url)||seenTitles.has(title))continue;seenUrls.add(a.url);seenTitles.add(title);const hours=a.date?Math.max(0,(Date.now()-a.date)/3600000):168;const relevance=Math.min(3,a.tags.reduce((sum,t)=>sum+(weights.get(t)??0),0)/Math.max(4,a.tags.length));const sourceAffinity=Math.min(1,(sources.get(a.feedUrl)??0)/8);const score=4*Math.exp(-hours/72)+(learning?relevance+sourceAffinity:0)+(a.image?.15:0)-(a.opened?.8:0);unique.push({...a,score,reason:learning&&reads&&relevance>.35?'Similar to stories you opened or liked':'From a feed you follow'})}
 unique.sort((a,b)=>(b.score??0)-(a.score??0));
 const counts=new Map<string,number>();const first:Article[]=[];const rest:Article[]=[];for(const a of unique){const n=counts.get(a.feedUrl)??0;if(first.length<15&&n<3){first.push(a);counts.set(a.feedUrl,n+1)}else rest.push(a)}return [...first,...rest].slice(0,240);
}
