export type Topic = string;
export type Feed = {id:string;url:string;name:string;category:Topic;kind:string;enabled:boolean;status?:string;checkedAt?:number;articleCount?:number};
export type Article = {url:string;title:string;excerpt:string;image:string|null;imageCheckedAt?:number;date:number|null;source:string;feedUrl:string;category:Topic;tags:string[];author:string;kind:string;opened?:boolean;liked?:boolean;saved?:boolean;score?:number;reason?:string};
export type Edition = {topics:Topic[];feeds:Feed[];articles:Article[];saved:Article[];learning:boolean;readCount:number;likeCount:number;updatedAt:number};
export type Source = {key:string;name:string;url:string;category:Topic;kind:string;description:string;default:boolean;homepage:string};
export type SuggestedSource = Omit<Source,'key'|'default'> & {match:number;lastUpdated?:number;available?:boolean};
