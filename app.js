const $=id=>document.getElementById(id);
let mode='enc',lang=localStorage.lang||'bn';
document.documentElement.dataset.theme=localStorage.theme||'dark';
const enc=new TextEncoder(),dec=new TextDecoder();
const b64=b=>btoa(String.fromCharCode(...new Uint8Array(b)));
const unb64=s=>Uint8Array.from(atob(s.trim()),c=>c.charCodeAt(0));
async function key(pw,salt){const base=await crypto.subtle.importKey('raw',enc.encode(pw),'PBKDF2',false,['deriveKey']);
 return crypto.subtle.deriveKey({name:'PBKDF2',salt,iterations:150000,hash:'SHA-256'},base,{name:'AES-GCM',length:256},false,['encrypt','decrypt'])}
async function encrypt(text,pw){const salt=crypto.getRandomValues(new Uint8Array(16)),iv=crypto.getRandomValues(new Uint8Array(12));
 const ct=await crypto.subtle.encrypt({name:'AES-GCM',iv},await key(pw,salt),enc.encode(text));
 const all=new Uint8Array(28+ct.byteLength);all.set(salt);all.set(iv,16);all.set(new Uint8Array(ct),28);
 return 'SARKO1.'+b64(all.buffer)}
async function decrypt(code,pw){const raw=code.trim().replace(/^SARKO1\./,'');const all=unb64(raw);
 if(all.length<45)throw 0;const pt=await crypto.subtle.decrypt({name:'AES-GCM',iv:all.slice(16,28)},await key(pw,all.slice(0,16)),all.slice(28));
 return dec.decode(pt)}
function setMode(m){mode=m;$('tabEnc').classList.toggle('active',m==='enc');$('tabDec').classList.toggle('active',m==='dec');
 $('go').innerHTML=(m==='enc'?'🔒 ':'🔓 ')+`<span>${m==='enc'?(lang==='bn'?'এনক্রিপ্ট করো':'Encrypt'):(lang==='bn'?'ডিক্রিপ্ট করো':'Decrypt')}</span>`;
 $('input').placeholder=m==='enc'?(lang==='bn'?'এখানে লেখো… বাংলা / English / যেকোনো ভাষা 😊':'Type here… Bangla / English / any language 😊'):(lang==='bn'?'এনক্রিপ্ট করা কোডটা এখানে বসাও…':'Paste the encrypted code here…');
 $('error').textContent=''}
function setLang(l){lang=l;localStorage.lang=l;document.documentElement.lang=l;$('lang').textContent=l==='bn'?'EN':'বাংলা';
 document.querySelectorAll('[data-bn]').forEach(e=>e.textContent=e.dataset[l]);setMode(mode)}
$('tabEnc').onclick=()=>setMode('enc');$('tabDec').onclick=()=>setMode('dec');
$('lang').onclick=()=>setLang(lang==='bn'?'en':'bn');
$('theme').onclick=()=>{const t=document.documentElement.dataset.theme==='dark'?'light':'dark';document.documentElement.dataset.theme=t;localStorage.theme=t;$('theme').textContent=t==='dark'?'☀️':'🌙'};
if(document.documentElement.dataset.theme==='light')$('theme').textContent='🌙';
$('input').oninput=e=>$('count').textContent=[...e.target.value].length;
$('clear').onclick=()=>{$('input').value='';$('count').textContent=0;$('input').focus()};
$('paste').onclick=async()=>{try{$('input').value=await navigator.clipboard.readText();$('input').dispatchEvent(new Event('input'))}catch{toast(lang==='bn'?'পেস্ট করা গেল না, হাতে বসাও':'Paste blocked — paste manually')}};
$('show').onclick=()=>{const p=$('password');p.type=p.type==='password'?'text':'password'};
function toast(m){const t=$('toast');t.textContent=m;t.classList.add('show');setTimeout(()=>t.classList.remove('show'),2200)}
$('go').onclick=async()=>{const text=$('input').value,pw=$('password').value;$('error').textContent='';
 if(!text.trim()){$('error').textContent=lang==='bn'?'আগে মেসেজ / কোড লেখো।':'Write a message / code first.';return}
 if(!pw){$('error').textContent=lang==='bn'?'পাসওয়ার্ড দাও।':'Enter a password.';return}
 $('go').disabled=true;
 try{$('output').value=mode==='enc'?await encrypt(text,pw):await decrypt(text,pw);$('outWrap').hidden=false;$('output').scrollIntoView({behavior:'smooth',block:'nearest'})}
 catch{$('error').textContent=lang==='bn'?'খোলা গেল না — পাসওয়ার্ড বা কোড ভুল আছে।':'Could not open — wrong password or code.'}
 $('go').disabled=false};
$('copy').onclick=async()=>{await navigator.clipboard.writeText($('output').value);toast(lang==='bn'?'কপি হয়ে গেছে ✅':'Copied ✅')};
$('share').onclick=async()=>{if(navigator.share)await navigator.share({text:$('output').value});else $('copy').click()};
$('swap').onclick=()=>{$('input').value=$('output').value;$('input').dispatchEvent(new Event('input'));setMode(mode==='enc'?'dec':'enc');window.scrollTo({top:0,behavior:'smooth'})};
setLang(lang);
