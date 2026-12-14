'use strict';
/* ===== সাধারণ সহায়ক ===== */
const $=s=>document.querySelector(s);
const bnd=s=>String(s).replace(/\d/g,d=>'০১২৩৪৫৬৭৮৯'[d]);
const num=n=>bnd((Math.round((+n||0)*100)/100).toLocaleString('en-US'));
const tk=n=>'৳ '+num(n);
const esc=s=>String(s??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const uid=()=>Date.now().toString(36)+Math.random().toString(36).slice(2,7);
const ymd=d=>d.getFullYear()+'-'+String(d.getMonth()+1).padStart(2,'0')+'-'+String(d.getDate()).padStart(2,'0');
const today=()=>ymd(new Date());
const addDays=(s,n)=>{const d=new Date(s+'T00:00');d.setDate(d.getDate()+n);return ymd(d)};
const MON=['জানুয়ারি','ফেব্রুয়ারি','মার্চ','এপ্রিল','মে','জুন','জুলাই','আগস্ট','সেপ্টেম্বর','অক্টোবর','নভেম্বর','ডিসেম্বর'];
const DAY=['রবিবার','সোমবার','মঙ্গলবার','বুধবার','বৃহস্পতিবার','শুক্রবার','শনিবার'];
const fd=s=>{const[y,m,d]=s.split('-');return bnd(+d)+' '+MON[m-1]+' '+bnd(y)};
const fdw=s=>DAY[new Date(s+'T00:00').getDay()]+', '+fd(s);
const UNITS=['কেজি','গ্রাম','লিটার','পিস','হালি','ডজন','প্যাকেট','বস্তা','অন্যান্য'];
const KL={bazar:'বাজার',other:'অন্যান্য',snack:'নাস্তা'};
const PAY={cash:'নগদ',bank:'ব্যাংক',due:'বাকি'};
function toast(m){const t=$('#toast');t.textContent=m;t.classList.add('on');setTimeout(()=>t.classList.remove('on'),2200)}

/* ===== IndexedDB ===== */
let db;
const openDB=()=>new Promise((res,rej)=>{const r=indexedDB.open('hamida-meal',2);
  r.onupgradeneeded=()=>{const d=r.result;[['staff','id'],['meals','date'],['exp','id'],['pay','id'],['kv','k'],['fx','id'],['sal','id']].forEach(([n,k])=>{if(!d.objectStoreNames.contains(n))d.createObjectStore(n,{keyPath:k})})};
  r.onsuccess=()=>{db=r.result;res()};r.onerror=()=>rej(r.error)});
const tx=(s,m,f)=>new Promise((res,rej)=>{const t=db.transaction(s,m);const o=f(t.objectStore(s));t.oncomplete=()=>res(o&&o.result);t.onerror=()=>rej(t.error);t.onabort=()=>rej(t.error)});
const dbAll=s=>tx(s,'readonly',o=>o.getAll());
const dbPut=(s,v)=>tx(s,'readwrite',o=>o.put(v));
const dbDel=(s,k)=>tx(s,'readwrite',o=>o.delete(k));
const dbClear=s=>tx(s,'readwrite',o=>o.clear());
let D={staff:[],meals:{},exp:[],pay:[],kv:{},fx:[],sal:[]};
async function load(){const[s,m,e,p,k,f,l]=await Promise.all(['staff','meals','exp','pay','kv','fx','sal'].map(dbAll));D.fx=f;D.sal=l;
  D.staff=s;D.meals=Object.fromEntries(m.map(x=>[x.date,x]));D.exp=e;D.pay=p;D.kv=Object.fromEntries(k.map(x=>[x.k,x.v]))}
const setKV=async(k,v)=>{D.kv[k]=v;await dbPut('kv',{k,v})};

/* ===== হিসাব ===== */
const sum=a=>a.reduce((t,x)=>t+(+x.total||0),0);
const eaters=d=>{const m=D.meals[d];return m?Object.values(m.st||{}).filter(v=>v==='p').length+(+m.guests||0)+(+m.extra||0):0};
const dayRow=d=>{const e=D.exp.filter(x=>x.date===d),b=sum(e.filter(x=>x.kind==='bazar')),o=sum(e.filter(x=>x.kind==='other')),s=sum(e.filter(x=>x.kind==='snack')),t=b+o,n=eaters(d);return{d,b,o,s,t,n,h:n?t/n:0,sh:n?s/n:0}};
function dates(mode,d){
  if(mode==='day')return[d];
  if(mode==='week'){const b=(new Date(d+'T00:00').getDay()+1)%7,s=addDays(d,-b);return Array.from({length:7},(_,i)=>addDays(s,i))}
  const[y,m]=d.split('-').map(Number),n=new Date(y,m,0).getDate();
  return Array.from({length:n},(_,i)=>y+'-'+String(m).padStart(2,'0')+'-'+String(i+1).padStart(2,'0'));
}
function dues(){const m={};const g=k=>m[k]=m[k]||{due:0,paid:0};
  D.exp.filter(x=>x.pay==='due'&&x.shop).forEach(x=>g(x.shop).due+=+x.total);
  D.pay.forEach(p=>g(p.shop).paid+=+p.amount);return m}
const bars=rows=>{const mx=Math.max(1,...rows.map(r=>r.t));return '<div class="bars">'+rows.map(r=>`<div class="bc"><i style="height:${Math.round(r.t/mx*100)}%"></i><small>${bnd(+r.d.slice(8))}</small></div>`).join('')+'</div>'};

/* ===== অবস্থা ও নেভিগেশন ===== */
const S={mode:'food',tab:'home',date:today(),rm:'month',rd:today(),fm:today().slice(0,7)};
let RC='';
function go(t){S.tab=t;render();scrollTo(0,0)}
function render(){
  const F=S.mode==='fac';
  $('#mode').innerHTML=`<button class="${F?'':'on'}" onclick="setMode('food')">🍛 খাবার</button><button class="${F?'on':''}" onclick="setMode('fac')">🏭 কারখানা</button>`;
  const tabs=F?[['fx','🏭','খরচ'],['sal','👷','বেতন'],['set','⚙️','সেটিং']]:[['home','🏠','হোম'],['bazar','🛒','বাজার'],['att','👥','হাজিরা'],['due','📒','বাকি'],['rep','📊','রিপোর্ট'],['set','⚙️','সেটিং']];
  $('#nav').innerHTML=tabs.map(([t,i,l])=>`<button class="${S.tab===t?'on':''}" onclick="go('${t}')"><span>${i}</span>${l}</button>`).join('');
  $('#main').innerHTML=({home,bazar,att,due,rep,set,fx,sal})[S.tab]();
}
function setMode(m){S.mode=m;S.tab=m==='fac'?'fx':'home';render();scrollTo(0,0)}
function dateBar(){return `<div class="dt noprint"><button onclick="shift(-1)">◀</button><input type="date" value="${S.date}" onchange="S.date=this.value||today();render()"><button onclick="shift(1)">▶</button></div>`}
function shift(n){S.date=addDays(S.date,n);render()}
function sheetOpen(h){$('#sheet').innerHTML='<div class="sh"><button class="x" onclick="closeSheet()">✕</button>'+h+'</div>';$('#sheet').classList.add('on')}
function closeSheet(){$('#sheet').classList.remove('on');$('#sheet').innerHTML=''}
const fld=(l,h)=>`<label>${l}</label>${h}`;
const chips=(id,a,n)=>{const u=[...new Set(a.filter(Boolean))].slice(0,n);return u.length?'<div class="chips">'+u.map(x=>`<button type="button" class="ch" data-v="${esc(x)}" onclick="pick('${id}',this)">${esc(x)}</button>`).join('')+'</div>':''};
const pick=(id,b)=>{$('#'+id).value=b.dataset.v};

/* ===== হোম ===== */
function home(){
  const t=today(),r=dayRow(t),M=dates('month',t).map(dayRow);
  const mt=M.reduce((a,x)=>a+x.t,0),mn=M.reduce((a,x)=>a+x.n,0),ms=M.reduce((a,x)=>a+x.s,0);
  const last=Array.from({length:7},(_,i)=>dayRow(addDays(t,i-6)));
  const owe=Object.values(dues()).reduce((a,x)=>a+x.due-x.paid,0);
  const lb=D.kv.lastBackup,hasData=D.exp.length||Object.keys(D.meals).length;
  const old=!lb||(new Date(t)-new Date(lb))/864e5>=7;
  return `<div class="mu" style="margin:2px 4px 10px">${fdw(t)}</div>
  ${hasData&&old?`<div class="warn">⚠️ ${lb?'শেষ ব্যাকআপ '+fd(lb)+' তারিখে নেওয়া হয়েছে।':'এখনো কোনো ব্যাকআপ নেওয়া হয়নি।'} ডেটা নিরাপদ রাখতে ব্যাকআপ নিন।<br><button class="btn" onclick="backup(true)">এখনই ব্যাকআপ নিন</button></div>`:''}
  <div class="grid"><div class="card big"><div class="k">আজকের মোট খরচ</div><div class="v">${tk(r.t)}</div></div>
  <div class="card big"><div class="k">আজ খাবার খেয়েছেন</div><div class="v">${bnd(r.n)} জন</div></div>
  <div class="card"><div class="k">জনপ্রতি খরচ (আজ)</div><div class="v">${tk(r.h)}</div></div>
  <div class="card"><div class="k">${MON[+t.slice(5,7)-1]} মাসের মোট</div><div class="v">${tk(mt)}</div></div></div>
  <div class="grid"><div class="card"><div class="k">আজকের নাস্তা খরচ</div><div class="v">${tk(r.s)}</div></div><div class="card"><div class="k">মাসের নাস্তা খরচ</div><div class="v">${tk(ms)}</div></div></div>
  <div class="grid"><div class="card"><div class="k">মাসের জনপ্রতি গড়</div><div class="v">${tk(mn?mt/mn:0)}</div></div>
  <div class="card"><div class="k">দোকানের মোট বাকি</div><div class="v" style="color:${owe>0?'var(--rd)':'var(--g)'}">${tk(owe)}</div></div></div>
  <div class="card"><h3>গত ৭ দিনের খরচ</h3>${bars(last)}</div>
  <div class="btns"><button class="btn" onclick="S.date=today();go('bazar');expForm('bazar')">＋ বাজার যোগ</button><button class="btn s" onclick="S.date=today();go('att')">👥 আজকের হাজিরা</button></div>`;
}

/* ===== বাজার ও অন্যান্য খরচ ===== */
function bazar(){
  const e=D.exp.filter(x=>x.date===S.date),r=dayRow(S.date);
  return dateBar()+`<div class="card"><div class="k">${fdw(S.date)}</div><div class="v">${tk(r.t)}</div>
  <div class="mu">বাজার ${tk(r.b)} · অন্যান্য ${tk(r.o)}</div><div class="mu">নাস্তা ${tk(r.s)}</div></div>
  <div class="btns3"><button class="btn" onclick="expForm('bazar')">＋ বাজার</button><button class="btn" onclick="expForm('snack')">＋ নাস্তা</button><button class="btn s" onclick="expForm('other')">＋ অন্যান্য</button></div>
  <div class="card" style="margin-top:10px"><h3>এই দিনের এন্ট্রি</h3>${e.length?e.map(x=>`<div class="row"><div style="flex:1">
  <b>${esc(x.item)}</b><span class="tag ${x.pay==='due'?'due':''}">${PAY[x.pay]}</span>
  <small>${x.unit?num(x.qty)+' '+esc(x.unit)+' × '+tk(x.price)+' · ':KL[x.kind]+' · '}${esc(x.shop)}${x.buyer?' · বাজার: '+esc(x.buyer):''}${x.note?'<br>'+esc(x.note):''}</small>
  <button class="lk" onclick="expForm('${x.kind}','${x.id}')">সম্পাদনা</button><button class="lk" style="color:var(--rd)" onclick="delExp('${x.id}')">মুছুন</button></div>
  ${x.receipt?`<img class="thumb" src="${x.receipt}" onclick="showRc('${x.id}')">`:''}<b>${tk(x.total)}</b></div>`).join(''):'<div class="mu">কোনো এন্ট্রি নেই</div>'}</div>`;
}
function expForm(kind,id){
  const e=id?D.exp.find(x=>x.id===id):null,bz=kind==='bazar';RC=e?.receipt||'';
  const items=D.exp.filter(x=>x.kind===kind).map(x=>x.item),pay=e?e.pay:'cash';
  const open=e&&(e.unit||e.buyer||e.receipt||e.note||e.date!==S.date)?'open':'';
  sheetOpen(`<h3>${e?'এন্ট্রি সম্পাদনা':bz?'নতুন বাজার':kind==='snack'?'নাস্তার খরচ':'অন্যান্য রান্নার খরচ'}</h3>
  <div class="mu">${fd(e?e.date:S.date)}</div>
  ${fld(bz?'কী কিনলেন?':kind==='snack'?'কী নাস্তা?':'কীসের খরচ?',`<input id="f_item" value="${esc(e?.item)}" placeholder="${bz?'যেমন: চাল, ডাল, মাছ':kind==='snack'?'যেমন: চা, বিস্কুট, সিঙ্গারা':'যেমন: গ্যাস, বাবুর্চির বেতন'}" autocomplete="off">`)}
  ${chips('f_item',[...items.slice().reverse(),...(bz?['চাল','ডাল','তেল','মাছ','মাংস','ডিম','সবজি','মসলা','আলু','পেঁয়াজ','লবণ']:kind==='snack'?['চা','বিস্কুট','কলা','পাউরুটি','সিঙ্গারা','মুড়ি','ডিম']:['গ্যাস','জ্বালানি','বাবুর্চির বেতন','পানি','অন্যান্য'])],12)}
  ${fld('মোট টাকা (৳)',`<input id="f_total" type="number" inputmode="decimal" step="any" value="${e?e.total:''}" style="font-size:20px;font-weight:700">`)}
  <label>কীভাবে দিলেন?</label><input type="hidden" id="f_pay" value="${pay}">
  <div class="pays">${Object.entries(PAY).map(([k,v])=>`<button type="button" class="pb ${k===pay?'on':''}" data-p="${k}" onclick="setPay('${k}')">${v}</button>`).join('')}</div>
  ${fld('দোকানের নাম (বাকি হলে অবশ্যই দিন)',`<input id="f_shop" value="${esc(e?.shop)}" autocomplete="off">`)}${chips('f_shop',D.exp.map(x=>x.shop).reverse(),8)}
  <details id="more" ${open}><summary>আরও তথ্য (ঐচ্ছিক)</summary>
  ${fld('তারিখ',`<input type="date" id="f_date" value="${e?e.date:S.date}">`)}
  ${bz?`<div class="g2"><div>${fld('পরিমাণ',`<input id="f_qty" type="number" inputmode="decimal" step="any" value="${e&&e.unit?e.qty:''}" oninput="calc()">`)}</div><div>${fld('একক',`<select id="f_unit">${UNITS.map(u=>`<option ${u===(e&&e.unit?e.unit:'কেজি')?'selected':''}>${u}</option>`).join('')}</select>`)}</div></div>
  ${fld('একক দাম (৳)',`<input id="f_price" type="number" inputmode="decimal" step="any" value="${e&&e.unit?e.price:''}" oninput="calc()">`)}<div class="mu">পরিমাণ ও একক দাম দিলে মোট টাকা নিজে হিসাব হবে।</div>`:''}
  ${fld('বাজার করেছেন',`<input id="f_buyer" value="${esc(e?.buyer)}" autocomplete="off">`)}${chips('f_buyer',D.exp.map(x=>x.buyer).reverse(),8)}
  ${fld('রসিদের ছবি',`<input type="file" accept="image/*" onchange="pickRc(this)"><div id="rc_prev"></div>`)}
  ${fld('বিবরণ',`<input id="f_note" value="${esc(e?.note)}">`)}</details>
  <button class="btn" id="sv" onclick="saveExp('${kind}','${id||''}')">সংরক্ষণ করুন</button>`);
  prevRc();
}
function setPay(p){$('#f_pay').value=p;document.querySelectorAll('.pb').forEach(b=>b.classList.toggle('on',b.dataset.p===p))}
function calc(){const q=+($('#f_qty')&&$('#f_qty').value)||0,p=+($('#f_price')&&$('#f_price').value)||0;if(q&&p)$('#f_total').value=Math.round(q*p*100)/100}
function pickRc(i){const f=i.files[0];if(!f)return;const im=new Image(),u=URL.createObjectURL(f);
  im.onload=()=>{const k=Math.min(1,900/Math.max(im.width,im.height)),c=document.createElement('canvas');c.width=im.width*k;c.height=im.height*k;
    c.getContext('2d').drawImage(im,0,0,c.width,c.height);RC=c.toDataURL('image/jpeg',.6);URL.revokeObjectURL(u);prevRc()};im.src=u}
function prevRc(){const p=$('#rc_prev');if(p)p.innerHTML=RC?`<img src="${RC}" class="rc"><br><button class="lk" onclick="RC='';prevRc()">ছবি মুছুন</button>`:''}
function showRc(id){sheetOpen(`<img src="${D.exp.find(x=>x.id===id).receipt}" style="width:100%;border-radius:10px">`)}
async function saveExp(kind,id){
  const b=$('#sv');if(b.disabled)return;const g=i=>$('#'+i)?$('#'+i).value.trim():'';
  let qty=+g('f_qty')||0,price=+g('f_price')||0,unit=g('f_unit');const total=Math.round((+g('f_total')||0)*100)/100;
  if(kind!=='bazar'||!(qty&&price)){qty=1;price=total;unit=''}
  const o={id:id||uid(),kind,date:g('f_date'),item:g('f_item'),qty,unit,price,total,shop:g('f_shop'),buyer:g('f_buyer'),pay:g('f_pay'),note:g('f_note'),receipt:RC};
  if(!o.date||!o.item||!(o.total>0)){toast('নাম ও মোট টাকা দিন');return}
  if(o.pay==='due'&&!o.shop){$('#more').open=false;$('#f_shop').focus();toast('বাকির জন্য দোকানের নাম দিন');return}
  const dup=D.exp.some(x=>x.id!==o.id&&x.date===o.date&&x.kind===o.kind&&x.item===o.item&&x.total===o.total&&x.shop===o.shop);
  if(dup&&!confirm('একই তারিখে একই এন্ট্রি আগেই আছে। তবুও যোগ করবেন?'))return;
  b.disabled=true;
  try{await dbPut('exp',o);const i=D.exp.findIndex(x=>x.id===o.id);i<0?D.exp.push(o):D.exp[i]=o;closeSheet();S.date=o.date;render();toast('সংরক্ষিত হয়েছে ✔')}
  catch(e){b.disabled=false;toast('সংরক্ষণ করা যায়নি')}
}
async function delExp(id){if(!confirm('এই এন্ট্রি মুছে ফেলবেন?'))return;await dbDel('exp',id);D.exp=D.exp.filter(x=>x.id!==id);render()}

/* ===== হাজিরা ও স্টাফ ===== */
const ST={p:'✔ খেয়েছেন',l:'🏖 ছুটি',a:'✖ খায়নি'},NEXT={p:'l',l:'a',a:'p'};
const meal=d=>D.meals[d]||{date:d,st:{},guests:0,extra:0};
const act=()=>D.staff.filter(s=>!s.off);
function att(){
  const m=meal(S.date),L=act(),c=v=>L.filter(s=>m.st[s.id]===v).length;
  return dateBar()+`<div class="card"><div class="k">${fdw(S.date)}</div><div class="v">মোট খাবার: ${bnd(eaters(S.date))} জন</div>
  <div class="mu">খেয়েছেন ${bnd(c('p'))} · ছুটি ${bnd(c('l'))} · অতিথি ${bnd(m.guests||0)} · অতিরিক্ত ${bnd(m.extra||0)}</div></div>
  <div class="card"><h3>কর্মচারীদের হাজিরা</h3>${L.length?L.map(s=>`<div class="row"><b>${esc(s.name)}</b><button class="st ${m.st[s.id]||''}" onclick="cyc('${s.id}')">${ST[m.st[s.id]]||'— চাপুন'}</button></div>`).join(''):'<div class="mu">নিচে কর্মচারীর নাম যোগ করুন</div>'}
  ${L.length?'<button class="btn s" onclick="allP()">সবাইকে “খেয়েছেন” করুন</button>':''}</div>
  <div class="card"><div class="row"><div><b>অতিথির খাবার</b></div><div class="step"><button onclick="stp('guests',-1)">−</button><b>${bnd(m.guests||0)}</b><button onclick="stp('guests',1)">＋</button></div></div>
  <div class="row"><div><b>অতিরিক্ত খাবার</b></div><div class="step"><button onclick="stp('extra',-1)">−</button><b>${bnd(m.extra||0)}</b><button onclick="stp('extra',1)">＋</button></div></div></div>
  <div class="card"><h3>কর্মচারী যোগ করুন</h3><input id="sn" placeholder="কর্মচারীর নাম"><button class="btn" onclick="addStaff()">＋ যোগ করুন</button>
  ${L.map(s=>`<div class="row"><span>${esc(s.name)}</span><button class="lk" style="color:var(--rd)" onclick="rmStaff('${s.id}')">বাদ দিন</button></div>`).join('')}</div>`;
}
async function saveMeal(m){D.meals[m.date]=m;render();try{await dbPut('meals',m)}catch(e){toast('সংরক্ষণ করা যায়নি')}}
function cyc(id){const m=structuredClone(meal(S.date));m.st[id]=NEXT[m.st[id]]||'p';saveMeal(m)}
function allP(){const m=structuredClone(meal(S.date));act().forEach(s=>m.st[s.id]='p');saveMeal(m)}
function stp(k,n){const m=structuredClone(meal(S.date));m[k]=Math.max(0,(+m[k]||0)+n);saveMeal(m)}
async function addStaff(){const n=$('#sn').value.trim();if(!n)return;if(D.staff.some(s=>!s.off&&s.name===n)){toast('এই নাম আগেই আছে');return}
  const s={id:uid(),name:n};await dbPut('staff',s);D.staff.push(s);render()}
async function rmStaff(id){if(!confirm('এই কর্মচারীকে তালিকা থেকে বাদ দেবেন? আগের হিসাব ঠিক থাকবে।'))return;
  const s=D.staff.find(x=>x.id===id);s.off=true;await dbPut('staff',s);render()}

/* ===== দোকানের বাকি ===== */
function due(){
  const m=dues(),ks=Object.keys(m).sort(),tot=ks.reduce((a,k)=>a+m[k].due-m[k].paid,0);
  const ps=[...D.pay].sort((a,b)=>b.date.localeCompare(a.date));
  return `<div class="card big"><div class="k">দোকানের মোট বাকি</div><div class="v">${tk(tot)}</div></div>
  <div class="card"><h3>দোকান অনুযায়ী বাকি</h3>${ks.length?ks.map(k=>`<div class="row"><div><b>${esc(k)}</b><small>মোট বাকি ${tk(m[k].due)} · পরিশোধ ${tk(m[k].paid)}</small></div>
  <div style="text-align:right"><b style="color:${m[k].due-m[k].paid>0?'var(--rd)':'var(--g)'}">${tk(m[k].due-m[k].paid)}</b><br><button class="lk" data-s="${esc(k)}" onclick="payForm(this.dataset.s)">পরিশোধ করুন</button></div></div>`).join(''):'<div class="mu">কোনো বাকি নেই। বাজার যোগ করার সময় “বাকি” বেছে নিলে এখানে দেখাবে।</div>'}</div>
  <div class="card"><h3>পরিশোধের তালিকা</h3>${ps.length?ps.map(p=>`<div class="row"><div><b>${esc(p.shop)}</b><span class="tag">${PAY[p.method]}</span><small>${fd(p.date)}${p.note?' · '+esc(p.note):''}</small></div><div><b>${tk(p.amount)}</b> <button class="lk" style="color:var(--rd)" onclick="delPay('${p.id}')">মুছুন</button></div></div>`).join(''):'<div class="mu">কোনো পরিশোধ নেই</div>'}</div>`;
}
function payForm(shop){
  const m=dues(),ks=Object.keys(m);
  sheetOpen(`<h3>বাকি পরিশোধ</h3>${fld('দোকান',`<select id="p_shop">${ks.map(k=>`<option ${k===shop?'selected':''}>${esc(k)}</option>`).join('')}</select>`)}
  ${fld('তারিখ',`<input type="date" id="p_date" value="${today()}">`)}${fld('টাকা (৳)',`<input id="p_amt" type="number" inputmode="decimal" step="any">`)}
  ${fld('কীভাবে দিলেন',`<select id="p_m"><option value="cash">নগদ</option><option value="bank">ব্যাংক</option></select>`)}${fld('বিবরণ (ঐচ্ছিক)',`<input id="p_note">`)}
  <button class="btn" id="sv" onclick="savePay()">সংরক্ষণ করুন</button>`);
}
async function savePay(){const b=$('#sv');if(b.disabled)return;
  const p={id:uid(),shop:$('#p_shop').value,date:$('#p_date').value,amount:+$('#p_amt').value||0,method:$('#p_m').value,note:$('#p_note').value.trim()};
  if(!p.shop||!p.date||!(p.amount>0)){toast('দোকান, তারিখ ও টাকা দিন');return}
  b.disabled=true;await dbPut('pay',p);D.pay.push(p);closeSheet();render();toast('পরিশোধ সংরক্ষিত ✔')}
async function delPay(id){if(!confirm('এই পরিশোধ মুছবেন?'))return;await dbDel('pay',id);D.pay=D.pay.filter(x=>x.id!==id);render()}

/* ===== রিপোর্ট ===== */
function repData(){
  const ds=dates(S.rm,S.rd),rows=ds.map(dayRow),use=rows.filter(r=>r.t||r.n||r.s);
  const T=use.reduce((a,r)=>({b:a.b+r.b,o:a.o+r.o,s:a.s+r.s,t:a.t+r.t,n:a.n+r.n}),{b:0,o:0,s:0,t:0,n:0});
  const ex=D.exp.filter(x=>ds.includes(x.date)),py=D.pay.filter(p=>ds.includes(p.date));
  const pm=m=>py.filter(p=>p.method===m).reduce((a,p)=>a+ +p.amount,0);
  const cash=sum(ex.filter(x=>x.pay==='cash'))+pm('cash'),bank=sum(ex.filter(x=>x.pay==='bank'))+pm('bank'),newDue=sum(ex.filter(x=>x.pay==='due'));
  const items={};ex.forEach(x=>items[x.item]=(items[x.item]||0)+ +x.total);
  const title={day:'দৈনিক',week:'সাপ্তাহিক',month:'মাসিক'}[S.rm];
  const per=S.rm==='month'?MON[+S.rd.slice(5,7)-1]+' '+bnd(S.rd.slice(0,4)):S.rm==='day'?fd(S.rd):fd(ds[0])+' – '+fd(ds[6]);
  const ps=D.staff.map(s=>{let dn=0,lv=0,mc=0,sc=0;rows.forEach(r=>{const v=(D.meals[r.d]||{st:{}}).st[s.id];if(v==='p'){dn++;mc+=r.h;sc+=r.sh}else if(v==='l')lv++});return{name:s.name,dn,lv,mc,sc}}).filter(x=>x.dn||x.lv);
  return{ds,rows,use,T,ex,cash,bank,newDue,items,title,per,ps};
}
function rep(){
  const R=repData(),{T}=R,P=R.ps.reduce((a,p)=>({dn:a.dn+p.dn,lv:a.lv+p.lv,mc:a.mc+p.mc,sc:a.sc+p.sc}),{dn:0,lv:0,mc:0,sc:0});
  const inp=S.rm==='month'?`<input type="month" value="${S.rd.slice(0,7)}" onchange="S.rd=(this.value||today().slice(0,7))+'-01';render()">`:`<input type="date" value="${S.rd}" onchange="S.rd=this.value||today();render()">`;
  return `<div class="tabs noprint">${[['day','দৈনিক'],['week','সাপ্তাহিক'],['month','মাসিক']].map(([k,v])=>`<button class="${S.rm===k?'on':''}" onclick="S.rm='${k}';render()">${v}</button>`).join('')}</div>
  <div class="noprint" style="margin-bottom:10px">${inp}</div>
  <div class="ph"><h2 style="margin:0">হামিদা লেদার – ${R.title} খাবারের হিসাব</h2><div>${R.per}</div></div>
  <div class="card big"><div class="k">${R.title} রিপোর্ট · ${R.per}</div><div class="v">${tk(T.t+T.s)}</div><div class="k">খাবার ও নাস্তা মিলিয়ে মোট</div></div>
  <div class="card"><div class="row"><span>বাজার</span><b>${tk(T.b)}</b></div><div class="row"><span>অন্যান্য রান্নার খরচ</span><b>${tk(T.o)}</b></div><div class="row"><span><b>খাবারের মোট</b></span><b>${tk(T.t)}</b></div><div class="row"><span><b>নাস্তার মোট</b></span><b>${tk(T.s)}</b></div>
  <div class="row"><span>মোট খাবার সংখ্যা</span><b>${bnd(T.n)}</b></div><div class="row"><span>জনপ্রতি খাবারের খরচ</span><b>${tk(T.n?T.t/T.n:0)}</b></div><div class="row"><span>জনপ্রতি নাস্তার খরচ</span><b>${tk(T.n?T.s/T.n:0)}</b></div></div>
  ${S.rm!=='day'?`<div class="card"><h3>খরচের চার্ট</h3>${bars(R.rows)}</div>`:''}
  <div class="card"><h3>দিন অনুযায়ী হিসাব</h3>${R.use.length?`<table><thead><tr><th>তারিখ</th><th>খাবার</th><th>নাস্তা</th><th>সংখ্যা</th><th>জনপ্রতি</th></tr></thead><tbody>${R.use.map(r=>`<tr><td>${bnd(+r.d.slice(8))}/${bnd(+r.d.slice(5,7))}</td><td>${num(r.t)}</td><td>${num(r.s)}</td><td>${bnd(r.n)}</td><td>${num(r.h)}</td></tr>`).join('')}</tbody><tfoot><tr><td>মোট</td><td>${num(T.t)}</td><td>${num(T.s)}</td><td>${bnd(T.n)}</td><td>${num(T.n?T.t/T.n:0)}</td></tr></tfoot></table>`:'<div class="mu">এই সময়ে কোনো হিসাব নেই</div>'}</div>
  ${R.ps.length?`<div class="card"><h3>কর্মচারী অনুযায়ী হিসাব</h3><table><thead><tr><th>নাম</th><th>দিন</th><th>ছুটি</th><th>খাবার</th><th>নাস্তা</th><th>মোট</th></tr></thead><tbody>${R.ps.map(p=>`<tr><td>${esc(p.name)}</td><td>${bnd(p.dn)}</td><td>${bnd(p.lv)}</td><td>${num(p.mc)}</td><td>${num(p.sc)}</td><td>${num(p.mc+p.sc)}</td></tr>`).join('')}</tbody><tfoot><tr><td>মোট</td><td>${bnd(P.dn)}</td><td>${bnd(P.lv)}</td><td>${num(P.mc)}</td><td>${num(P.sc)}</td><td>${num(P.mc+P.sc)}</td></tr></tfoot></table><div class="mu">প্রতিদিনের জনপ্রতি খরচ × যত দিন খেয়েছেন। অতিথি ও অতিরিক্ত খাবারের খরচ এখানে ধরা হয়নি।</div></div>`:''}
  <div class="card"><h3>টাকা-পয়সার হিসাব</h3><div class="row"><span>নগদ খরচ (বাকি পরিশোধসহ)</span><b>${tk(R.cash)}</b></div><div class="row"><span>ব্যাংক থেকে খরচ</span><b>${tk(R.bank)}</b></div><div class="row"><span>এই সময়ে নতুন বাকি</span><b>${tk(R.newDue)}</b></div></div>
  <div class="card"><h3>পণ্য অনুযায়ী খরচ</h3>${Object.entries(R.items).sort((a,b)=>b[1]-a[1]).map(([k,v])=>`<div class="row"><span>${esc(k)}</span><b>${tk(v)}</b></div>`).join('')||'<div class="mu">কোনো খরচ নেই</div>'}</div>
  <div class="btns noprint"><button class="btn" onclick="print()">📄 PDF করুন</button><button class="btn" onclick="xlsx()">📗 Excel ডাউনলোড</button></div>
  <div class="mu noprint" style="margin-top:6px">PDF: প্রিন্ট পাতায় “Save as PDF” (PDF হিসেবে সংরক্ষণ) বেছে নিন।</div>`;
}

/* ===== Excel (.xlsx) – নিজস্ব কোড, কোনো বাইরের লাইব্রেরি নেই ===== */
//XLSX-START
function crc32(b){let t=crc32.t;if(!t){t=crc32.t=[];for(let n=0;n<256;n++){let c=n;for(let k=0;k<8;k++)c=c&1?0xEDB88320^(c>>>1):c>>>1;t[n]=c>>>0}}
  let r=-1;for(let i=0;i<b.length;i++)r=t[(r^b[i])&255]^(r>>>8);return(r^-1)>>>0}
function zipFiles(files){const e=new TextEncoder(),parts=[],cen=[];let off=0,cs=0;
  for(const[n,s]of files){const nb=e.encode(n),d=e.encode(s),c=crc32(d);
    const h=new DataView(new ArrayBuffer(30));h.setUint32(0,0x04034b50,true);h.setUint16(4,20,true);h.setUint16(6,0x0800,true);h.setUint16(12,0x21,true);
    h.setUint32(14,c,true);h.setUint32(18,d.length,true);h.setUint32(22,d.length,true);h.setUint16(26,nb.length,true);
    parts.push(h,nb,d);
    const g=new DataView(new ArrayBuffer(46));g.setUint32(0,0x02014b50,true);g.setUint16(4,20,true);g.setUint16(6,20,true);g.setUint16(8,0x0800,true);g.setUint16(14,0x21,true);
    g.setUint32(16,c,true);g.setUint32(20,d.length,true);g.setUint32(24,d.length,true);g.setUint16(28,nb.length,true);g.setUint32(42,off,true);
    cen.push(g,nb);off+=30+nb.length+d.length;cs+=46+nb.length}
  const z=new DataView(new ArrayBuffer(22));z.setUint32(0,0x06054b50,true);z.setUint16(8,files.length,true);z.setUint16(10,files.length,true);z.setUint32(12,cs,true);z.setUint32(16,off,true);
  return new Blob([...parts,...cen,z],{type:'application/vnd.openxmlformats-officedocument.spreadsheetml.sheet'})}
const xe=s=>String(s).replace(/[&<>]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;'}[c]));
function sheetXml(rows){return '<?xml version="1.0" encoding="UTF-8"?><worksheet xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main"><sheetData>'+
  rows.map((r,i)=>'<row r="'+(i+1)+'">'+r.map((v,j)=>{const ref=String.fromCharCode(65+j)+(i+1);return typeof v==='number'?'<c r="'+ref+'"><v>'+v+'</v></c>':'<c r="'+ref+'" t="inlineStr"><is><t>'+xe(v)+'</t></is></c>'}).join('')+'</row>').join('')+'</sheetData></worksheet>'}
function buildXlsx(sheets){const H='<?xml version="1.0" encoding="UTF-8"?>';
  return zipFiles([
   ['[Content_Types].xml',H+'<Types xmlns="http://schemas.openxmlformats.org/package/2006/content-types"><Default Extension="rels" ContentType="application/vnd.openxmlformats-package.relationships+xml"/><Default Extension="xml" ContentType="application/xml"/><Override PartName="/xl/workbook.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.sheet.main+xml"/>'+sheets.map((s,i)=>'<Override PartName="/xl/worksheets/sheet'+(i+1)+'.xml" ContentType="application/vnd.openxmlformats-officedocument.spreadsheetml.worksheet+xml"/>').join('')+'</Types>'],
   ['_rels/.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships"><Relationship Id="rId1" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/officeDocument" Target="xl/workbook.xml"/></Relationships>'],
   ['xl/workbook.xml',H+'<workbook xmlns="http://schemas.openxmlformats.org/spreadsheetml/2006/main" xmlns:r="http://schemas.openxmlformats.org/officeDocument/2006/relationships"><sheets>'+sheets.map((s,i)=>'<sheet name="'+xe(s[0])+'" sheetId="'+(i+1)+'" r:id="rId'+(i+1)+'"/>').join('')+'</sheets></workbook>'],
   ['xl/_rels/workbook.xml.rels',H+'<Relationships xmlns="http://schemas.openxmlformats.org/package/2006/relationships">'+sheets.map((s,i)=>'<Relationship Id="rId'+(i+1)+'" Type="http://schemas.openxmlformats.org/officeDocument/2006/relationships/worksheet" Target="worksheets/sheet'+(i+1)+'.xml"/>').join('')+'</Relationships>'],
   ...sheets.map((s,i)=>['xl/worksheets/sheet'+(i+1)+'.xml',sheetXml(s[1])])])}
//XLSX-END
function saveBlob(b,name){const a=document.createElement('a');a.href=URL.createObjectURL(b);a.download=name;document.body.appendChild(a);a.click();setTimeout(()=>{URL.revokeObjectURL(a.href);a.remove()},1500)}
function xlsx(){
  const R=repData(),r2=n=>Math.round(n*100)/100,T=R.T;
  const s1=[['তারিখ','বাজার','অন্যান্য','মোট খাবার খরচ','নাস্তা','খাবার সংখ্যা','জনপ্রতি খাবার','জনপ্রতি নাস্তা'],...R.use.map(r=>[fd(r.d),r.b,r.o,r.t,r.s,r.n,r2(r.h),r2(r.sh)]),['মোট',T.b,T.o,T.t,T.s,T.n,r2(T.n?T.t/T.n:0),r2(T.n?T.s/T.n:0)]];
  const s2=[['তারিখ','ধরন','পণ্য/খাত','পরিমাণ','একক','একক দাম','মোট','দোকান','বাজার করেছেন','টাকা দেওয়া','বিবরণ'],...R.ex.sort((a,b)=>a.date.localeCompare(b.date)).map(x=>[fd(x.date),KL[x.kind],x.item,x.qty,x.unit,x.price,x.total,x.shop,x.buyer,PAY[x.pay],x.note])];
  const s3=[['কর্মচারী','খেয়েছেন (দিন)','ছুটি (দিন)','খাবারের ভাগ','নাস্তার ভাগ','মোট'],...R.ps.map(p=>[p.name,p.dn,p.lv,r2(p.mc),r2(p.sc),r2(p.mc+p.sc)])];
  saveBlob(buildXlsx([['দিন অনুযায়ী হিসাব',s1],['খরচের তালিকা',s2],['কর্মচারী অনুযায়ী',s3]]),'hamida-hisab-'+S.rd.slice(0,7)+'.xlsx');toast('Excel ফাইল তৈরি হয়েছে');
}

/* ===== কারখানা: স্থির খরচ ও বেতন ===== */
const sa=a=>a.reduce((t,x)=>t+(+x.amount||0),0);
const mlabel=m=>MON[+m.slice(5,7)-1]+' '+bnd(m.slice(0,4));
const mInp=()=>`<input type="month" value="${S.fm}" onchange="S.fm=this.value||today().slice(0,7);render()">`;
function salRows(m){return D.staff.filter(s=>!s.off||D.sal.some(x=>x.sid===s.id&&x.date.slice(0,7)===m)).map(s=>{const salary=+s.salary||0,adv=sa(D.sal.filter(x=>x.sid===s.id&&x.type==='adv'&&x.date.slice(0,7)===m)),pd=sa(D.sal.filter(x=>x.sid===s.id&&x.type==='pay'&&x.date.slice(0,7)===m));return{s,salary,adv,pd,due:salary-adv-pd}})}
function facData(){const m=S.fm,rows=dates('month',m+'-01').map(dayRow),food=rows.reduce((a,r)=>a+r.t,0),snack=rows.reduce((a,r)=>a+r.s,0);
  const F=D.fx.filter(x=>x.month===m),fxT=sa(F),fxDue=F.reduce((a,x)=>a+x.amount-x.paid,0),SR=salRows(m),salT=SR.reduce((a,x)=>a+x.salary,0);
  return{m,food,snack,F,fxT,fxDue,SR,salT,total:food+snack+fxT+salT}}
function fx(){
  const d=facData();
  return `<div class="noprint" style="margin-bottom:10px">${mInp()}</div>
  <div class="ph"><h2 style="margin:0">হামিদা লেদার – কারখানার মাসিক হিসাব</h2><div>${mlabel(d.m)}</div></div>
  <div class="card big"><div class="k">${mlabel(d.m)} মাসের মোট কারখানার খরচ</div><div class="v">${tk(d.total)}</div></div>
  <div class="card"><div class="row"><span>🍛 খাবার (বাজার ও রান্না)</span><b>${tk(d.food)}</b></div><div class="row"><span>☕ নাস্তা</span><b>${tk(d.snack)}</b></div>
  <div class="row"><span>🏭 কারখানার খরচ (ভাড়া ইত্যাদি)</span><b>${tk(d.fxT)}</b></div><div class="row"><span>👷 কর্মচারীদের বেতন</span><b>${tk(d.salT)}</b></div></div>
  <button class="btn noprint" onclick="fxForm()">＋ রুম ভাড়া / অন্য খরচ</button>
  <div class="card" style="margin-top:10px"><h3>কারখানার খরচের তালিকা</h3>${d.F.length?d.F.map(x=>`<div class="row"><div style="flex:1"><b>${esc(x.cat)}</b>${x.amount-x.paid>0?'<span class="tag due">বাকি</span>':''}<small>দেওয়া ${tk(x.paid)}${x.amount-x.paid>0?' · বাকি '+tk(x.amount-x.paid):''}${x.note?'<br>'+esc(x.note):''}</small>
  <span class="noprint"><button class="lk" onclick="fxForm('${x.id}')">সম্পাদনা</button><button class="lk" style="color:var(--rd)" onclick="delFx('${x.id}')">মুছুন</button></span></div><b>${tk(x.amount)}</b></div>`).join('')+`<div class="row"><span>মোট বাকি</span><b style="color:${d.fxDue>0?'var(--rd)':'var(--g)'}">${tk(d.fxDue)}</b></div>`:'<div class="mu">এই মাসে কোনো খরচ যোগ করা হয়নি</div>'}</div>
  <div class="btns noprint"><button class="btn" onclick="print()">📄 PDF করুন</button><button class="btn" onclick="fxXlsx()">📗 Excel ডাউনলোড</button></div>`;
}
function fxForm(id){const e=id?D.fx.find(x=>x.id===id):null;
  sheetOpen(`<h3>${e?'খরচ সম্পাদনা':'কারখানার খরচ'}</h3>${fld('কোন মাসের?',`<input type="month" id="x_m" value="${e?e.month:S.fm}">`)}
  ${fld('খাত',`<input id="x_c" value="${esc(e?.cat)}" placeholder="যেমন: রুম ভাড়া" autocomplete="off">`)}${chips('x_c',[...D.fx.map(x=>x.cat).reverse(),'রুম ভাড়া'],8)}
  ${fld('মোট টাকা (৳)',`<input id="x_a" type="number" inputmode="decimal" step="any" value="${e?e.amount:''}" style="font-size:20px;font-weight:700">`)}
  ${fld('এ পর্যন্ত দেওয়া হয়েছে (৳)',`<input id="x_p" type="number" inputmode="decimal" step="any" value="${e?e.paid:''}" placeholder="পুরোটা দিলে ফাঁকা রাখুন">`)}<div class="mu">কিছু বাকি থাকলে যা দিয়েছেন তা লিখুন (কিছুই না দিলে ০)।</div>
  ${fld('বিবরণ (ঐচ্ছিক)',`<input id="x_n" value="${esc(e?.note)}">`)}<button class="btn" id="sv" onclick="saveFx('${id||''}')">সংরক্ষণ করুন</button>`)}
async function saveFx(id){const b=$('#sv');if(b.disabled)return;const g=i=>$('#'+i).value.trim();
  const amount=+g('x_a')||0,o={id:id||uid(),month:g('x_m'),cat:g('x_c'),amount,paid:g('x_p')===''?amount:(+g('x_p')||0),note:g('x_n')};
  if(!o.month||!o.cat||!(amount>0)){toast('খাত ও টাকা দিন');return}
  if(o.paid>amount){toast('দেওয়া টাকা মোটের বেশি হতে পারে না');return}
  b.disabled=true;await dbPut('fx',o);const i=D.fx.findIndex(x=>x.id===o.id);i<0?D.fx.push(o):D.fx[i]=o;S.fm=o.month;closeSheet();render();toast('সংরক্ষিত হয়েছে ✔')}
async function delFx(id){if(!confirm('এই খরচ মুছে ফেলবেন?'))return;await dbDel('fx',id);D.fx=D.fx.filter(x=>x.id!==id);render()}
function sal(){
  const SR=salRows(S.fm),T=SR.reduce((a,r)=>({s:a.s+r.salary,a:a.a+r.adv,p:a.p+r.pd,d:a.d+r.due}),{s:0,a:0,p:0,d:0});
  return `<div class="noprint" style="margin-bottom:10px">${mInp()}</div>
  <div class="ph"><h2 style="margin:0">হামিদা লেদার – বেতনের হিসাব</h2><div>${mlabel(S.fm)}</div></div>
  <div class="card big"><div class="k">${mlabel(S.fm)} · মোট বাকি বেতন</div><div class="v">${tk(T.d)}</div></div>
  <div class="card"><div class="row"><span>মোট মাসিক বেতন</span><b>${tk(T.s)}</b></div><div class="row"><span>মোট অগ্রিম</span><b>${tk(T.a)}</b></div><div class="row"><span>মোট বেতন পরিশোধ</span><b>${tk(T.p)}</b></div></div>
  <div class="card noprint"><h3>কর্মচারীদের তালিকা</h3><div class="mu">নামের উপর চাপ দিলে বেতন, অগ্রিম ও বাকির হিসাব খুলবে</div>
  ${SR.map(r=>`<div class="row nm" onclick="empView('${r.s.id}')"><b style="font-size:16px">${esc(r.s.name)}</b><span style="color:${r.due>0?'var(--rd)':'var(--g)'}">${r.salary?tk(r.due):'বেতন ঠিক করুন'} ›</span></div>`).join('')||'<div class="mu" style="margin-top:8px">নিচের বাটন থেকে কর্মচারী যোগ করুন</div>'}</div>
  <div class="ph"><table><thead><tr><th>নাম</th><th>বেতন</th><th>অগ্রিম</th><th>পরিশোধ</th><th>বাকি</th></tr></thead><tbody>${SR.map(r=>`<tr><td>${esc(r.s.name)}</td><td>${num(r.salary)}</td><td>${num(r.adv)}</td><td>${num(r.pd)}</td><td>${num(r.due)}</td></tr>`).join('')}</tbody></table></div>
  <button class="btn s noprint" onclick="empForm()">＋ কর্মচারী যোগ করুন</button>
  <div class="btns noprint"><button class="btn" onclick="print()">📄 PDF করুন</button><button class="btn" onclick="fxXlsx()">📗 Excel ডাউনলোড</button></div>`;
}
function empView(sid){
  const r=salRows(S.fm).find(x=>x.s.id===sid);if(!r)return;
  const es=D.sal.filter(x=>x.sid===sid&&x.date.slice(0,7)===S.fm).sort((a,b)=>b.date.localeCompare(a.date));
  sheetOpen(`<h3>${esc(r.s.name)}</h3><div class="mu">${mlabel(S.fm)}</div>
  <div class="card" style="margin-top:8px"><div class="row"><span>মাসিক বেতন</span><b>${r.salary?tk(r.salary):'ঠিক করা হয়নি'}</b></div><div class="row"><span>অগ্রিম নিয়েছেন</span><b>${tk(r.adv)}</b></div><div class="row"><span>বেতন নিয়েছেন</span><b>${tk(r.pd)}</b></div>
  <div class="row"><span><b>${r.due<0?'বেশি নেওয়া হয়েছে':'বাকি আছে'}</b></span><b style="color:${r.due>0?'var(--rd)':'var(--g)'}">${tk(Math.abs(r.due))}</b></div></div>
  <div class="btns"><button class="btn s" onclick="salForm('${sid}','adv')">অগ্রিম দিন</button><button class="btn" onclick="salForm('${sid}','pay')">বেতন দিন</button></div>
  <button class="btn s" onclick="empForm('${sid}')">বেতন ঠিক করুন</button>
  <h3 style="margin-top:16px">এই মাসের লেনদেন</h3>${es.length?es.map(x=>`<div class="row"><div><span class="tag ${x.type==='adv'?'due':''}">${x.type==='adv'?'অগ্রিম':'বেতন'}</span><small>${fd(x.date)}${x.note?' · '+esc(x.note):''}</small></div><div><b>${tk(x.amount)}</b><button class="lk" style="color:var(--rd)" onclick="delSal('${x.id}')">মুছুন</button></div></div>`).join(''):'<div class="mu">কোনো লেনদেন নেই</div>'}`);
}
function empForm(id){const e=id?D.staff.find(s=>s.id===id):null;
  sheetOpen(`<h3>${e?'বেতন ঠিক করুন':'নতুন কর্মচারী'}</h3>${fld('নাম',`<input id="e_n" value="${esc(e?.name)}">`)}${fld('মাসিক বেতন (৳)',`<input id="e_s" type="number" inputmode="decimal" value="${e&&e.salary?e.salary:''}" style="font-size:20px;font-weight:700">`)}
  <div class="mu">বেতনের পরিবর্তন সব মাসের হিসাবে প্রযোজ্য হবে।</div><button class="btn" id="sv" onclick="saveEmp('${id||''}')">সংরক্ষণ করুন</button>`)}
async function saveEmp(id){const n=$('#e_n').value.trim(),sl=+$('#e_s').value||0;if(!n){toast('নাম দিন');return}
  let s=id?D.staff.find(x=>x.id===id):null;if(!s){if(D.staff.some(x=>!x.off&&x.name===n)){toast('এই নাম আগেই আছে');return}s={id:uid(),name:n};D.staff.push(s)}s.name=n;s.salary=sl;await dbPut('staff',s);render();if(id)empView(s.id);else closeSheet();toast('সংরক্ষিত ✔')}
function salForm(sid,type){const L=act(),dt=today().slice(0,7)===S.fm?today():S.fm+'-01';
  sheetOpen(`<h3>${type==='adv'?'অগ্রিম দিন':'বেতন পরিশোধ'}</h3>${fld('কর্মচারী',`<select id="y_s">${L.map(s=>`<option value="${s.id}" ${s.id===sid?'selected':''}>${esc(s.name)}</option>`).join('')}</select>`)}
  ${fld('তারিখ',`<input type="date" id="y_d" value="${dt}">`)}${fld('টাকা (৳)',`<input id="y_a" type="number" inputmode="decimal" step="any" style="font-size:20px;font-weight:700">`)}${fld('বিবরণ (ঐচ্ছিক)',`<input id="y_n">`)}
  <button class="btn" id="sv" onclick="saveSal('${type}')">সংরক্ষণ করুন</button>`)}
async function saveSal(type){const b=$('#sv');if(b.disabled)return;const o={id:uid(),sid:$('#y_s').value,type,date:$('#y_d').value,amount:+$('#y_a').value||0,note:$('#y_n').value.trim()};
  if(!o.sid||!o.date||!(o.amount>0)){toast('তারিখ ও টাকা দিন');return}
  b.disabled=true;await dbPut('sal',o);D.sal.push(o);S.fm=o.date.slice(0,7);render();empView(o.sid);toast('সংরক্ষিত হয়েছে ✔')}
async function delSal(id){if(!confirm('এই লেনদেন মুছে ফেলবেন?'))return;const sid=(D.sal.find(x=>x.id===id)||{}).sid;await dbDel('sal',id);D.sal=D.sal.filter(x=>x.id!==id);render();if(sid)empView(sid)}
function fxXlsx(){
  const d=facData(),r2=n=>Math.round(n*100)/100,nm=id=>(D.staff.find(s=>s.id===id)||{}).name||'';
  const s1=[['বিষয়','টাকা'],['খাবার (বাজার ও রান্না)',r2(d.food)],['নাস্তা',r2(d.snack)],...d.F.map(x=>[x.cat,x.amount]),['কর্মচারীদের বেতন',d.salT],['মোট',r2(d.total)]];
  const s2=[['কর্মচারী','মাসিক বেতন','অগ্রিম','বেতন পরিশোধ','বাকি'],...d.SR.map(r=>[r.s.name,r.salary,r.adv,r.pd,r.due])];
  const s3=[['খাত','মোট','দেওয়া হয়েছে','বাকি'],...d.F.map(x=>[x.cat,x.amount,x.paid,x.amount-x.paid])];
  const s4=[['তারিখ','কর্মচারী','ধরন','টাকা','বিবরণ'],...D.sal.filter(x=>x.date.slice(0,7)===d.m).sort((a,b)=>a.date.localeCompare(b.date)).map(x=>[fd(x.date),nm(x.sid),x.type==='adv'?'অগ্রিম':'বেতন',x.amount,x.note])];
  saveBlob(buildXlsx([['মাসিক সারাংশ',s1],['বেতন',s2],['কারখানার খরচ',s3],['বেতন লেনদেন',s4]]),'hamida-karkhana-'+d.m+'.xlsx');toast('Excel ফাইল তৈরি হয়েছে');
}

/* ===== সেটিং, ব্যাকআপ, PIN ===== */
function set(){
  const lb=D.kv.lastBackup;
  return `<div class="card"><h3>💾 ব্যাকআপ</h3><div class="mu">শেষ ব্যাকআপ: ${lb?fd(lb):'এখনো নেওয়া হয়নি'}<br>সপ্তাহে অন্তত একবার ব্যাকআপ নিয়ে ফাইলটি WhatsApp, Google Drive বা কম্পিউটারে রাখুন।</div>
  <button class="btn" onclick="backup(true)">ব্যাকআপ নিন ও শেয়ার করুন</button><button class="btn s" onclick="backup(false)">শুধু ফাইল ডাউনলোড (JSON)</button>
  <label>ব্যাকআপ থেকে ফিরিয়ে আনুন (Restore)</label><input type="file" accept=".json,.txt,application/json,text/plain" onchange="restore(this)"></div>
  <div class="card"><h3>🔒 PIN নিরাপত্তা</h3><div class="mu">${D.kv.pin?'PIN চালু আছে।':'PIN দিলে অ্যাপ খুলতে পিন লাগবে।'}</div>
  <button class="btn s" onclick="pinForm()">${D.kv.pin?'PIN বদলান / বন্ধ করুন':'PIN চালু করুন'}</button></div>
  <div class="card"><h3>ℹ️ তথ্য</h3><div class="mu">এন্ট্রি: ${bnd(D.exp.length)} টি · কর্মচারী: ${bnd(act().length)} জন<br>সব তথ্য শুধু এই ফোনেই থাকে, ইন্টারনেট লাগে না। Chrome-এর “Clear data” করলে তথ্য মুছে যাবে, তাই ব্যাকআপ রাখুন।</div></div>`;
}
async function backup(share){
  const data={app:'hamida-meal',v:2,at:new Date().toISOString(),staff:D.staff,meals:Object.values(D.meals),exp:D.exp,pay:D.pay,fx:D.fx,sal:D.sal};
  const json=JSON.stringify(data),name='hamida-backup-'+today()+'.json';let shared=false,fell=false;
  try{
    if(share&&navigator.share&&navigator.canShare){
      const tf=new File([json],'hamida-backup-'+today()+'.txt',{type:'text/plain'});
      if(navigator.canShare({files:[tf]})){try{await navigator.share({files:[tf],title:'হামিদা লেদার ব্যাকআপ'});shared=true}catch(e){if(e&&e.name==='AbortError')return;fell=true}}else fell=true;
    }
    if(!shared)saveBlob(new File([json],name,{type:'application/json'}),name);
    await setKV('lastBackup',today());toast(fell?'শেয়ার হয়নি, ফাইল ডাউনলোড হয়েছে ✔':'ব্যাকআপ নেওয়া হয়েছে ✔');render();
  }catch(e){toast('ব্যাকআপ নেওয়া যায়নি')}
}
function restore(inp){
  const f=inp.files[0];if(!f)return;const r=new FileReader();
  r.onload=async()=>{try{
    const d=JSON.parse(r.result);if(d.app!=='hamida-meal'||!Array.isArray(d.exp)||!Array.isArray(d.staff)||!Array.isArray(d.meals)||!Array.isArray(d.pay))throw 0;
    if(!confirm('সতর্কতা: এখনকার সব তথ্য মুছে ব্যাকআপের তথ্য বসবে ('+bnd(d.exp.length)+' টি খরচ এন্ট্রি)। এগিয়ে যাবেন?'))return;
    for(const s of['staff','meals','exp','pay','fx','sal'])await dbClear(s);
    for(const x of d.staff)await dbPut('staff',x);for(const x of d.meals)await dbPut('meals',x);for(const x of d.exp)await dbPut('exp',x);for(const x of d.pay)await dbPut('pay',x);for(const x of d.fx||[])await dbPut('fx',x);for(const x of d.sal||[])await dbPut('sal',x);
    await load();render();toast('তথ্য ফিরে এসেছে ✔');
  }catch(e){toast('এটি সঠিক ব্যাকআপ ফাইল নয়')}};
  r.readAsText(f);inp.value='';
}
const hashPin=async p=>[...new Uint8Array(await crypto.subtle.digest('SHA-256',new TextEncoder().encode('hl:'+p)))].map(x=>x.toString(16).padStart(2,'0')).join('');
function pinForm(){
  sheetOpen(`<h3>PIN নিরাপত্তা</h3>${D.kv.pin?fld('বর্তমান PIN',`<input id="pn0" type="password" inputmode="numeric">`):''}
  ${fld('নতুন PIN (৪–৬ সংখ্যা)',`<input id="pn1" type="password" inputmode="numeric" maxlength="6">`)}
  <button class="btn" onclick="savePin(false)">সংরক্ষণ করুন</button>${D.kv.pin?'<button class="btn r" onclick="savePin(true)">PIN বন্ধ করুন</button>':''}`);
}
async function savePin(off){
  if(D.kv.pin&&await hashPin($('#pn0').value)!==D.kv.pin){toast('বর্তমান PIN ভুল');return}
  if(off){await dbDel('kv','pin');delete D.kv.pin}
  else{const p=$('#pn1').value;if(!/^\d{4,6}$/.test(p)){toast('৪ থেকে ৬ সংখ্যার PIN দিন');return}await setKV('pin',await hashPin(p))}
  closeSheet();render();toast('সম্পন্ন ✔');
}
function lock(){
  const L=$('#lock');L.classList.add('on');
  L.innerHTML=`<div class="box"><h3>🔒 হামিদা লেদার</h3><input id="lp" type="password" inputmode="numeric" maxlength="6" placeholder="PIN দিন" style="text-align:center"><button class="btn" id="lb">খুলুন</button></div>`;
  const t=async()=>{if(await hashPin($('#lp').value)===D.kv.pin){L.classList.remove('on');L.innerHTML='';render()}else{toast('PIN ভুল');$('#lp').value=''}};
  $('#lb').onclick=t;$('#lp').onkeydown=e=>{if(e.key==='Enter')t()};
}

/* ===== চালু ===== */
(async()=>{
  try{await openDB();await load();navigator.storage&&navigator.storage.persist&&navigator.storage.persist()}
  catch(e){document.body.innerHTML='<p style="padding:20px">ডেটাবেস চালু করা যায়নি। Incognito ছাড়া Chrome-এ খুলুন।</p>';return}
  if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js').catch(()=>{});
  D.kv.pin?lock():render();
})();
