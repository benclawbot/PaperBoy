import { env } from 'cloudflare:workers';
import type { Article } from './news-types';
import { inferTopic } from './rss';
export function database(){if(!env.DB)throw new Error('Your reading library is temporarily unavailable. Please try again.');return env.DB}
export async function libraryArticle(userId:string,url:string,feedUrl?:string):Promise<Article|null>{
 const db=database();const saved=await db.prepare('SELECT article FROM interactions WHERE user_id = ? AND url = ?').bind(userId,url).first<{article:string}>();
 if(saved)return JSON.parse(saved.article);
 const rows=await db.prepare("SELECT feed_cache.articles, feeds.category, feeds.name, feeds.kind, EXISTS (SELECT 1 FROM topics WHERE user_id = feeds.user_id AND name = 'AI') AS has_ai FROM feeds JOIN feed_cache ON feeds.url = feed_cache.url WHERE feeds.user_id = ? AND (? IS NULL OR feeds.url = ?)").bind(userId,feedUrl??null,feedUrl??null).all<{articles:string;category:string;name:string;kind:string;has_ai:number}>();
 for(const row of rows.results){const article=(JSON.parse(row.articles) as Article[]).find(a=>a.url===url);if(article)return {...article,source:row.name,kind:row.kind,category:row.category==='Tech'&&row.has_ai?inferTopic(article.title+' '+article.tags.join(' '),row.category):row.category}}
 return null;
}
