/* =========================================================
   Comunicação interna — canais e mensagens diretas da equipe
   (estilo Slack). Autor = usuário atual (Store.usuario()).
   Sem backend, as mensagens ficam só neste navegador.
   ========================================================= */
(() => {
  let canalAtual = '';

  const hora = (iso) => { const d = new Date(iso); return `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}`; };
  const diaDe = (iso) => U.ymd(new Date(iso));
  const rotuloDia = (s) => (s === U.today() ? 'Hoje' : s === U.addDays(U.today(), -1) ? 'Ontem' : U.fmtLong(s));
  // Texto da mensagem: escapa e transforma links e quebras de linha
  const formatar = (t) => U.esc(t).replace(/(https?:\/\/[^\s<]+)/g, '<a href="$1" target="_blank" rel="noopener">$1</a>').replace(/\n/g, '<br>');

  function nomeCanal(c, eu) {
    if (c.tipo !== 'dm') return `# ${c.nome}`;
    const outro = Store.get('profissionais', c.membros.find((m) => m !== eu.id) || eu.id);
    return outro ? outro.nome : 'Conversa';
  }

  function editarCanal(id) {
    const c = id ? Store.get('canais', id) : { nome: '', descricao: '', tipo: 'canal' };
    U.modal({
      title: id ? 'Editar canal' : 'Novo canal',
      body: `<label>Nome do canal<input name="nome" value="${U.esc(c.nome)}" placeholder="Ex.: avisos, escala, estoque" required></label>
        <label style="margin-top:12px">Descrição<input name="descricao" value="${U.esc(c.descricao || '')}"></label>`,
      actions: id ? [{ label: 'Excluir canal', cls: 'danger', onClick: (f, close) => {
        if (Store.all('canais').filter((x) => x.tipo !== 'dm').length <= 1) return 'É preciso ter pelo menos um canal.';
        close(); U.confirm(`Excluir o canal #${c.nome} e todas as mensagens dele?`, () => {
          Store.all('mensagens').filter((m) => m.canalId === id).forEach((m) => Store.remove('mensagens', m.id));
          Store.remove('canais', id); canalAtual = ''; App.refresh();
        }, 'Excluir');
      } }] : [],
      onSubmit: (f, d) => {
        const nome = d.nome.trim().toLowerCase().replace(/^#/, '').replace(/\s+/g, '-');
        if (!nome) return 'Informe o nome do canal.';
        if (Store.all('canais').some((x) => x.tipo !== 'dm' && x.nome === nome && x.id !== c.id)) return 'Já existe um canal com esse nome.';
        canalAtual = Store.upsert('canais', { ...c, nome, descricao: d.descricao.trim() }).id;
        App.refresh(); return true;
      },
    });
  }

  function render(el) {
    const eu = Store.usuario();
    if (!eu) {
      el.innerHTML = `<div class="page-head"><div><h1>Chat da equipe</h1></div></div>
        <div class="card empty-big"><h2>Cadastre a equipe primeiro</h2><p class="muted">As mensagens são enviadas em nome de um funcionário. Cadastre pelo menos um para começar.</p>
        <div class="btns center"><a class="btn primary" href="#profissionais">Cadastrar funcionários</a></div></div>`;
      return;
    }
    Store.garantirGeral();
    const canais = Store.all('canais').filter((c) => c.tipo !== 'dm').sort((a, b) => (b.nome === 'geral') - (a.nome === 'geral') || a.nome.localeCompare(b.nome));
    const equipe = Store.all('profissionais').filter((p) => p.ativo && p.id !== eu.id);
    const atual = Store.get('canais', canalAtual) || canais[0];
    if (atual.tipo === 'dm' && !atual.membros.includes(eu.id)) { canalAtual = ''; return render(el); }
    canalAtual = atual.id;
    Store.marcarLido(eu.id, atual.id);
    const msgs = Store.mensagensDo(atual.id);
    let ultimoDia = '';

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Chat da equipe</h1><p class="sub">Comunicação interna · você está como <b>${U.esc(eu.nome)}</b></p></div>
        ${App.quemSelect()}
      </div>
      <div class="chat">
        <aside class="chat-side">
          <div class="chat-sec"><span>Canais</span><button class="icon-btn sm" id="novoCanal" aria-label="Novo canal">＋</button></div>
          ${canais.map((c) => { const n = Store.naoLidas(eu.id, c.id); return `<button class="chat-item ${c.id === atual.id ? 'on' : ''}" data-canal="${c.id}"># ${U.esc(c.nome)}${n ? `<i>${n}</i>` : ''}</button>`; }).join('')}
          <div class="chat-sec"><span>Mensagens diretas</span></div>
          ${equipe.length ? equipe.map((p) => {
            const dm = Store.all('canais').find((c) => c.tipo === 'dm' && c.membros.includes(eu.id) && c.membros.includes(p.id));
            const n = dm ? Store.naoLidas(eu.id, dm.id) : 0;
            return `<button class="chat-item ${dm && dm.id === atual.id ? 'on' : ''}" data-dm="${p.id}"><span class="dot" style="background:${U.esc(p.cor)}"></span>${U.esc(p.nome)}${n ? `<i>${n}</i>` : ''}</button>`;
          }).join('') : '<p class="muted small">Cadastre mais funcionários para conversar no privado.</p>'}
        </aside>
        <section class="chat-main">
          <header class="chat-head">
            <div><b>${U.esc(nomeCanal(atual, eu))}</b>${atual.descricao ? `<span class="muted"> · ${U.esc(atual.descricao)}</span>` : ''}</div>
            ${atual.tipo !== 'dm' ? `<button class="link" id="editCanal">Editar canal</button>` : ''}
          </header>
          <div class="chat-msgs" id="msgs">
            ${msgs.length ? msgs.map((m) => {
              const a = Store.get('profissionais', m.autorId);
              const d = diaDe(m.em), sep = d !== ultimoDia ? `<div class="chat-dia"><span>${rotuloDia(d)}</span></div>` : '';
              ultimoDia = d;
              return `${sep}<div class="msg ${m.autorId === eu.id ? 'minha' : ''}">
                <span class="avatar sm" style="--pc:${U.esc(a?.cor || '#999')}">${U.esc((a?.nome || '?').charAt(0))}</span>
                <div><div class="msg-h"><b>${U.esc(a?.nome || 'Ex-funcionário')}</b><time>${hora(m.em)}</time>
                  ${m.autorId === eu.id ? `<button class="link sm" data-del="${m.id}" aria-label="Apagar mensagem">apagar</button>` : ''}</div>
                <p>${formatar(m.texto)}</p></div></div>`;
            }).join('') : `<p class="empty">Nenhuma mensagem ainda. Comece a conversa!</p>`}
          </div>
          <form class="chat-input" id="enviar">
            <textarea name="texto" rows="1" placeholder="Mensagem para ${U.esc(nomeCanal(atual, eu))}" aria-label="Mensagem"></textarea>
            <button class="btn primary">Enviar</button>
          </form>
          <p class="hint small">Enter envia · Shift+Enter quebra linha</p>
        </section>
      </div>`;

    const box = el.querySelector('#msgs');
    box.scrollTop = box.scrollHeight;
    const form = el.querySelector('#enviar'), ta = form.elements.texto;
    const enviar = () => {
      const texto = ta.value.trim(); if (!texto) return;
      Store.upsert('mensagens', { canalId: atual.id, autorId: eu.id, texto, em: new Date().toISOString() });
      App.refresh();
      document.querySelector('#enviar textarea')?.focus();
    };
    form.onsubmit = (e) => { e.preventDefault(); enviar(); };
    ta.addEventListener('keydown', (e) => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); enviar(); } });
    ta.addEventListener('input', () => { ta.style.height = 'auto'; ta.style.height = Math.min(ta.scrollHeight, 160) + 'px'; });
    el.querySelector('#novoCanal').onclick = () => editarCanal();
    el.querySelector('#editCanal')?.addEventListener('click', () => editarCanal(atual.id));
    el.querySelectorAll('[data-canal]').forEach((b) => b.onclick = () => { canalAtual = b.dataset.canal; App.refresh(); });
    el.querySelectorAll('[data-dm]').forEach((b) => b.onclick = () => { canalAtual = Store.canalDireto(eu.id, b.dataset.dm).id; App.refresh(); });
    el.querySelectorAll('[data-del]').forEach((b) => b.onclick = () => U.confirm('Apagar esta mensagem?', () => { Store.remove('mensagens', b.dataset.del); App.refresh(); }, 'Apagar'));
  }

  // Total de não lidas do usuário atual (usado no menu)
  App.naoLidasTotal = () => {
    const eu = Store.usuario(); if (!eu) return 0;
    return Store.all('canais').filter((c) => c.tipo !== 'dm' || c.membros.includes(eu.id)).reduce((s, c) => s + Store.naoLidas(eu.id, c.id), 0);
  };

  App.pages.comunicacao = { title: 'Chat interno', icon: App.ICONS.comunicacao, render, badge: () => App.naoLidasTotal() };
})();
