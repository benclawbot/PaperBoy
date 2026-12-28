import { getChatGPTUser } from '@/app/chatgpt-auth';
import { libraryArticle } from '@/lib/news-store';
import { canonical } from '@/lib/rss';
import { downloadImage } from '@/lib/article-images';
export const dynamic='force-dynamic';
export async function GET(request:Request){
 const user=await getChatGPTUser();if(!user)return new Response('Sign in to view this image.',{status:401});
 try{const url=canonical(new URL(request.url).searchParams.get('url')??'');const article=await libraryArticle(user.userId,url);
  if(!article?.image)return new Response('Image not found.',{status:404});
  const image=await downloadImage(article.image);return new Response(image.body,{headers:{'Content-Type':image.headers.get('content-type')!,'Cache-Control':'private, max-age=86400','X-Content-Type-Options':'nosniff','Vary':'Cookie'}});
 }catch{return new Response('Publisher image unavailable.',{status:502,headers:{'Cache-Control':'no-store'}})}
}
