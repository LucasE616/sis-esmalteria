/* =========================================================
   Anotações — notas de cada usuário, com opção de compartilhar
   com toda a equipe ou com pessoas escolhidas (só leitura para elas).
   ========================================================= */
(() => {
  let aba = 'minhas';   // minhas | compartilhadas
  let busca = '';
  const CORES = ['#FFFFFF', '#F6E1DE', '#FFF1C9', '#DCEBE1', '#E3E7F6', '#EFE1F3'];

  function editar(id) {
    const eu = Store.usuario();
    const n = id ? Store.get('notas', id) : { titulo: '', texto: '', cor: CORES[1], fixada: false, compartilhada: 'ninguem', com: [] };
    const equipe = Store.all('profissionais').filter((p) => p.ativo && p.id !== eu.id);
    const { form } = U.modal({
      title: id ? 'Editar anotação' : 'Nova anotação', wide: true,
      body: `<label>Título<input name="titulo" value="${U.esc(n.titulo)}" placeholder="Ex.: Ideias de promoção"></label>
        <label style="margin-top:12px">Anotação<textarea name="texto" rows="8">${U.esc(n.texto)}</textarea></label>
        <div class="grid2" style="margin-top:12px">
          <fieldset class="cores"><legend>Cor</legend>${CORES.map((c) => `<label class="cor"><input type="radio" name="cor" value="${c}" ${c === n.cor ? 'checked' : ''}><span style="background:${c}"></span></label>`).join('')}</fieldset>
          <label class="check"><input type="checkbox" name="fixada" ${n.fixada ? 'checked' : ''}> Fixar no topo</label>
          <label class="span2">Compartilhar
            <select name="compartilhada">
              <option value="ninguem" ${n.compartilhada === 'ninguem' ? 'selected' : ''}>Só eu (privada)</option>
              <option value="todos" ${n.compartilhada === 'todos' ? 'selected' : ''}>Toda a equipe</option>
              <option value="alguns" ${n.compartilhada === 'alguns' ? 'selected' : ''}>Pessoas escolhidas</option>
            </select></label>
          <div class="span2 pessoas" ${n.compartilhada === 'alguns' ? '' : 'hidden'}>
            ${equipe.length ? equipe.map((p) => `<label class="check"><input type="checkbox" name="com" value="${p.id}" ${(n.com || []).includes(p.id) ? 'checked' : ''}> ${U.esc(p.nome)}</label>`).join('') : '<p class="muted">Não há outros funcionários cadastrados.</p>'}
          </div>
        </div>
        <p class="hint">Quem recebe uma anotação compartilhada pode ler, mas só você pode editar.</p>`,
      actions: id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => { close(); U.confirm('Excluir esta anotação?', () => { Store.remove('notas', id); App.refresh(); }, 'Excluir'); } }] : [],
      onSubmit: (f) => {
        const d = new FormData(f);
        const titulo = d.get('titulo').trim(), texto = d.get('texto');
        if (!titulo && !texto.trim()) return 'Escreva um título ou um texto.';
        const comp = d.get('compartilhada'), com = d.getAll('com');
        if (comp === 'alguns' && !com.length) return 'Escolha com quem compartilhar.';
        Store.upsert('notas', { ...n, autorId: n.autorId || eu.id, titulo, texto, cor: d.get('cor') || CORES[0], fixada: !!d.get('fixada'),
          compartilhada: comp, com: comp === 'alguns' ? com : [], atualizadaEm: new Date().toISOString() });
        U.toast('Anotação salva'); App.refresh(); return true;
      },
    });
    const sel = form.elements.compartilhada, box = form.querySelector('.pessoas');
    sel.addEventListener('change', () => { box.hidden = sel.value !== 'alguns'; });
  }

  function ver(id) {
    const n = Store.get('notas', id), a = Store.get('profissionais', n.autorId);
    U.modal({
      title: n.titulo || 'Anotação',
      body: `<p class="muted">De ${U.esc(a?.nome || '—')} · atualizada em ${U.fmtDate(U.ymd(new Date(n.atualizadaEm)))}</p>
        <div class="nota-ler" style="background:${U.esc(n.cor)}">${U.esc(n.texto).replace(/\n/g, '<br>')}</div>`,
    });
  }

  function partilha(n) {
    if (n.compartilhada === 'todos') return 'Toda a equipe';
    if (n.compartilhada === 'alguns') return 'Com ' + (n.com || []).map((i) => Store.get('profissionais', i)?.nome).filter(Boolean).join(', ');
    return 'Privada';
  }

  function render(el) {
    const eu = Store.usuario();
    if (!eu) {
      el.innerHTML = `<div class="page-head"><div><h1>Anotações</h1></div></div>
        <div class="card empty-big"><h2>Cadastre a equipe primeiro</h2><p class="muted">Cada anotação pertence a um funcionário. Cadastre pelo menos um para começar.</p>
        <div class="btns center"><a class="btn primary" href="#profissionais">Cadastrar funcionários</a></div></div>`;
      return;
    }
    const q = busca.toLowerCase().trim();
    const minhas = Store.all('notas').filter((n) => n.autorId === eu.id);
    const comigo = Store.all('notas').filter((n) => n.autorId !== eu.id && Store.podeVer(n, eu.id));
    const lista = (aba === 'minhas' ? minhas : comigo)
      .filter((n) => !q || (n.titulo + ' ' + n.texto).toLowerCase().includes(q))
      .sort((a, b) => (b.fixada - a.fixada) || (b.atualizadaEm || '').localeCompare(a.atualizadaEm || ''));

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Anotações</h1><p class="sub">Anotações de <b>${U.esc(eu.nome)}</b> e as compartilhadas com você</p></div>
        <button class="btn primary" id="nova">＋ Nova anotação</button>
        ${App.quemSelect()}
      </div>
      <div class="toolbar">
        <div class="seg">
          <button class="btn ${aba === 'minhas' ? 'on' : 'ghost'}" data-aba="minhas">Minhas (${minhas.length})</button>
          <button class="btn ${aba === 'compartilhadas' ? 'on' : 'ghost'}" data-aba="compartilhadas">Compartilhadas comigo (${comigo.length})</button>
        </div>
        <input type="search" id="busca" placeholder="Buscar nas anotações" value="${U.esc(busca)}" aria-label="Buscar anotações">
      </div>
      ${lista.length ? `<div class="notas">${lista.map((n) => {
        const a = Store.get('profissionais', n.autorId);
        return `<button type="button" class="nota" data-id="${n.id}" style="background:${U.esc(n.cor)}">
          ${n.fixada ? '<span class="pin" title="Fixada">📌</span>' : ''}
          <b>${U.esc(n.titulo || 'Sem título')}</b>
          <span class="txt">${U.esc(n.texto)}</span>
          <small>${aba === 'minhas' ? U.esc(partilha(n)) : 'De ' + U.esc(a?.nome || '—')} · ${U.fmtDate(U.ymd(new Date(n.atualizadaEm)))}</small>
        </button>`;
      }).join('')}</div>` : `<div class="card empty-big"><h2>${aba === 'minhas' ? 'Nenhuma anotação ainda' : 'Nada compartilhado com você'}</h2>
        <p class="muted">${aba === 'minhas' ? 'Anote lembretes, ideias e pendências. Você escolhe se fica só para você ou se compartilha com a equipe.' : 'Quando alguém da equipe compartilhar uma anotação com você, ela aparece aqui.'}</p></div>`}`;

    el.querySelector('#nova').onclick = () => editar();
    el.querySelectorAll('[data-aba]').forEach((b) => b.onclick = () => { aba = b.dataset.aba; App.refresh(); });
    const inp = el.querySelector('#busca');
    inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; App.refresh(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelectorAll('.nota').forEach((b) => b.onclick = () => (Store.get('notas', b.dataset.id).autorId === eu.id ? editar(b.dataset.id) : ver(b.dataset.id)));
  }

  App.pages.notas = { title: 'Anotações', icon: App.ICONS.notas, render };
})();
