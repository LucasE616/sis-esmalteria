/* =========================================================
   utils.js — funções de apoio usadas por todas as telas
   (formatação, datas, horário de funcionamento, modal, toast)
   ========================================================= */
window.U = (() => {
  const esc = (v) => String(v ?? '').replace(/[&<>"']/g, (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const money = (n) => (Number(n) || 0).toLocaleString('pt-BR', { style: 'currency', currency: 'BRL' });
  const uid = () => Date.now().toString(36) + Math.random().toString(36).slice(2, 7);

  /* ---------- Datas (sempre no fuso local, formato YYYY-MM-DD) ---------- */
  const pad = (n) => String(n).padStart(2, '0');
  const ymd = (d) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const parse = (s) => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const today = () => ymd(new Date());
  const addDays = (s, n) => { const d = parse(s); d.setDate(d.getDate() + n); return ymd(d); };
  const DIAS = ['dom', 'seg', 'ter', 'qua', 'qui', 'sex', 'sáb'];
  const DIAS_LONGO = ['domingo', 'segunda-feira', 'terça-feira', 'quarta-feira', 'quinta-feira', 'sexta-feira', 'sábado'];
  const MESES = ['janeiro', 'fevereiro', 'março', 'abril', 'maio', 'junho', 'julho', 'agosto', 'setembro', 'outubro', 'novembro', 'dezembro'];
  const fmtDate = (s) => { if (!s) return '—'; const d = parse(s); return `${pad(d.getDate())}/${pad(d.getMonth() + 1)}/${d.getFullYear()}`; };
  const fmtShort = (s) => { const d = parse(s); return `${DIAS[d.getDay()]}, ${pad(d.getDate())}/${pad(d.getMonth() + 1)}`; };
  const fmtLong = (s) => { const d = parse(s); return `${DIAS_LONGO[d.getDay()]}, ${d.getDate()} de ${MESES[d.getMonth()]}`; };
  const monthStart = (s) => s.slice(0, 8) + '01';
  const monthEnd = (s) => { const d = parse(s); return ymd(new Date(d.getFullYear(), d.getMonth() + 1, 0)); };
  const weekStart = (s) => { const d = parse(s); const wd = (d.getDay() + 6) % 7; return addDays(s, -wd); }; // segunda
  const toMin = (h) => { const [a, b] = h.split(':').map(Number); return a * 60 + b; };
  const fromMin = (m) => `${pad(Math.floor(m / 60))}:${pad(m % 60)}`;
  const nowMin = () => { const d = new Date(); return d.getHours() * 60 + d.getMinutes(); };

  /* ---------- Horário de funcionamento ----------
     Vem do cadastro em Configurações (Store.cfg().horario).   */
  const SLOT = 30; // minutos por linha da agenda
  const horario = (s) => {
    const h = Store.cfg().horario[parse(s).getDay()];
    return h && h.aberto ? { abre: toMin(h.abre), fecha: toMin(h.fecha) } : null;
  };
  const DIAS_NOME = DIAS_LONGO;

  /* ---------- Modal genérico ----------
     U.modal({ title, body, submit:'Salvar', onSubmit(form, data) => true|string, actions:[{label, cls, onClick}] })
     onSubmit retorna true para fechar, ou uma mensagem de erro (string). */
  function modal({ title, body, submit = 'Salvar', onSubmit, actions = [], wide = false }) {
    const wrap = document.createElement('div');
    wrap.className = 'modal-bg';
    wrap.innerHTML = `
      <form class="modal ${wide ? 'wide' : ''}" novalidate>
        <header><h2>${esc(title)}</h2><button type="button" class="icon-btn" data-close aria-label="Fechar">✕</button></header>
        <div class="modal-body">${body}</div>
        <p class="form-err" hidden></p>
        <footer>
          <div class="left">${actions.map((a, i) => `<button type="button" class="btn ${a.cls || 'ghost'}" data-act="${i}">${esc(a.label)}</button>`).join('')}</div>
          <div class="right">
            <button type="button" class="btn ghost" data-close>Cancelar</button>
            ${onSubmit ? `<button type="submit" class="btn primary">${esc(submit)}</button>` : ''}
          </div>
        </footer>
      </form>`;
    const form = wrap.querySelector('form');
    const err = wrap.querySelector('.form-err');
    const close = () => { wrap.remove(); document.removeEventListener('keydown', onKey); };
    const onKey = (e) => { if (e.key === 'Escape') close(); };
    document.addEventListener('keydown', onKey);
    wrap.addEventListener('click', (e) => { if (e.target === wrap || e.target.closest('[data-close]')) close(); });
    wrap.querySelectorAll('[data-act]').forEach((b) => b.addEventListener('click', () => {
      const r = actions[b.dataset.act].onClick(form, close);
      if (typeof r === 'string') { err.textContent = r; err.hidden = false; }
    }));
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      const data = Object.fromEntries(new FormData(form));
      const r = onSubmit(form, data);
      if (r === true) close();
      else if (typeof r === 'string') { err.textContent = r; err.hidden = false; }
    });
    document.body.appendChild(wrap);
    const first = form.querySelector('input:not([type=hidden]),select,textarea');
    if (first) first.focus();
    return { form, close };
  }

  /* Confirmação (substitui window.confirm, que não funciona em todo lugar) */
  function confirm(msg, onYes, label = 'Confirmar') {
    modal({ title: 'Confirmar', body: `<p>${esc(msg)}</p>`, submit: label, onSubmit: () => { onYes(); return true; } });
  }

  function toast(msg) {
    const t = document.createElement('div');
    t.className = 'toast';
    t.textContent = msg;
    document.body.appendChild(t);
    setTimeout(() => t.classList.add('out'), 2200);
    setTimeout(() => t.remove(), 2700);
  }

  const opts = (list, sel, label = (x) => x.nome) =>
    list.map((x) => `<option value="${esc(x.id)}" ${x.id === sel ? 'selected' : ''}>${esc(label(x))}</option>`).join('');

  // <option> a partir de uma lista de textos; mantém o valor atual mesmo se ele saiu da lista
  const optList = (arr, sel) => (sel && !arr.includes(sel) ? [...arr, sel] : arr)
    .map((x) => `<option ${x === sel ? 'selected' : ''}>${esc(x)}</option>`).join('');

  /* Campo de categoria com opção "＋ Nova…" (cadastra na hora)
     html:    U.catField('categoria', 'servico', valorAtual, 'Categoria')
     ligar:   U.catBind(form, 'categoria')           (depois de abrir o modal)
     salvar:  const cat = U.catValue(dados, 'categoria', 'servico') */
  const catField = (name, lista, sel, label) => `
    <label>${esc(label)}<select name="${name}">
      <option value="">Sem categoria</option>${optList(Store.lista(lista), sel)}<option value="__nova">＋ Nova…</option></select></label>
    <label class="nova-cat" data-for="${name}" hidden>Nome da nova<input name="${name}Nova" autocomplete="off"></label>`;
  const catBind = (form, name) => {
    const sel = form.elements[name], box = form.querySelector(`.nova-cat[data-for="${name}"]`);
    sel.addEventListener('change', () => { box.hidden = sel.value !== '__nova'; if (!box.hidden) box.querySelector('input').focus(); });
  };
  const catValue = (d, name, lista) => {
    if (d[name] !== '__nova') return d[name];
    const nova = (d[name + 'Nova'] || '').trim();
    if (nova && !Store.lista(lista).includes(nova)) Store.setLista(lista, [...Store.lista(lista), nova]);
    return nova;
  };

  // Link de WhatsApp para um telefone, com texto opcional.
  // Abre no app ou no WhatsApp Web conforme Configurações → WhatsApp.
  const zap = (tel, texto = '') => {
    let n = String(tel || '').replace(/\D/g, '');
    if (!n) return '';
    if (n.length <= 11) n = '55' + n; // número brasileiro sem DDI
    const web = Store.cfg().whatsapp?.abrirEm === 'web';
    const t = texto ? (web ? '&text=' : '?text=') + encodeURIComponent(texto) : '';
    return web ? `https://web.whatsapp.com/send?phone=${n}${t}` : `https://wa.me/${n}${t}`;
  };
  // Preenche um modelo de mensagem: U.preencher('Olá {primeiro_nome}', { cliente: 'Ana Souza' })
  function preencher(texto, v = {}) {
    const vars = { esmalteria: Store.cfg().empresa.nome || 'esmalteria', primeiro_nome: (v.cliente || '').split(' ')[0], ...v };
    return String(texto).replace(/\{(\w+)\}/g, (m, k) => (vars[k] !== undefined && vars[k] !== '' ? vars[k] : m));
  }
  const modelo = (chave) => (Store.cfg().whatsapp?.modelos || []).find((m) => m.chave === chave || m.id === chave);

  return { esc, money, uid, ymd, parse, today, addDays, fmtDate, fmtShort, fmtLong, monthStart, monthEnd, weekStart,
    toMin, fromMin, nowMin, horario, SLOT, MESES, DIAS_NOME, modal, confirm, toast, opts, optList, catField, catBind, catValue, zap, preencher, modelo };
})();
