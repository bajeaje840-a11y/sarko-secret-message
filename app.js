const $ = id => document.getElementById(id);
let mode = 'enc';
let lang = localStorage.lang || 'bn';
document.documentElement.dataset.theme = localStorage.theme || 'dark';

const enc = new TextEncoder();
const dec = new TextDecoder();

/* ---------- key ---------- */
async function deriveKey(pw, salt) {
  const base = await crypto.subtle.importKey('raw', enc.encode(pw), 'PBKDF2', false, ['deriveKey']);
  return crypto.subtle.deriveKey(
    { name: 'PBKDF2', salt, iterations: 150000, hash: 'SHA-256' },
    base, { name: 'AES-GCM', length: 256 }, false, ['encrypt', 'decrypt']);
}

/* ---------- beautiful numeric code ----------
   Payload bytes are packed two at a time into one 5-digit number
   (10000–75535), comma separated, six numbers per line — like the
   video. First number 88888 marks the format, second number holds
   the exact byte length so padding never confuses decryption.   */
const MARK = 88888, PER_LINE = 6;

function bytesToNumbers(bytes) {
  const nums = [MARK, bytes.length + 10000];
  for (let i = 0; i < bytes.length; i += 2) {
    const hi = bytes[i], lo = i + 1 < bytes.length ? bytes[i + 1] : 0;
    nums.push(hi * 256 + lo + 10000);
  }
  const lines = [];
  for (let i = 0; i < nums.length; i += PER_LINE) {
    lines.push(nums.slice(i, i + PER_LINE).join(', '));
  }
  return lines.join(',\n');
}

function numbersToBytes(text) {
  const tokens = text.match(/\d+/g);
  if (!tokens || tokens.length < 3) throw new Error('bad-code');
  const nums = tokens.map(Number);
  if (nums[0] !== MARK) throw new Error('bad-code');
  const len = nums[1] - 10000;
  const body = nums.slice(2);
  if (len < 45 || body.length !== Math.ceil(len / 2)) throw new Error('bad-code');
  const bytes = new Uint8Array(len);
  body.forEach((n, i) => {
    const v = n - 10000;
    if (v < 0 || v > 65535) throw new Error('bad-code');
    bytes[i * 2] = v >> 8;
    if (i * 2 + 1 < len) bytes[i * 2 + 1] = v & 255;
  });
  return bytes;
}

/* ---------- old SARKO1. format (still readable) ---------- */
function oldCodeToBytes(code) {
  const raw = code.trim().replace(/^SARKO1\./, '').replace(/\s+/g, '');
  const bin = atob(raw);
  return Uint8Array.from(bin, c => c.charCodeAt(0));
}

/* ---------- encrypt / decrypt ---------- */
async function encrypt(text, pw) {
  const salt = crypto.getRandomValues(new Uint8Array(16));
  const iv = crypto.getRandomValues(new Uint8Array(12));
  const ct = new Uint8Array(await crypto.subtle.encrypt(
    { name: 'AES-GCM', iv }, await deriveKey(pw, salt), enc.encode(text)));
  const all = new Uint8Array(28 + ct.length);
  all.set(salt); all.set(iv, 16); all.set(ct, 28);
  return bytesToNumbers(all);
}

async function decrypt(code, pw) {
  const trimmed = code.trim();
  const all = /^SARKO1\./.test(trimmed) ? oldCodeToBytes(trimmed) : numbersToBytes(trimmed);
  if (all.length < 45) throw new Error('bad-code');
  const pt = await crypto.subtle.decrypt(
    { name: 'AES-GCM', iv: all.slice(16, 28) },
    await deriveKey(pw, all.slice(0, 16)),
    all.slice(28));
  return dec.decode(pt);
}

/* ---------- white code rain (no green) ---------- */
(function rain() {
  const cv = $('rain'), ctx = cv.getContext('2d');
  const glyphs = '0123456789<>/\\{}[]();:=+*#@$%abcdef';
  let cols = [], W, H;
  const FS = 14;
  function resize() {
    W = cv.width = innerWidth; H = cv.height = innerHeight;
    cols = Array.from({ length: Math.ceil(W / (FS + 6)) },
      () => ({ y: Math.random() * -H, s: 0.6 + Math.random() * 1.5 }));
  }
  resize(); addEventListener('resize', resize);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let last = 0;
  function frame(t) {
    requestAnimationFrame(frame);
    if (t - last < 50) return;               // ~20fps, gentle
    last = t;
    const light = document.documentElement.dataset.theme === 'light';
    ctx.fillStyle = light ? 'rgba(236,236,236,0.16)' : 'rgba(0,0,0,0.16)';
    ctx.fillRect(0, 0, W, H);
    ctx.font = FS + 'px ui-monospace, Menlo, Consolas, monospace';
    cols.forEach((c, i) => {
      const ch = glyphs[(Math.random() * glyphs.length) | 0];
      const head = Math.random() < 0.12;
      ctx.fillStyle = light
        ? (head ? 'rgba(0,0,0,0.85)' : 'rgba(0,0,0,0.38)')
        : (head ? 'rgba(255,255,255,0.95)' : 'rgba(255,255,255,0.42)');
      ctx.fillText(ch, i * (FS + 6) + 4, c.y);
      c.y += FS * c.s;
      if (c.y > H + 40 && Math.random() > 0.975) c.y = Math.random() * -160;
    });
  }
  if (!reduced) requestAnimationFrame(frame);
  else { ctx.fillStyle = '#000'; ctx.fillRect(0, 0, W, H); }
})();

