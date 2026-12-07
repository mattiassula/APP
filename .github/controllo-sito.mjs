// Controllo automatico del sito pubblicato (mscoaching-app.it), senza entrare con nessun account:
// pagine cliente e coach si aprono senza errori, i file del sito arrivano tutti, Supabase risponde.
// Uso: node .github/controllo-sito.mjs https://mscoaching-app.it
import { createRequire } from 'node:module';
const { chromium, devices } = createRequire(import.meta.url)('playwright');

const BASE = (process.argv[2] || 'https://mscoaching-app.it').replace(/\/$/, '');
const SUPABASE = 'https://nbgxsekmgyvblbyiklcn.supabase.co';
const CHIAVE = 'sb_publishable_fPcCJYjsa_Pl30NzB3k_tg_TwdC4zWp';   // chiave pubblica, la stessa che e' nel sito
const problemi = [];
const no = (t) => { problemi.push(t); console.log('NO  ' + t); };

async function pagina(browser, nome, url, opz) {
  const ctx = await browser.newContext(opz);
  const p = await ctx.newPage();
  p.on('pageerror', (e) => no(nome + ': errore della pagina: ' + e.message));
  p.on('response', (r) => {
    const u = r.url();
    if (u.startsWith(BASE) && r.status() >= 400) no(nome + ': ' + r.status() + ' su ' + u.slice(BASE.length));
  });
  try {
    const r = await p.goto(url, { waitUntil: 'load', timeout: 30000 });
    if (!r || r.status() >= 400) no(nome + ': la pagina risponde ' + (r && r.status()));
    await p.waitForSelector('#lc', { timeout: 20000 });
    await p.waitForTimeout(2500);
    console.log('ok  ' + nome);
  } catch (e) {
    no(nome + ': ' + String(e.message || e).split('\n')[0]);
  }
  await ctx.close();
}

const browser = await chromium.launch();
try {
  await pagina(browser, 'sito clienti (telefono)', BASE + '/', { ...devices['iPhone 13'] });
  await pagina(browser, 'area coach (computer)', BASE + '/coach/', { viewport: { width: 1366, height: 900 } });
} finally {
  await browser.close();
}

for (const f of ['/privacy.html', '/sw.js', '/manifest.webmanifest', '/coach/manifest.webmanifest']) {
  try {
    const r = await fetch(BASE + f);
    if (!r.ok) no(f + ' risponde ' + r.status); else console.log('ok  ' + f);
  } catch (e) { no(f + ': ' + e.message); }
}
try {
  const r = await fetch(SUPABASE + '/auth/v1/health', { headers: { apikey: CHIAVE } });
  if (!r.ok) no('Supabase risponde ' + r.status); else console.log('ok  Supabase');
} catch (e) { no('Supabase non raggiungibile: ' + e.message); }

console.log(problemi.length ? '\n' + problemi.length + ' problemi' : '\nTutto a posto');
if (problemi.length) process.exit(1);
