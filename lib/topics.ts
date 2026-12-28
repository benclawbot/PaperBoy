export function normalizeTopic(input:unknown){
 if(typeof input!=='string'||/[\u0000-\u001f\u007f]/.test(input))throw new Error('Enter a topic name, up to 40 characters.');
 const name=input.normalize('NFC').trim().replace(/\s+/g,' ');
 if(!name||Array.from(name).length>40)throw new Error('Enter a topic name, up to 40 characters.');
 return {name,key:name.toLocaleLowerCase('en')};
}
