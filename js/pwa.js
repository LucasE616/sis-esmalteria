/* =========================================================
   pwa.js — instalação como app e atualização de versão
   - Registra o service worker (sw.js).
   - No CELULAR, pelo navegador e com o app ainda não instalado,
     mostra o botão "Baixar app":
       Android/Chrome/Edge/Samsung: abre o instalador do navegador (beforeinstallprompt)
       iPhone/iPad: mostra o passo a passo (Compartilhar → Adicionar à Tela de Início)
   - Avisa quando há versão nova e atualiza ao tocar em "Atualizar".
   Expõe App.instalar() (usado em Configurações) e App.pwa (estado).
   ========================================================= */
(() => {
  const DISPENSA_KEY = 'kenna.pwa.dispensado';   // "Agora não": esconde por 7 dias
  const ua = navigator.userAgent;
  const ios = /iPhone|iPad|iPod/i.test(ua) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1);
  const android = /Android/i.test(ua);
  const celular = ios || android || (matchMedia('(pointer: coarse)').matches && Math.min(screen.width, screen.height) < 820);
  const instalado = () => matchMedia('(display-mode: standalone)').matches || matchMedia('(display-mode: fullscreen)').matches || navigator.standalone === true;
  let promptEvt = null;

  const dispensado = () => { try { return Date.now() < Number(localStorage.getItem(DISPENSA_KEY) || 0); } catch { return false; } };
  const dispensar = () => { try { localStorage.setItem(DISPENSA_KEY, String(Date.now() + 7 * 864e5)); } catch { /* */ } };

  /* ---------- Botão flutuante "Baixar app" ---------- */
  function mostrarBotao() {
    if (!celular || instalado() || dispensado() || document.getElementById('pwa-banner')) return;
    const b = document.createElement('div');
    b.id = 'pwa-banner';
    b.className = 'pwa-banner';
    b.innerHTML = `
      <img src="icons/icon-192.png" alt="" width="44" height="44">
      <div><b>App Kenna</b><span>Instale no celular</span></div>
      <button type="button" class="btn accent" id="pwa-baixar">Baixar app</button>
      <button type="button" class="icon-btn" id="pwa-fechar" aria-label="Agora não">✕</button>`;
    document.body.appendChild(b);
    b.querySelector('#pwa-baixar').onclick = instalar;
    b.querySelector('#pwa-fechar').onclick = () => { dispensar(); b.remove(); };
  }
  const esconderBotao = () => document.getElementById('pwa-banner')?.remove();

  async function instalar() {
    if (instalado()) return U.toast('O app já está instalado neste aparelho');
    if (promptEvt) {
      promptEvt.prompt();
      const { outcome } = await promptEvt.userChoice;
      promptEvt = null;
      if (outcome === 'accepted') { esconderBotao(); U.toast('Instalando o app…'); }
      return;
    }
    // iPhone/iPad, ou navegador que não oferece o instalador automático
    const safari = ios && !/CriOS|FxiOS|EdgiOS|OPiOS/i.test(ua);
    U.modal({
      title: 'Instalar o app',
      body: ios ? `
        <ol class="passo-a-passo">
          ${safari ? '' : '<li>Se possível, abra este link no <b>Safari</b> (em navegadores antigos só o Safari instala).</li>'}
          <li>Toque em <b>Compartilhar</b> <span class="ico-share" aria-hidden="true">⬆︎</span> na barra do navegador.</li>
          <li>Role e toque em <b>Adicionar à Tela de Início</b>.</li>
          <li>Confirme em <b>Adicionar</b>. O ícone da Kenna aparece junto com os outros apps.</li>
        </ol>` : `
        <ol class="passo-a-passo">
          <li>Toque no menu do navegador <b>⋮</b> (no canto da tela).</li>
          <li>Escolha <b>Instalar app</b> ou <b>Adicionar à tela inicial</b>.</li>
          <li>Confirme. O ícone da Kenna aparece junto com os outros apps.</li>
        </ol>
        <p class="hint">Se a opção não aparecer, abra o link no Chrome.</p>`,
    });
  }

  window.addEventListener('beforeinstallprompt', (e) => {
    e.preventDefault();          // guarda o evento para usar no botão
    promptEvt = e;
    mostrarBotao();
  });
  window.addEventListener('appinstalled', () => { promptEvt = null; esconderBotao(); U.toast('App instalado!'); });

  /* ---------- Service worker e atualização ---------- */
  function avisarAtualizacao(sw) {
    if (document.getElementById('pwa-update')) return;
    const t = document.createElement('div');
    t.id = 'pwa-update';
    t.className = 'pwa-update';
    t.innerHTML = '<span>Nova versão disponível</span><button type="button" class="btn sm">Atualizar</button>';
    t.querySelector('button').onclick = () => { sw.postMessage('ativar'); t.remove(); };
    document.body.appendChild(t);
  }

  async function registrar() {
    if (!('serviceWorker' in navigator) || location.protocol === 'file:') return;
    try {
      const reg = await navigator.serviceWorker.register('sw.js', { scope: './', updateViaCache: 'none' });
      if (reg.waiting && navigator.serviceWorker.controller) avisarAtualizacao(reg.waiting);
      reg.addEventListener('updatefound', () => {
        const novo = reg.installing;
        novo?.addEventListener('statechange', () => {
          if (novo.state === 'installed' && navigator.serviceWorker.controller) avisarAtualizacao(novo);
        });
      });
      // Procura versão nova ao voltar para o app e a cada hora
      document.addEventListener('visibilitychange', () => { if (document.visibilityState === 'visible') reg.update().catch(() => {}); });
      setInterval(() => reg.update().catch(() => {}), 36e5);
      let recarregou = false;
      navigator.serviceWorker.addEventListener('controllerchange', () => { if (!recarregou) { recarregou = true; location.reload(); } });
    } catch { /* ambiente sem suporte (ex.: prévia em iframe): segue sem PWA */ }
  }

  document.addEventListener('DOMContentLoaded', () => {
    registrar();
    // iPhone não tem beforeinstallprompt: mostra o botão direto (abre o passo a passo)
    if (ios) setTimeout(mostrarBotao, 1200);
    // Android sem o evento (ex.: Firefox): mostra o botão com instruções depois de alguns segundos
    else if (android) setTimeout(() => { if (!promptEvt) mostrarBotao(); }, 4000);
  });

  App.instalar = instalar;
  App.pwa = { celular, ios, android, instalado };
})();
