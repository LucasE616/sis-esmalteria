/* =========================================================
   Conversas — caixa de entrada de WhatsApp com clientes
   (vários atendentes, atribuição, resolver/reabrir, modelos).
   Envio e recebimento passam por Conectores.whatsapp.
   ========================================================= */
(() => {
  let atualId = '', filtro = 'abertas', busca = '';

  const hora = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const quando = (iso) => (U.ymd(new Date(iso)) === U.today() ? hora(iso) : U.fmtDate(U.ymd(new Date(iso))).slice(0, 5));
  const formatar = (t) => U.esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');
  const ST = { enviada: '✓✓', simulada: '✓ simulada', pendente: '⏳ pendente', recebida: '' };

  function novaConversa() {
    const clientes = Store.all('clientes').filter((c) => c.telefone).sort((a, b) => a.nome.localeCompare(b.nome));
    const { form } = U.modal({
      title: 'Nova conversa',
      body: `<label>Cliente<select name="clienteId"><option value="">Outro número…</option>${U.opts(clientes, '', (c) => `${c.nome} · ${c.telefone}`)}</select></label>
        <div class="grid2 outro" style="margin-top:12px"><label>Nome<input name="nome"></label><label>WhatsApp com DDD<input name="telefone" inputmode="tel"></label></div>`,
      submit: 'Abrir conversa',
      onSubmit: (f, d) => {
        if (!d.clienteId && d.telefone.replace(/\D/g, '').length < 10) return 'Escolha uma cliente ou informe um número com DDD.';
        atualId = Store.conversaDe({ clienteId: d.clienteId, telefone: d.telefone.trim(), nome: d.nome.trim() }).id;
        filtro = 'abertas'; App.refresh(); return true;
      },
    });
    const sel = form.elements.clienteId, outro = form.querySelector('.outro');
    sel.addEventListener('change', () => { outro.hidden = !!sel.value; });
  }

  function simular(conv) {
    U.modal({
      title: 'Simular mensagem recebida',
      body: `<p class="hint" style="margin-top:0">Só para testar o esboço: no sistema real, as mensagens chegam sozinhas pelo webhook da API.</p>
        <label>De<input name="nome" value="${U.esc(conv ? conv.nome : 'Cliente nova')}"></label>
        <label style="margin-top:12px">Telefone<input name="telefone" value="${U.esc(conv ? conv.telefone : '12977776666')}"></label>
        <label style="margin-top:12px">Mensagem<textarea name="texto" rows="3">Oi! Tem horário amanhã de manhã?</textarea></label>`,
      submit: 'Receber',
      onSubmit: (f, d) => {
        if (!d.texto.trim()) return 'Escreva a mensagem.';
        const c = Conectores.whatsapp.receber({ telefone: d.telefone, nome: d.nome, texto: d.texto.trim(), clienteId: conv && d.telefone === conv.telefone ? conv.clienteId : '' });
        if (!atualId) atualId = c.id;
        U.toast('Mensagem recebida'); App.refresh(); return true;
      },
    });
  }

  function vincular(conv) {
    const clientes = [...Store.all('clientes')].sort((a, b) => a.nome.localeCompare(b.nome));
    U.modal({
      title: 'Vincular a uma cliente',
      body: `<label>Cliente cadastrada<select name="clienteId"><option value="">Cadastrar como nova cliente</option>${U.opts(clientes, conv.clienteId)}</select></label>`,
      submit: 'Vincular',
      onSubmit: (f, d) => {
        let id = d.clienteId;
        if (!id) id = Store.upsert('clientes', { nome: conv.nome, telefone: conv.telefone, nascimento: '', obs: '', email: '' }).id;
        const c = Store.get('clientes', id);
        Store.upsert('conversas', { id: conv.id, clienteId: id, nome: c.nome });
        U.toast('Conversa vinculada à ficha'); App.refresh(); return true;
      },
    });
  }

  function render(el) {
    const eu = Store.usuario();
    const q = busca.toLowerCase().trim();
    const todas = Store.all('conversas');
    const lista = todas.filter((c) => (filtro === 'abertas' ? c.status === 'aberta' : filtro === 'minhas' ? c.status === 'aberta' && eu && c.atendenteId === eu.id
      : filtro === 'semdono' ? c.status === 'aberta' && !c.atendenteId : c.status === 'resolvida'))
      .filter((c) => !q || c.nome.toLowerCase().includes(q) || String(c.telefone).replace(/\D/g, '').includes(q.replace(/\D/g, '') || '¬'))
      .sort((a, b) => b.ultimaEm.localeCompare(a.ultimaEm));
    const atual = Store.get('conversas', atualId) || lista[0];
    atualId = atual?.id || '';
    if (atual && atual.naoLidas) Store.upsert('conversas', { id: atual.id, naoLidas: 0 });
    const cont = (f) => todas.filter((c) => (f === 'abertas' ? c.status === 'aberta' : f === 'minhas' ? c.status === 'aberta' && eu && c.atendenteId === eu.id : f === 'semdono' ? c.status === 'aberta' && !c.atendenteId : c.status === 'resolvida')).length;
    const conectado = Conectores.whatsapp.provedor() !== 'nenhum';
    const equipe = Store.all('profissionais').filter((p) => p.ativo);

    let thread = '<div class="empty" style="margin:auto">Nenhuma conversa selecionada.</div>';
    if (atual) {
      const cli = Store.get('clientes', atual.clienteId);
      const msgs = Store.msgsDaConversa(atual.id);
      const proximo = cli && Store.historicoCliente(cli.id).filter((a) => a.data >= U.today() && ['agendado', 'confirmado'].includes(a.status)).pop();
      thread = `
        <header class="chat-head conv-head">
          <div class="conv-who"><span class="avatar sm" style="--pc:var(--coral)">${U.esc(atual.nome.charAt(0))}</span>
            <div><b>${U.esc(atual.nome)}</b><br><span class="muted small0">${U.esc(atual.telefone)}${cli ? '' : ' · não cadastrada'}${proximo ? ` · próximo: ${U.fmtShort(proximo.data)} ${proximo.hora}` : ''}</span></div></div>
          <div class="btns">
            <select id="atendente" aria-label="Atendente responsável"><option value="">Sem atendente</option>${U.opts(equipe, atual.atendenteId)}</select>
            ${cli ? `<button class="btn ghost sm" id="agendar">Agendar</button>` : `<button class="btn ghost sm" id="vincular">Vincular à ficha</button>`}
            <button class="btn ${atual.status === 'aberta' ? 'primary' : 'ghost'} sm" id="status">${atual.status === 'aberta' ? 'Resolver' : 'Reabrir'}</button>
          </div>
        </header>
        <div class="chat-msgs bolhas" id="msgs">
          ${msgs.map((m) => { const a = Store.get('profissionais', m.autorId); return `<div class="bolha ${m.de}">
            ${m.de === 'equipe' ? `<span class="autor">${U.esc(a?.nome || 'Equipe')}</span>` : ''}
            <p>${formatar(m.texto)}</p><span class="meta">${quando(m.em)} ${ST[m.status] || ''}</span></div>`; }).join('') || '<p class="empty">Nenhuma mensagem ainda.</p>'}
        </div>
        <form class="chat-input conv-input" id="enviar">
          <select name="modelo" aria-label="Usar modelo"><option value="">Modelos…</option>${U.opts(Store.cfg().whatsapp.modelos, '')}</select>
          <textarea name="texto" rows="1" placeholder="Escreva uma mensagem" aria-label="Mensagem"></textarea>
          <button class="btn accent">Enviar</button>
        </form>
        <p class="hint small">${conectado ? `Conectado por ${U.esc(Conectores.whatsapp.descricao())} (simulado até o servidor existir).` : `Sem conexão com API. <a href="${U.esc(U.zap(atual.telefone))}" target="_blank" rel="noopener">Abrir no WhatsApp</a> · <a href="#whatsapp">Configurar conexão</a>`}</p>`;
    }

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Conversas</h1><p class="sub">Atendimento de clientes pelo WhatsApp · ${U.esc(Conectores.whatsapp.descricao())}</p></div>
        <div class="btns"><button class="btn ghost" id="simular">Simular recebida</button><button class="btn primary" id="nova">＋ Nova conversa</button></div>
      </div>
      <div class="chat conv">
        <aside class="chat-side conv-side">
          <input type="search" id="busca" placeholder="Buscar nome ou número" value="${U.esc(busca)}" aria-label="Buscar conversa">
          <div class="conv-filtros">${[['abertas', 'Abertas'], ['minhas', 'Minhas'], ['semdono', 'Sem atendente'], ['resolvidas', 'Resolvidas']].map(([k, v]) =>
            `<button class="chip ${filtro === k ? 'on' : ''}" data-f="${k}">${v} ${cont(k)}</button>`).join('')}</div>
          ${lista.length ? lista.map((c) => { const ult = Store.msgsDaConversa(c.id).pop(); const at = Store.get('profissionais', c.atendenteId); return `
            <button class="conv-item ${c.id === atualId ? 'on' : ''}" data-id="${c.id}">
              <span class="avatar sm" style="--pc:${c.clienteId ? 'var(--verde)' : 'var(--coral)'}">${U.esc(c.nome.charAt(0))}</span>
              <span class="conv-txt"><b>${U.esc(c.nome)}</b><span>${ult ? (ult.de === 'equipe' ? 'Você: ' : '') + U.esc(ult.texto) : ''}</span>
                <small>${at ? U.esc(at.nome) : 'sem atendente'}</small></span>
              <span class="conv-meta"><time>${quando(c.ultimaEm)}</time>${c.naoLidas && c.id !== atualId ? `<i>${c.naoLidas}</i>` : ''}</span>
            </button>`; }).join('') : '<p class="empty">Nenhuma conversa aqui.</p>'}
        </aside>
        <section class="chat-main">${thread}</section>
      </div>`;

    const box = el.querySelector('#msgs'); if (box) box.scrollTop = box.scrollHeight;
    el.querySelector('#nova').onclick = novaConversa;
    el.querySelector('#simular').onclick = () => simular(atual);
    el.querySelectorAll('[data-f]').forEach((b) => b.onclick = () => { filtro = b.dataset.f; atualId = ''; App.refresh(); });
    el.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { atualId = b.dataset.id; App.refresh(); });
    const inp = el.querySelector('#busca');
    inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; App.refresh(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos); };
    if (!atual) return;
    const cli = Store.get('clientes', atual.clienteId);
    el.querySelector('#atendente').onchange = (e) => { Store.upsert('conversas', { id: atual.id, atendenteId: e.target.value }); App.refresh(); };
    el.querySelector('#status').onclick = () => { Store.upsert('conversas', { id: atual.id, status: atual.status === 'aberta' ? 'resolvida' : 'aberta' }); atualId = ''; App.refresh(); };
    el.querySelector('#agendar')?.addEventListener('click', () => App.agendar({ clienteId: cli.id }));
    el.querySelector('#vincular')?.addEventListener('click', () => vincular(atual));
    const form = el.querySelector('#enviar'), ta = form.elements.texto;
    form.elements.modelo.onchange = (e) => {
      const m = Store.cfg().whatsapp.modelos.find((x) => x.id === e.target.value);
      if (m) ta.value = U.preencher(m.texto, { cliente: atual.nome, profissional: eu?.nome || '' });
      e.target.value = ''; ta.focus();
    };
    const enviar = () => {
      const texto = ta.value.trim(); if (!texto) return;
      if (!atual.atendenteId && eu) Store.upsert('conversas', { id: atual.id, atendenteId: eu.id });
      const r = Conectores.whatsapp.enviar(atual, texto, eu?.id || '');
      App.refresh(); U.toast(r.aviso);
      document.querySelector('#enviar textarea')?.focus();
    };
    form.onsubmit = (e) => { e.preventDefault(); enviar(); };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });
  }

  App.pages.conversas = {
    title: 'Conversas', icon: App.ICONS.conversas, render,
    badge: () => Store.all('conversas').filter((c) => c.status === 'aberta').reduce((s, c) => s + Number(c.naoLidas || 0), 0),
  };
})();
