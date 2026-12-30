import {build,validate} from './fill.mjs';
import why from './explain.mjs';
import * as pdfjs from './pdf.min.mjs';
pdfjs.GlobalWorkerOptions.workerSrc='pdf.worker.min.mjs';
const $=s=>document.querySelector(s),L=(s,e)=>lang==='sw'?s:e;
const get=u=>fetch(u).then(r=>{if(!r.ok)throw Error(u);return r});
let home=true,months='3',lang='sw',step=0,d={},errors=[],read={},pdf,url,blob,mail='';
const [clauses,marks,master,masterHome]=await Promise.all([get('clauses.json').then(r=>r.json()),get('marks.json').then(r=>r.json()),get('master.pdf').then(r=>r.arrayBuffer()),get('master-home.pdf').then(r=>r.arrayBuffer())]);

const field=(k,label,attr='')=>`<label for="${k}">${label}</label><input id="${k}" name="${k}" ${attr} value="${esc(d[k])}" autocomplete="off">${err(k)}`;
const esc=v=>String(v??'').replace(/[&<>"]/g,c=>'&#'+c.charCodeAt(0)+';');
const err=k=>errors.includes(k)?`<div class="bad" id="e-${k}">${({kinName:L('Andika majina mawili au matatu ya ndugu.','Enter your relative’s two or three names.'),kinPhone:L('Tarakimu 10 ukianza na 0, au +255 kisha 9.','10 digits starting with 0, or +255 then 9.'),name:L('Andika majina mawili au matatu, mfano Asha Juma Ally.','Enter two or three names, for example Asha Juma Ally.'),signature:L('Sahihi iwe majina yako kamili kama ulivyoandika mwanzo.','The signature must match the full name you entered.'),phone:L('Ukianza na 0 andika tarakimu 10 (0712345678). Au +255 kisha tarakimu 9.','Starting with 0, use 10 digits (0712345678). Or +255 then 9 digits.'),email:L('Andika Gmail sahihi, mfano jina.lako@gmail.com.','Enter a valid Gmail address, like your.name@gmail.com.'),date:L('Chagua tarehe ya mwaka 2027 (mkataba umechapishwa 2027).','Choose a date in 2027 (the contract has 2027 printed on it).'),agree:L('Weka alama kuthibitisha.','Tick the box to confirm.')})[k]||L('Jaza sehemu hii kwa usahihi.','Complete this field correctly.')}</div>`:'';
const radios=(k,label,list)=>`<label>${label}</label><div class="opts">${list.map(([v,t])=>`<label><input type="radio" name="${k}" value="${v}" ${d[k]===v?'checked':''}> ${t}</label>`).join('')}</div>${err(k)}`;
const picker=(k,label,list)=>{const sel=d[k+'Sel']??'';return `<label for="${k}Sel">${label}</label><select id="${k}Sel" name="${k}Sel"><option value="">${L('Chagua','Choose')}</option>${list.map(([v,s,e])=>`<option value="${v}" ${sel===v?'selected':''}>${L(s,e)}</option>`).join('')}<option value="other" ${sel==='other'?'selected':''}>${L('Nyingine','Other')}</option></select>`+(sel==='other'?field(k,L('Andika hapa','Type it here')):err(k))};
const regions='Arusha,Dar es Salaam,Dodoma,Geita,Iringa,Kagera,Katavi,Kigoma,Kilimanjaro,Lindi,Manyara,Mara,Mbeya,Morogoro,Mtwara,Mwanza,Njombe,Pwani,Rukwa,Ruvuma,Shinyanga,Simiyu,Singida,Songwe,Tabora,Tanga'.split(',').map(r=>[r,r,r]);
const kin=[['Mzazi','Mzazi','Parent'],['Mwenza','Mwenza','Spouse'],['Kaka au Dada','Kaka au Dada','Brother or sister'],['Mtoto','Mtoto','Child']];
// Business names are written into the contract in Kiswahili
const kinds=[['Duka la rejareja','Duka la rejareja','Retail shop'],['Saluni','Saluni','Salon'],['Mgahawa','Mgahawa','Restaurant'],['Ofisi','Ofisi','Office'],['Ushonaji','Ushonaji','Tailoring']];
const titles=()=>[L('Taarifa zako','Your details'),L('Matumizi na malipo','Use and payment'),L('Utangulizi','Introduction'),L('Masharti ya msingi','Main terms'),L('Wajibu wa mwenye nyumba','Landlord’s duties'),L('Wajibu wa mpangaji','Tenant’s duties'),L('Kagua na usaini','Review and sign'),L('Imekamilika','Done')];
const nav=(next,label)=>`<div class="row">${step?`<button class="alt" id="back">${L('Rudi','Back')}</button>`:''}<button id="${next}">${label||L('Endelea','Continue')}</button></div>`;

const count=v=>{const n=String(v??'').replace(/\D/g,'').length;return n?`🔢 ${n} ${L('tarakimu','digits')}`:''};
let photo=null,box=null,from=null,sigMsg=false,sigWeak=false;
function drawCrop(){const c=$('#crop');if(!c)return;const g=c.getContext('2d');g.drawImage(photo,0,0,c.width,c.height);if(box){g.lineWidth=4;g.strokeStyle='#e11d48';g.strokeRect(...box)}}
const point=e=>{const c=e.target,r=c.getBoundingClientRect();return[(e.clientX-r.left)*c.width/r.width,(e.clientY-r.top)*c.height/r.height]};
async function useCrop(){const c=$('#crop'),k=photo.width/c.width,picked=box&&Math.abs(box[2])>20&&Math.abs(box[3])>10;
 let [x,y,w,h]=picked?box:[0,0,c.width,c.height];if(w<0){x+=w;w=-w}if(h<0){y+=h;h=-h}
 const part=Object.assign(document.createElement('canvas'),{width:Math.round(w*k),height:Math.round(h*k)});part.getContext('2d').drawImage(photo,x*k,y*k,w*k,h*k,0,0,part.width,part.height);
 try{d.sig=await readSig(part,picked);sigMsg=false;photo=null}catch{delete d.sig;sigMsg=true}render()}
async function flip(src){const i=new Image();i.src=src;await i.decode();const c=Object.assign(document.createElement('canvas'),{width:i.width,height:i.height}),g=c.getContext('2d');g.translate(i.width,i.height);g.rotate(Math.PI);g.drawImage(i,0,0);return c.toDataURL('image/png')}
// Traces black or blue pen strokes only, removes specks and edge shadows, then crops
async function readSig(file,cropped){
 const img=await createImageBitmap(file),k=Math.min(1,1100/Math.max(img.width,img.height)),w=Math.round(img.width*k),h=Math.round(img.height*k);
 const make=(W,H)=>Object.assign(document.createElement('canvas'),{width:W,height:H});
 const c=make(w,h),x=c.getContext('2d');
 x.drawImage(img,0,0,w,h);
 const a=x.getImageData(0,0,w,h),p=a.data,lum=(q,i)=>.3*q[i]+.6*q[i+1]+.1*q[i+2];
 const C=48,cols=Math.ceil(w/C),paperAt=[];
 for(let cy=0;cy*C<h;cy++)for(let cx=0;cx<cols;cx++){const v=[];for(let Y=cy*C;Y<Math.min(h,cy*C+C);Y+=2)for(let X=cx*C;X<Math.min(w,cx*C+C);X+=2)v.push(lum(p,(Y*w+X)*4));v.sort((m,n)=>m-n);paperAt[cy*cols+cx]=v[Math.floor(v.length*.85)]}
 const ink=new Uint8Array(w*h),diff=new Float32Array(w*h);let paper=0;
 for(let j=0;j<w*h;j++){const i=j*4,base=paperAt[Math.floor(Math.floor(j/w)/C)*cols+Math.floor(j%w/C)],R=p[i],G=p[i+1],B=p[i+2];paper+=base;diff[j]=base-lum(p,i);ink[j]=diff[j]>28&&R-Math.max(G,B)<35&&G-Math.max(R,B)<25?1:0}
 const parts=[],keep=[],seen=new Uint8Array(w*h);
 for(let s=0;s<w*h;s++){if(!ink[s]||seen[s])continue;const part=[s];seen[s]=1;let edge=false;
  for(let n=0;n<part.length;n++){const j=part[n],X=j%w,Y=(j-X)/w;if(X<2||Y<2||X>w-3||Y>h-3)edge=true;
   for(let dy=-1;dy<2;dy++)for(let dx=-1;dx<2;dx++){const u=X+dx,v=Y+dy,m=v*w+u;if(u>=0&&v>=0&&u<w&&v<h&&ink[m]&&!seen[m]){seen[m]=1;part.push(m)}}}
  if((cropped||!edge)&&part.length>25)parts.push(part)}
 // small marks count only when they sit next to a main stroke (dots), not when stray
 const big=Math.max(0,...parts.map(q=>q.length))*.04;let l=w,t=h,r=0,u=0;
 for(const q of parts)if(q.length>=big)for(const j of q){const X=j%w,Y=(j-X)/w;l=Math.min(l,X);r=Math.max(r,X);t=Math.min(t,Y);u=Math.max(u,Y)}
 for(const q of parts){const X=q[0]%w,Y=(q[0]-X)/w;if(X>=l-30&&X<=r+30&&Y>=t-30&&Y<=u+30)for(const j of q)keep.push(j)}
 let x0=w,y0=h,x1=0,y1=0,blue=0;
 for(const j of keep){const X=j%w,Y=(j-X)/w;x0=Math.min(x0,X);x1=Math.max(x1,X);y0=Math.min(y0,Y);y1=Math.max(y1,Y);blue+=p[j*4+2]-p[j*4]}
 if(paper/(w*h)<110||keep.length<w*h*.0015||keep.length>w*h*.35||Math.max(x1-x0,y1-y0)<60||Math.min(x1-x0,y1-y0)<15)throw Error('unclear');
 // the ink's own pixels, darkened so it stays visible; all the paper becomes transparent
 const out=x.createImageData(w,h);
 for(const j of keep){const i=j*4;for(let n=0;n<3;n++)out.data[i+n]=p[i+n]*.55;out.data[i+3]=Math.min(255,(diff[j]-18)*12)}
 x.putImageData(out,0,0);
 let mx=0,my=0,xx=0,yy=0,xy=0,dark=0;for(const j of keep){mx+=j%w;my+=(j-j%w)/w;dark+=diff[j]}mx/=keep.length;my/=keep.length;
 for(const j of keep){const X=j%w-mx,Y=(j-j%w)/w-my;xx+=X*X;yy+=Y*Y;xy+=X*Y}
 const major=(xx+yy)/2+Math.hypot((xx-yy)/2,xy),turn=major>1.5*(xx+yy-major)?-.5*Math.atan2(2*xy,xx-yy):0,cos=Math.cos(turn),sin=Math.sin(turn);
 l=1e9;t=1e9;r=-1e9;u=-1e9;for(const j of keep){const X=j%w,Y=(j-X)/w,P=X*cos-Y*sin,Q=X*sin+Y*cos;l=Math.min(l,P);r=Math.max(r,P);t=Math.min(t,Q);u=Math.max(u,Q)}
 l-=14;t-=14;r+=14;u+=14;const W=r-l+2,H=u-t+2,q=Math.min(1,600/W),o=make(Math.round(W*q),Math.round(H*q)),g=o.getContext('2d');g.scale(q,q);g.translate(1-l,1-t);g.rotate(turn);for(const dx of [-1.2,0,1.2])for(const dy of [-1.2,0,1.2]){g.setTransform(1,0,0,1,dx,dy);g.scale(q,q);g.translate(1-l,1-t);g.rotate(turn);g.drawImage(c,0,0)}
 sigWeak=dark/keep.length<60||W<250;return o.toDataURL('image/png');
}
function party(){for(let i=0;i<40;i++){const e=document.createElement('i');e.className='confetti';e.textContent=['🎉','✨','🎊','⭐'][i%4];e.style.left=Math.random()*100+'vw';e.style.animationDelay=Math.random()+'s';document.body.append(e);setTimeout(()=>e.remove(),4000)}}
function welcome(){
 const card=(icon,title,text)=>`<details class="tile"><summary><span>${icon}</span>${title}</summary><p>${text}</p></details>`;
 $('#view').innerHTML=`<section class="hero"><h2>${L('Karibu! Panga chumba chako kwa hatua rahisi','Welcome! Rent your room in easy steps')}</h2><p>${L('Jaza taarifa, elewa kila kipengele, saini na upakue mkataba wako.','Fill in your details, understand every clause, sign and download your agreement.')}</p><button class="start">${L('Anza sasa →','Start now →')}</button></section>
 <h2>${L('Mambo muhimu ya mkataba (gusa)','Key terms (tap one)')}</h2><div class="tiles">
 ${card('💰',L('Kodi: TSh 100,000 kwa mwezi','Rent: TSh 100,000 a month'),L('Kodi ya awali ni ya miezi 3, 6 au mwaka mmoja.','Advance rent covers 3 months, 6 months or one year.'))}
 ${card('📅',L('Muda: mwaka mmoja','Term: one year'),L('Unaanza tarehe ya kusaini.','It starts on the signing date.'))}
 ${card('✉️',L('Notisi: miezi 3','Notice: 3 months'),L('Kusitisha mkataba kunahitaji notisi ya maandishi.','Ending the agreement needs written notice.'))}
 ${card('💡',L('Maji na umeme','Water and electricity'),L('Mpangaji analipa ankara za sehemu aliyopanga.','The tenant pays the bills for the rented part.'))}</div>
 <div class="calc"><h2>${L('Hesabu malipo ya awali','Work out your advance')}</h2><div class="row">${[['3',L('Miezi 3','3 months')],['6',L('Miezi 6','6 months')],['12',L('Mwaka 1','1 year')]].map(([m,t])=>`<button class="${m===months?'on':'alt'}" data-m="${m}">${t}</button>`).join('')}</div><p class="sum" aria-live="polite">TSh ${(months*100000).toLocaleString('en-US')}</p></div>
 <ol class="steps">${[L('Jaza taarifa','Add your details'),L('Soma na uelewe','Read and understand'),L('Saini na upakue','Sign and download')].map(t=>`<li>${t}</li>`).join('')}</ol><button class="start">${L('Anza mkataba wangu','Start my agreement')}</button>`;
}
function render(){
 $('#bar').hidden=$('#stepname').hidden=home;document.documentElement.lang=lang;
 if(gate){$('#bar').hidden=$('#stepname').hidden=true;$('#view').innerHTML=`<h2>${gate==='used'?L('🔒 Mkataba huu umeshasainiwa','🔒 This agreement has already been signed'):gate==='wait'?L('Inakagua kiungo…','Checking your link…'):gate==='net'?L('Hakuna mawasiliano. Fungua kiungo tena.','No connection. Open the link again.'):L('Kiungo hiki si sahihi. Omba kiungo kwa mwenye nyumba.','This link is not valid. Ask the landlord for your link.')}</h2>`;return}
 if(API&&step===7){const msg=mail==='sent'?(taken?L('PDF imepakuliwa. Unaweza kufunga ukurasa huu.','Your PDF has been downloaded. You can close this page.'):L('Mkataba umehifadhiwa. Pakua nakala yako sasa (mara moja tu).','Your agreement is saved. Download your copy now (one time only).')):mail==='failed'?L('Haikutumwa. Usifunge ukurasa; jaribu tena.','It was not sent. Keep this page open and try again.'):L('Inatuma…','Sending…');
  $('#view').innerHTML=`<h2>${mail==='sent'?'🎉':'⏳'} ${msg}</h2>${mail==='sent'&&!taken?`<button id="once">${L('Pakua PDF','Download PDF')}</button>`:''}${mail==='failed'?`<button id="retry">${L('Tuma tena','Send again')}</button>`:''}`;return}
 if(home)return welcome();
 document.documentElement.lang=lang;$('#bar').value=step+1;$('#bar').max=8;$('#stepname').textContent=`${step+1}/8 · ${titles()[step]}`;
 let h=`<h2><span class="bounce">${['👤','🏪','📜','💰','🏠','🤝','✍️','🎉'][step]}</span> ${titles()[step]}</h2>`;
 if(step===0)h+=field('name',L('Majina kamili (mawili au matatu)','Full name (two or three names)'))+field('idno',L('Namba ya kitambulisho (NIDA)','ID number (NIDA)'))+field('phone',L('Simu','Phone'),'type="tel" placeholder="0712345678 / +255712345678"')+`<div id="count">${count(d.phone)}</div>`+field('email',L('Gmail (si lazima)','Gmail (optional)'),'type="email"')+field('pobox',L('S.L.P. yako (si lazima)','Your P.O. Box (optional)'))+picker('region',L('Mkoa unaoishi','Region where you live'),regions)+`<h2 style="margin-top:22px">👨‍👩‍👧 ${L('Ndugu wa karibu','Your relative')}</h2>`+field('kinName',L('Majina ya ndugu','Relative’s full name'))+picker('relation',L('Uhusiano','Relationship'),kin)+field('kinPhone',L('Simu ya ndugu','Relative’s phone'),'type="tel"')+nav('next');
 if(step===1)h+=field('date',L('Tarehe ya mkataba','Agreement date'),'type="date" min="2027-01-01" max="2027-12-31"')+radios('purpose',L('Matumizi ya chumba','Use of the room'),[['business',L('Biashara','Business')],['home',L('Makazi','Residence')]])+(d.purpose==='business'?picker('business',L('Aina ya biashara','Type of business'),kinds):'')+radios('months',L('Unalipa kodi ya awali ya','Advance rent'),[['3',L('Miezi 3','3 months')+' · TSh 300,000'],['6',L('Miezi 6','6 months')+' · TSh 600,000'],['12',L('Mwaka 1','1 year')+' · TSh 1,200,000']])+`<p>${L('Muda wa mkataba: mwaka mmoja.','Term of the agreement: one year.')}</p>`+nav('next');
 if(step>1&&step<6){const s=step-2;let n=0;for(let i=0;i<s;i++)n+=why[i].length;
  h+=clauses[s].map((c,i)=>`<article><p class="law" lang="sw">${esc(s===1&&i===0&&d.purpose==='home'?c.replace('biashara','makazi'):c)}</p><p class="why"><b>${L('Maelezo','What it means')}:</b> ${why[s][i][lang==='sw'?0:1]}</p></article>`).join('')+`<label><input type="checkbox" id="read" ${read[s]?'checked':''}> ${L('Nimesoma na kuelewa sehemu hii','I have read and understood this section')}</label>`+err('read')+nav('next');}
 if(step===6)h+=`<p>${L('Kagua mkataba wote. Sahihi ya mwenye nyumba na shahidi zinabaki wazi.','Check the whole agreement. The landlord’s and witness’s signature spaces stay blank.')}</p><div id="pages">${L('Inaandaa…','Preparing…')}</div><div class="row"><button class="alt" data-go="0">${L('Sahihisha taarifa','Edit details')}</button><button class="alt" data-go="1">${L('Sahihisha malipo','Edit use and payment')}</button></div>`+field('signature',L('Sahihi kwa kuandika jina lako (si lazima)','Typed signature: your full name (optional)'))+`<div class="sigbox"><h2>✍️ ${L('Weka sahihi yako (si lazima)','Add your signature (optional)')}</h2><ol><li>${L('Saini kwa kalamu nyeusi au ya bluu kwenye karatasi nyeupe tupu.','Sign with a black or blue pen on blank white paper.')}</li><li>${L('Piga picha ya sahihi tu, kwa karibu, penye mwanga.','Photograph only the signature, close up, in good light.')}</li><li>${L('Bonyeza kitufe hapa chini kuchagua picha.','Use the button below to choose the photo.')}</li></ol><input type="file" id="sigfile" accept="image/*" aria-label="${L('Picha ya sahihi','Signature photo')}">${sigMsg?`<p class="bad" role="alert">${L('Sahihi haionekani. Piga picha tena kwenye karatasi nyeupe, penye mwanga.','No clear signature found. Retake it on white paper in good light.')}</p>`:''}${photo?`<p><b>${L('Chora kisanduku kuzunguka sahihi yako tu kwa kidole, kisha bonyeza kitufe.','Drag a box around only your signature, then press the button.')}</b></p><canvas id="crop" width="600" height="${Math.round(600*photo.height/photo.width)}" style="touch-action:none;cursor:crosshair"></canvas><button id="usecrop">✂️ ${L('Tumia eneo hili','Use this area')}</button>`:''}${d.sig?`${sigWeak?`<p class="bad" role="alert">${L('⚠️ Sahihi inaonekana hafifu au ndogo. Ni bora kupiga picha tena.','⚠️ The signature looks faint or small. Retaking it is recommended.')}</p>`:''}<p>${L('Itaonekana hivi kwenye mstari wa SAHIHI. Kama imegeuka juu chini, igeuze.','This goes on the SAHIHI line. If it is upside down, turn it.')}</p><div class="line">SAHIHI:<img src="${d.sig}" alt=""></div><button class="alt" id="flip">🔄 ${L('Geuza','Turn over')}</button> <button class="alt" id="nosig">${L('Ondoa picha','Remove photo')}</button>`:''}</div><label><input type="checkbox" name="agree" ${d.agree?'checked':''}> ${L('Nathibitisha taarifa ni sahihi na nakubali mkataba huu.','I confirm my details are correct and I accept this agreement.')}</label>`+err('agree')+nav('finish',L('Saini na ukamilishe','Sign and finish'));
 if(step===7)h+=`<p>${L('Namba ya mkataba','Agreement ID')}: <b>${d.id}</b></p><p role="status">${mail==='sent'?L('Nakala imetumwa kwa barua pepe.','Copies have been emailed.'):mail==='sending'?L('Inatuma barua pepe…','Sending email…'):mail==='off'?L('Mkataba haujatumwa kwa barua pepe. Pakua PDF, kisha mtumie mwenye nyumba kwa WhatsApp au barua pepe.','The agreement has not been emailed. Download the PDF, then send it to the landlord by WhatsApp or email.'):L('Barua pepe haikutumwa. Pakua PDF kisha jaribu tena.','The email was not sent. Download the PDF, then try again.')}</p><p id="note" role="status"></p><div class="row"><a class="btn" href="${url}" download="FBC-${d.id}.pdf">${L('Pakua PDF','Download PDF')}</a><button id="share">${L('Shiriki PDF','Share PDF')}</button>${mail==='failed'?`<button id="retry">${L('Tuma tena','Send again')}</button>`:''}<button class="alt" id="fresh">${L('Anza mkataba mpya','Start a new agreement')}</button></div>`;
 $('#view').innerHTML=h;
 if(step===6){drawCrop();preview()}
}
const file=()=>new File([blob],`FBC-${d.id}.pdf`,{type:'application/pdf'});
const canShare=()=>!!(blob&&navigator.canShare?.({files:[file()]}));
const data=()=>({...d,signature:d.signature||''});
async function preview(){
 const bytes=await build(PDFLib,d.purpose==='home'?masterHome:master,{...data(),date:d.date},marks),doc=await pdfjs.getDocument({data:bytes}).promise,box=$('#pages'),frag=[];
 for(let i=1;i<=doc.numPages;i++){const p=await doc.getPage(i),v=p.getViewport({scale:2}),c=document.createElement('canvas');c.width=v.width;c.height=v.height;await p.render({canvasContext:c.getContext('2d'),viewport:v}).promise;frag.push(c)}
 box?.replaceChildren(...frag);
}
function check(){
 const keys=[['name','idno','phone','email','pobox','region','kinName','relation','kinPhone'],['date','purpose','business','months']][step];
 if(keys)return validate(d).filter(k=>keys.includes(k));
 if(step<6)return read[step-2]?[]:['read'];
 return validate(d);
}
const go=n=>{step=n;errors=[];render();scrollTo(0,0)};
const API=window.SCRIPT_URL||'',code=new URLSearchParams(location.search).get('code')||'';
let gate='',taken=false;
const b64=async()=>{const u=new Uint8Array(await blob.arrayBuffer());let s='';for(const x of u)s+=String.fromCharCode(x);return btoa(s)};
async function send(){
 if(API){mail='sending';render();
  try{const r=await(await fetch(API,{method:'POST',body:JSON.stringify({code,id:d.id,pdf:await b64()})})).json();if(r.status==='saved')mail='sent';else if(r.status==='used'){gate='used';mail=''}else mail='failed'}catch{mail='failed'}
  return render()}
 mail='sending';render();
 try{const r=await fetch('/api/send',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify(data())});mail=r.ok?'sent':[404,503].includes(r.status)?'off':'failed'}catch{mail=location.protocol==='file:'?'off':'failed'}
 render();
}
$('#view').addEventListener('input',e=>{const t=e.target;if(t.id==='read'){read[step-2]=t.checked;return}if(t.name==='phone')$('#count').textContent=count(t.value);if(!t.name)return;d[t.name]=t.type==='checkbox'?t.checked:t.value});
$('#view').addEventListener('change',async e=>{if(e.target.id==='sigfile'){const f=e.target.files[0];if(!f)return;photo=await createImageBitmap(f);box=null;sigMsg=false;delete d.sig;render();return}const n=e.target.name;if(n?.endsWith('Sel')){const k=n.slice(0,-3);d[k]=e.target.value==='other'?'':e.target.value;render()}else if(n==='purpose')render()});
$('#view').addEventListener('click',async e=>{const t=e.target;
 if(t.classList.contains('start')){home=false;render();scrollTo(0,0)}
 if(t.dataset.m){months=d.months=t.dataset.m;render()}
 if(t.id==='usecrop')await useCrop();
 if(t.id==='flip'){d.sig=await flip(d.sig);render()}
 if(t.id==='nosig'){delete d.sig;render()}
 if(t.id==='back')go(step-1);
 if(t.dataset.go)go(+t.dataset.go);
 if(t.id==='next'||t.id==='finish'){errors=check();if(errors.length){render();$('.bad')?.scrollIntoView({block:'center'});return}
  if(t.id==='next')return go(step+1);
  t.disabled=true;d.id=crypto.randomUUID().slice(0,8).toUpperCase();blob=new Blob([await build(PDFLib,d.purpose==='home'?masterHome:master,data(),marks)],{type:'application/pdf'});url=URL.createObjectURL(blob);step=7;party();send()}
 if(t.id==='share'){if(canShare())navigator.share({files:[file()]}).catch(()=>{});else{$('a[download]').click();$('#note').textContent=L('Kifaa hiki hakiwezi kushiriki moja kwa moja. PDF imepakuliwa: iambatishe kwenye WhatsApp au barua pepe.','This device cannot share directly. The PDF has been downloaded: attach it in WhatsApp or email.')}}
 if(t.id==='once'&&!taken){taken=true;Object.assign(document.createElement('a'),{href:url,download:`FBC-${d.id}.pdf`}).click();render()}
 if(t.id==='retry')send();
 // A reload wipes every answer from memory: nothing is stored in the browser
 if(t.id==='fresh'){URL.revokeObjectURL(url);location.reload()}
});
$('#globe').onclick=()=>{const m=$('#menu');m.hidden=!m.hidden;$('#globe').ariaExpanded=!m.hidden};
$('#menu').onclick=e=>{if(e.target.dataset.l){lang=e.target.dataset.l;$('#menu').hidden=true;render()}};
if(API){gate='wait';fetch(API+'?code='+encodeURIComponent(code)).then(r=>r.json()).then(r=>{gate=r.status==='ok'?'':r.status;render()}).catch(()=>{gate='net';render()})}
render();
$('#view').addEventListener('pointerdown',e=>{if(e.target.id!=='crop')return;from=point(e);e.target.setPointerCapture(e.pointerId)});
$('#view').addEventListener('pointermove',e=>{if(e.target.id!=='crop'||!from)return;const [x,y]=point(e);box=[from[0],from[1],x-from[0],y-from[1]];drawCrop()});
for(const n of ['pointerup','pointercancel'])$('#view').addEventListener(n,()=>from=null);
