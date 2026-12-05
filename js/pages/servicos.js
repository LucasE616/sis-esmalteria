/* =========================================================
   Serviços — serviços por categoria, duração e preço
   Categorias: Configurações → Categorias (ou "＋ Nova…" no formulário)
   ========================================================= */
(() => {
  function editar(id, catInicial = '') {
    const s = id ? Store.get('servicos', id) : { nome: '', categoria: catInicial || Store.lista('servico')[0] || '', duracao: 60, preco: '', descricao: '', ativo: true };
    const { form } = U.modal({
      title: id ? 'Editar serviço' : 'Novo serviço',
      body: `<div class="grid2">
        <label class="span2">Nome do serviço<input name="nome" value="${U.esc(s.nome)}" required placeholder="Ex.: Esmaltação em gel"></label>
        ${U.catField('categoria', 'servico', s.categoria, 'Categoria')}
        <label>Duração (min)<input type="number" name="duracao" value="${s.duracao}" min="5" step="5" required></label>
        <label>Preço (R$)<input type="number" name="preco" value="${s.preco}" min="0" step="0.01" required></label>
        <label class="check"><input type="checkbox" name="ativo" ${s.ativo ? 'checked' : ''}> Ativo (aparece na agenda)</label>
        <label class="span2">Descrição (opcional)<textarea name="descricao" rows="2">${U.esc(s.descricao || '')}</textarea></label>
      </div>`,
      actions: id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => {
        if (Store.all('agendamentos').some((a) => a.servicoId === id)) return 'Serviço já usado em agendamentos. Desmarque "Ativo" para escondê-lo.';
        close(); U.confirm(`Excluir ${s.nome}?`, () => { Store.remove('servicos', id); App.refresh(); }, 'Excluir');
      } }] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome do serviço.';
        if (d.categoria === '__nova' && !d.categoriaNova.trim()) return 'Informe o nome da nova categoria.';
        if (!(Number(d.duracao) > 0)) return 'Informe a duração.';
        Store.upsert('servicos', { ...s, nome: d.nome.trim(), categoria: U.catValue(d, 'categoria', 'servico'), duracao: Number(d.duracao),
          preco: Number(d.preco) || 0, descricao: d.descricao, ativo: !!d.ativo });
        U.toast('Serviço salvo'); App.refresh(); return true;
      },
    });
    U.catBind(form, 'categoria');
  }

  function render(el) {
    const todos = Store.all('servicos');
    const cats = Store.lista('servico');
    const semCat = todos.filter((s) => !cats.includes(s.categoria));
    const blocos = [...cats.map((c) => [c, todos.filter((s) => s.categoria === c)]), ...(semCat.length ? [['', semCat]] : [])];

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Serviços e preços</h1><p class="sub">${todos.filter((s) => s.ativo).length} serviço(s) ativo(s) em ${cats.length} categoria(s)</p></div>
        <div class="btns"><button class="btn ghost" id="cats">Categorias</button><button class="btn primary" id="novo">＋ Novo serviço</button></div>
      </div>
      ${!blocos.length ? `<div class="card empty-big">
          <h2>Nenhum serviço cadastrado</h2>
          <p class="muted">Comece criando as categorias (ex.: Unhas, Alongamento, Cabelos) e depois os serviços de cada uma, com duração e preço.</p>
          <div class="btns center"><button class="btn ghost" id="cats2">Criar categorias</button><button class="btn primary" id="novo2">＋ Primeiro serviço</button></div>
        </div>` : `<div class="svc-grid">
        ${blocos.map(([cat, it]) => `<section class="card flush"><header class="card-h pad"><h2>${U.esc(cat || 'Sem categoria')}</h2>
            ${cat ? `<button class="link" data-add="${U.esc(cat)}">＋ Adicionar</button>` : ''}</header>
            ${it.length ? `<ul class="svc">${it.sort((a, b) => a.nome.localeCompare(b.nome)).map((s) => `<li><button type="button" data-id="${s.id}" class="${s.ativo ? '' : 'off'}">
              <span>${U.esc(s.nome)}${s.ativo ? '' : ' <em>(inativo)</em>'}</span><span class="muted">${s.duracao} min</span><b>${U.money(s.preco)}</b></button></li>`).join('')}</ul>`
              : '<p class="empty">Nenhum serviço nesta categoria.</p>'}</section>`).join('')}
      </div>`}`;
    const novo = () => editar();
    el.querySelector('#novo').onclick = novo;
    el.querySelector('#novo2')?.addEventListener('click', novo);
    el.querySelector('#cats').onclick = () => App.editarLista('servico');
    el.querySelector('#cats2')?.addEventListener('click', () => App.editarLista('servico'));
    el.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => editar(b.dataset.id));
    el.querySelectorAll('[data-add]').forEach((b) => b.onclick = () => editar(null, b.dataset.add));
  }

  App.pages.servicos = { title: 'Serviços', icon: App.ICONS.servicos, render };
})();
