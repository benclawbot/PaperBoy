import { plain, publicUrl, requestText } from './rss';

export function articleImage(html:string,base:string):string|null{
 const metadata=new Map<string,string>();
 for(const tag of html.match(/<meta\b[^>]*>/gi)??[]){
  const attrs=new Map<string,string>();
  for(const match of tag.matchAll(/([\w:-]+)\s*=\s*(?:"([^"]*)"|'([^']*)'|([^\s>]+))/g))attrs.set(match[1].toLowerCase(),match[2]??match[3]??match[4]);
  const key=attrs.get('property')??attrs.get('name');if(key&&attrs.get('content'))metadata.set(key.toLowerCase(),attrs.get('content')!);
 }
 for(const key of ['og:image:secure_url','og:image','twitter:image','twitter:image:src']){
  const value=metadata.get(key);if(!value)continue;
  try{return publicUrl(new URL(plain(value,2048),base).href).href}catch{}
 }
 return null;
}
export async function findArticleImage(url:string){const page=await requestText(url);return articleImage(page.text,page.url)}

export async function downloadImage(input:string):Promise<Response>{
 const original=publicUrl(input);const cache=(globalThis.caches as CacheStorage&{default?:Cache})?.default;
 const key=new Request('https://paperboy-image-cache.invalid/?url='+encodeURIComponent(original.href));
 const hit=await cache?.match(key);if(hit)return hit;
 let url=original;const signal=AbortSignal.timeout(10000);
 for(let attempt=0;attempt<4;attempt++){
  const response=await fetch(url.href,{redirect:'manual',signal,headers:{Accept:'image/avif,image/webp,image/*','User-Agent':'PaperBoy/1.0 (personal RSS reader)'}});
  if(response.status>=300&&response.status<400){const location=response.headers.get('location');await response.body?.cancel();if(!location)throw new Error('Invalid image redirect.');url=publicUrl(new URL(location,url).href);continue}
  const type=response.headers.get('content-type')?.split(';')[0].trim().toLowerCase();
  if(!response.ok||!type||!/^image\/(jpeg|png|webp|gif|avif)$/.test(type)){await response.body?.cancel();throw new Error('The publisher did not supply a readable image.')}
  const reader=response.body?.getReader();if(!reader)throw new Error('The publisher returned an empty image.');
  const parts:Uint8Array[]=[];let size=0;
  while(true){const {done,value}=await reader.read();if(done)break;size+=value.byteLength;if(size>5000000){await reader.cancel();throw new Error('The image exceeds the 5 MB size limit.')}parts.push(value)}
  if(!size)throw new Error('The publisher returned an empty image.');
  const bytes=new Uint8Array(size);let offset=0;for(const part of parts){bytes.set(part,offset);offset+=part.byteLength}
  const image=new Response(bytes,{headers:{'Content-Type':type,'Cache-Control':'public, max-age=86400','X-Content-Type-Options':'nosniff'}});
  await cache?.put(key,image.clone());return image;
 }
 throw new Error('The image redirected too many times.');
}
