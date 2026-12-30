export const clean=v=>String(v??'').replace(/[\r\n\t]+/g,' ').trim();
// Returns the list of invalid field names
export function validate(d){
 const bad=[],need=(k,ok)=>{if(!ok(clean(d[k])))bad.push(k)},txt=v=>v.length>1&&v.length<=60&&/^[\x20-\x7E\u00A0-\u00FF’]+$/.test(v);
 const names=v=>txt(v)&&/^\p{L}[\p{L}'’.-]+( +\p{L}[\p{L}'’.-]*)+$/u.test(v);
 need('name',names);need('signature',v=>!v||names(v)&&v.toLowerCase().replace(/ +/g,' ')===clean(d.name).toLowerCase().replace(/ +/g,' '));
 ['idno','pobox','region'].forEach(k=>need(k,k==='pobox'?v=>!v||/^[\w\/ -]{1,12}$/.test(v):txt));
 need('phone',v=>{const n=v.replace(/[\s-]/g,'');return /^0\d{9}$/.test(n)||/^\+255\d{9}$/.test(n)||!n.startsWith('+255')&&/^\+[1-9]\d{7,14}$/.test(n)});
 need('email',v=>!v||v.length<80&&/^[a-z0-9](\.?[a-z0-9]){5,29}(\+[a-z0-9._-]+)?@gmail\.com$/i.test(v));
 need('date',v=>/^2027-\d\d-\d\d$/.test(v)&&!isNaN(Date.parse(v)));
 need('months',v=>['3','6','12'].includes(v));
 need('purpose',v=>['business','home'].includes(v));
 if(d.purpose==='business')need('business',txt);
 need('kinName',names);need('relation',txt);need('kinPhone',v=>{const n=v.replace(/[\s-]/g,'');return /^0\d{9}$/.test(n)||/^\+255\d{9}$/.test(n)||!n.startsWith('+255')&&/^\+[1-9]\d{7,14}$/.test(n)});
 if(d.sig&&!(d.sig.length<300000&&/^data:image\/png;base64,[A-Za-z0-9+\/=]+$/.test(d.sig)))bad.push('sig');
 if(d.agree!==true)bad.push('agree');
 return bad;
}
const MONTHS='Januari Februari Machi Aprili Mei Juni Julai Agosti Septemba Oktoba Novemba Desemba'.split(' ');
// Writes answers on top of the untouched master PDF
export async function fill({PDFDocument,StandardFonts,rgb},master,d){
 const doc=await PDFDocument.load(master),pages=doc.getPages();
 const font=await doc.embedFont(StandardFonts.HelveticaBold),italic=await doc.embedFont(StandardFonts.TimesRomanItalic);
 const ink=rgb(.03,.16,.55);
 const put=(p,value,x,bottom,w,f=font)=>{const v=clean(value);if(!v)return;let s=11;while(f.widthOfTextAtSize(v,s)>w&&s>5)s-=.25;pages[p].drawText(v,{x:x+2,y:792-bottom+3.5,size:s,font:f,color:ink})};
 const [,m,day]=d.date.split('-').map(Number);
 put(0,String(day),329,117,44);put(0,MONTHS[m-1],420,117,44);
 put(0,'Bahati Singa',72,174,256);
 put(0,d.name,72,259,280);put(0,d.pobox||'-',405,259,122);put(0,d.region,72,288,108);
 const use=d.purpose==='business'?d.business:'Makazi';
 put(1,use,283,143,250);
 const owner=['Bahati Singa','S.L.P. 14611 Arusha','0715500848','bhtsinga@gmail.com'];
 [490,519,547,576].forEach((y,i)=>put(2,owner[i],132,y,190));
 put(2,d.name,104,690,230);put(2,d.idno,264,718,200);
 put(3,`S.L.P. ${clean(d.pobox)||'-'}, ${clean(d.region)}`,133,100,200);
 put(3,d.phone,108,129,230);put(3,d.email||'-',113,157,224);
 put(3,d.kinName,164,186,170);put(3,d.relation,136,214,200);put(3,d.kinPhone,170,243,160);
 if(d.sig){const img=await doc.embedPng(d.sig),k=Math.min(195/img.width,38/img.height);pages[3].drawImage(img,{blendMode:'Multiply',x:122+(210-img.width*k)/2,y:792-271-8,width:img.width*k,height:img.height*k})}
 else put(3,d.signature,118,271,218,italic);
 return doc;
}
// Underlines the chosen advance period in clause 3 (boxes come from marks.json)
export function mark(doc,{rgb},boxes){for(const b of boxes)doc.getPages()[b.page].drawLine({start:{x:b.x0,y:792-b.bottom-1},end:{x:b.x1,y:792-b.bottom-1},thickness:2,color:rgb(.03,.16,.55)})}
export async function build(lib,master,d,marks){const doc=await fill(lib,master,d);mark(doc,lib,marks[d.months]);return doc.save()}