/* ---------- UI ---------- */
const T = {
  bn: { msg: 'মেসেজ', code: 'গোপন কোড', enc: 'এনক্রিপ্ট করো', dec: 'ডিক্রিপ্ট করো',
        phEnc: 'এখানে লেখো… বাংলা / English / যেকোনো ভাষা',
        phDec: 'সংখ্যার কোডটা এখানে বসাও…\nযেমন: 88888, 10061, 24317, …',
        needText: 'আগে মেসেজ / কোড লেখো।', needPw: 'পাসওয়ার্ড দাও।',
        fail: 'খোলা গেল না — পাসওয়ার্ড বা কোড ভুল আছে।',
        copied: 'কপি হয়ে গেছে ✅', pasteFail: 'পেস্ট করা গেল না, হাতে বসাও' },
  en: { msg: 'Message', code: 'Secret code', enc: 'Encrypt', dec: 'Decrypt',
        phEnc: 'Type here… Bangla / English / any language',
        phDec: 'Paste the number code here…\ne.g. 88888, 10061, 24317, …',
        needText: 'Write a message / code first.', needPw: 'Enter a password.',
        fail: 'Could not open — wrong password or code.',
        copied: 'Copied ✅', pasteFail: 'Paste blocked — paste manually' }
};

function setMode(m) {
  mode = m;
  $('tabEnc').classList.toggle('active', m === 'enc');
  $('tabDec').classList.toggle('active', m === 'dec');
  $('go').innerHTML = (m === 'enc' ? '🔒 ' : '🔓 ') + '<span>' + T[lang][m] + '</span>';
  $('inputLabel').textContent = m === 'enc' ? T[lang].msg : T[lang].code;
  $('input').placeholder = m === 'enc' ? T[lang].phEnc : T[lang].phDec;
  $('input').classList.toggle('numeric', m === 'dec');
  $('error').textContent = '';
}
function setLang(l) {
  lang = l; localStorage.lang = l; document.documentElement.lang = l;
  $('lang').textContent = l === 'bn' ? 'EN' : 'বাংলা';
  document.querySelectorAll('[data-bn]').forEach(e => e.textContent = e.dataset[l]);
  setMode(mode);
}
function toast(m) {
  const t = $('toast'); t.textContent = m; t.classList.add('show');
  clearTimeout(toast._t); toast._t = setTimeout(() => t.classList.remove('show'), 2200);
}

$('tabEnc').onclick = () => setMode('enc');
$('tabDec').onclick = () => setMode('dec');
$('lang').onclick = () => setLang(lang === 'bn' ? 'en' : 'bn');
$('theme').onclick = () => {
  const t = document.documentElement.dataset.theme === 'dark' ? 'light' : 'dark';
  document.documentElement.dataset.theme = t; localStorage.theme = t;
  $('theme').textContent = t === 'dark' ? '☀' : '🌙';
};
if (document.documentElement.dataset.theme === 'light') $('theme').textContent = '🌙';

$('input').oninput = e => $('count').textContent = [...e.target.value].length;
$('clear').onclick = () => { $('input').value = ''; $('count').textContent = 0; $('input').focus(); };
$('paste').onclick = async () => {
  try {
    $('input').value = await navigator.clipboard.readText();
    $('input').dispatchEvent(new Event('input'));
  } catch { toast(T[lang].pasteFail); }
};
$('show').onclick = () => {
  const p = $('password');
  p.type = p.type === 'password' ? 'text' : 'password';
};
$('password').addEventListener('keydown', e => { if (e.key === 'Enter') $('go').click(); });

$('go').onclick = async () => {
  const text = $('input').value, pw = $('password').value;
  $('error').textContent = '';
  if (!text.trim()) { $('error').textContent = T[lang].needText; return; }
  if (!pw) { $('error').textContent = T[lang].needPw; return; }
  $('go').disabled = true;
  try {
    const out = mode === 'enc' ? await encrypt(text, pw) : await decrypt(text, pw);
    $('output').value = out;
    $('output').classList.toggle('numeric', mode === 'enc');
    $('output').rows = mode === 'enc' ? Math.min(10, Math.max(4, out.split('\n').length + 1)) : 5;
    $('outWrap').hidden = false;
    $('outWrap').scrollIntoView({ behavior: 'smooth', block: 'nearest' });
  } catch {
    $('error').textContent = T[lang].fail;
  }
  $('go').disabled = false;
};

$('copy').onclick = async () => {
  try { await navigator.clipboard.writeText($('output').value); }
  catch { $('output').select(); document.execCommand('copy'); }
  toast(T[lang].copied);
};
$('share').onclick = async () => {
  if (navigator.share) { try { await navigator.share({ text: $('output').value }); } catch {} }
  else $('copy').click();
};
$('swap').onclick = () => {
  $('input').value = $('output').value;
  $('input').dispatchEvent(new Event('input'));
  setMode(mode === 'enc' ? 'dec' : 'enc');
  window.scrollTo({ top: 0, behavior: 'smooth' });
};

setLang(lang);
