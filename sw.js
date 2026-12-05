/* =========================================================
   sw.js — service worker do PWA
   Estratégia:
   - Arquivos do sistema (HTML/CSS/JS/ícones): REDE PRIMEIRO, cache como
     reserva. Assim, com internet, sempre abre a versão mais nova
     (sem "cache preso"); sem internet, abre a última versão salva.
   - Fontes do Google: cache primeiro (não mudam).
   Ao publicar mudanças, AUMENTE a VERSAO abaixo: o app avisa
   "Nova versão disponível" e recarrega ao tocar em Atualizar.
   ========================================================= */
const VERSAO = 'v1';
const CACHE = `kenna-${VERSAO}`;
const ARQUIVOS = [
  './', './index.html', './manifest.webmanifest', './css/style.css',
  './js/utils.js', './js/store.js', './js/conectores.js', './js/app.js', './js/pwa.js',
  './js/pages/painel.js', './js/pages/agenda.js', './js/pages/clientes.js', './js/pages/caixa.js',
  './js/pages/produtos.js', './js/pages/servicos.js', './js/pages/profissionais.js',
  './js/pages/conversas.js', './js/pages/email.js', './js/pages/comunicacao.js', './js/pages/notas.js',
  './js/pages/whatsapp.js', './js/pages/config.js',
  './icons/icon-192.png', './icons/icon-512.png', './icons/apple-touch-icon.png', './icons/favicon-32.png',
];

self.addEventListener('install', (e) => {
  // cache: 'reload' ignora o cache HTTP do navegador ao baixar a nova versão
  e.waitUntil(caches.open(CACHE).then((c) => c.addAll(ARQUIVOS.map((u) => new Request(u, { cache: 'reload' })))));
});

self.addEventListener('activate', (e) => {
  e.waitUntil((async () => {
    const nomes = await caches.keys();
    await Promise.all(nomes.filter((n) => n.startsWith('kenna-') && n !== CACHE).map((n) => caches.delete(n)));
    await self.clients.claim();
  })());
});

// A página pede para ativar a nova versão (botão "Atualizar")
self.addEventListener('message', (e) => { if (e.data === 'ativar') self.skipWaiting(); });

self.addEventListener('fetch', (e) => {
  const req = e.request;
  if (req.method !== 'GET') return;
  const url = new URL(req.url);

  // Fontes: cache primeiro
  if (url.hostname === 'fonts.googleapis.com' || url.hostname === 'fonts.gstatic.com') {
    e.respondWith(caches.open(CACHE).then(async (c) => {
      const hit = await c.match(req);
      if (hit) return hit;
      const res = await fetch(req);
      if (res.ok || res.type === 'opaque') c.put(req, res.clone());
      return res;
    }));
    return;
  }
  if (url.origin !== location.origin) return; // outros sites: direto da rede

  // Arquivos do sistema: rede primeiro, cache como reserva (offline)
  e.respondWith((async () => {
    const c = await caches.open(CACHE);
    try {
      const res = await fetch(req, { cache: 'no-cache' });
      if (res.ok) c.put(req, res.clone());
      return res;
    } catch {
      return (await c.match(req, { ignoreSearch: true })) ||
        (req.mode === 'navigate' ? c.match('./index.html') : Response.error());
    }
  })());
});
