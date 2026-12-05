/* =========================================================
   app.js — navegação entre telas (rotas por #hash)
   Para criar uma tela nova:
     1. crie js/pages/minhatela.js com App.pages.minhatela = { title, icon, render(el) }
     2. inclua o <script> no index.html
     3. adicione o id em App.MENU abaixo
   ========================================================= */
window.App = (() => {
  const pages = {};
  const MENU = ['painel', 'agenda', 'clientes', 'caixa', 'produtos', 'servicos', 'profissionais', 'config'];
  let atual = 'painel';

  function render() {
    const hash = location.hash.slice(1);
    atual = pages[hash] ? hash : 'painel';
    const pg = pages[atual];
    document.title = `${pg.title} · Kenna`;
    document.querySelectorAll('[data-nav]').forEach((a) => a.setAttribute('aria-current', a.dataset.nav === atual ? 'page' : 'false'));
    const main = document.getElementById('main');
    main.innerHTML = '';
    pg.render(main);
    marca();
    relogio();
  }

  // Nome da esmalteria no menu (vem de Configurações → Dados da esmalteria)
  function marca() {
    const e = Store.cfg().empresa;
    document.getElementById('marca-nome').textContent = e.nome ? e.nome.split(' ')[0] : 'Kenna';
    document.getElementById('marca-sub').textContent = e.nome ? e.nome.split(' ').slice(1).join(' ') || 'Esmalteria' : 'Esmalteria & Escovaria';
    document.getElementById('marca-local').textContent = [e.endereco, e.cidade].filter(Boolean).join(' · ');
  }

  // Tabelas .stack viram "fichas" no celular: cada célula recebe o nome da coluna
  new MutationObserver(() => {
    document.querySelectorAll('.stack td:not([data-l])').forEach((td) => {
      const th = td.closest('table').querySelectorAll('thead th')[td.cellIndex];
      td.dataset.l = th ? th.textContent : '';
    });
  }).observe(document.documentElement, { childList: true, subtree: true });

  function menu() {
    const html = MENU.filter((id) => pages[id]).map((id) =>
      `<a href="#${id}" data-nav="${id}"><span class="ico">${pages[id].icon}</span><span>${pages[id].title}</span></a>`).join('');
    document.getElementById('nav').innerHTML = html;
  }

  function relogio() {
    const h = U.horario(U.today()), m = U.nowMin();
    const aberto = h && m >= h.abre && m < h.fecha;
    const el = document.getElementById('status-loja');
    el.className = 'status-loja ' + (aberto ? 'on' : 'off');
    el.textContent = aberto ? `Aberto até ${U.fromMin(h.fecha).replace(':00', 'h')}` : 'Fechado agora';
  }

  /* ---------- Tema: 'claro' (padrão) ou 'escuro' ----------
     Salvo separado dos dados, então "Apagar tudo" não muda o tema. */
  const TEMA_KEY = 'kenna.tema.v2';
  const tema = () => (document.documentElement.dataset.tema === 'escuro' ? 'escuro' : 'claro');
  function setTema(t) {
    if (t === 'escuro') document.documentElement.dataset.tema = 'escuro';
    else delete document.documentElement.dataset.tema;
    try { localStorage.setItem(TEMA_KEY, t); } catch { /* sem armazenamento */ }
    botaoTema();
  }
  function botaoTema() {
    const b = document.getElementById('tema-btn');
    b.textContent = tema() === 'escuro' ? '☀ Tema claro' : '☾ Tema escuro';
    b.setAttribute('aria-label', `Mudar para o ${tema() === 'escuro' ? 'tema claro' : 'tema escuro'}`);
  }

  function init() {
    botaoTema();
    document.getElementById('tema-btn').onclick = () => { setTema(tema() === 'escuro' ? 'claro' : 'escuro'); if (atual === 'config') render(); };
    menu();
    render();
    setInterval(relogio, 60000);
    window.addEventListener('hashchange', render);
  }
  document.addEventListener('DOMContentLoaded', init);

  // Ícones simples em SVG (traço), reaproveitados no menu
  const ic = (d) => `<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.7" stroke-linecap="round" stroke-linejoin="round">${d}</svg>`;
  const ICONS = {
    painel: ic('<rect x="3" y="3" width="7" height="9" rx="1.5"/><rect x="14" y="3" width="7" height="5" rx="1.5"/><rect x="14" y="12" width="7" height="9" rx="1.5"/><rect x="3" y="16" width="7" height="5" rx="1.5"/>'),
    agenda: ic('<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M8 3v4M16 3v4"/>'),
    clientes: ic('<circle cx="9" cy="8" r="3.5"/><path d="M2.5 20c.8-3.5 3.4-5.5 6.5-5.5s5.7 2 6.5 5.5"/><path d="M16 4.5a3.5 3.5 0 0 1 0 7M18 14.8c1.8.7 3 2.6 3.5 5.2"/>'),
    caixa: ic('<rect x="2.5" y="6" width="19" height="13" rx="2"/><circle cx="12" cy="12.5" r="2.6"/><path d="M6 9.5h.01M18 15.5h.01"/>'),
    servicos: ic('<path d="M9 21h6M10 21V11h4v10M8.5 11h7l-1-4h-5z"/><path d="M12 7V3"/>'),
    profissionais: ic('<circle cx="12" cy="7.5" r="4"/><path d="M4 21c1-4 4-6.5 8-6.5s7 2.5 8 6.5"/>'),
    produtos: ic('<path d="M9 3h6v4H9z"/><path d="M8 7h8l1 4v9a1 1 0 0 1-1 1H8a1 1 0 0 1-1-1v-9z"/><path d="M7 13h10"/>'),
    config: ic('<circle cx="12" cy="12" r="3"/><path d="M19.4 15a1.7 1.7 0 0 0 .3 1.8l.1.1a2 2 0 1 1-2.8 2.8l-.1-.1a1.7 1.7 0 0 0-1.8-.3 1.7 1.7 0 0 0-1 1.5V21a2 2 0 1 1-4 0v-.1a1.7 1.7 0 0 0-1.1-1.5 1.7 1.7 0 0 0-1.8.3l-.1.1a2 2 0 1 1-2.8-2.8l.1-.1a1.7 1.7 0 0 0 .3-1.8 1.7 1.7 0 0 0-1.5-1H3a2 2 0 1 1 0-4h.1a1.7 1.7 0 0 0 1.5-1.1 1.7 1.7 0 0 0-.3-1.8l-.1-.1a2 2 0 1 1 2.8-2.8l.1.1a1.7 1.7 0 0 0 1.8.3H9a1.7 1.7 0 0 0 1-1.5V3a2 2 0 1 1 4 0v.1a1.7 1.7 0 0 0 1 1.5 1.7 1.7 0 0 0 1.8-.3l.1-.1a2 2 0 1 1 2.8 2.8l-.1.1a1.7 1.7 0 0 0-.3 1.8V9a1.7 1.7 0 0 0 1.5 1H21a2 2 0 1 1 0 4h-.1a1.7 1.7 0 0 0-1.5 1z"/>'),
  };

  // Etiqueta de status colorida
  const badge = (st) => `<span class="badge st-${st}">${Store.STATUS[st] || st}</span>`;

  return { pages, MENU, ICONS, render, badge, refresh: render, tema, setTema };
})();
