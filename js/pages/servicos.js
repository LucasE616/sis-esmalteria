/* =========================================================
   Serviços — tabela de serviços, duração e preço
   ========================================================= */
(() => {
  function editar(id) {
    const s = id ? Store.get('servicos', id) : { nome: '', categoria: Store.LISTAS.categoriasServico[0], duracao: 60, preco: '', ativo: true };
    U.modal({
      title: id ? 'Editar serviço' : 'Novo serviço',
      body: `<div class="grid2">
        <label class="span2">Nome<input name="nome" value="${U.esc(s.nome)}" required></label>
        <label>Categoria<select name="categoria">${Store.LISTAS.categoriasServico.map((c) => `<option ${c === s.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Duração (min)<input type="number" name="duracao" value="${s.duracao}" min="5" step="5" required></label>
        <label>Preço (R$)<input type="number" name="preco" value="${s.preco}" min="0" step="0.01" required></label>
        <label class="check"><input type="checkbox" name="ativo" ${s.ativo ? 'checked' : ''}> Ativo (aparece na agenda)</label>
      </div>`,
      actions: id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => {
        if (Store.all('agendamentos').some((a) => a.servicoId === id)) return 'Serviço já usado em agendamentos. Desmarque "Ativo" para escondê-lo.';
        close(); U.confirm(`Excluir ${s.nome}?`, () => { Store.remove('servicos', id); App.refresh(); }, 'Excluir');
      } }] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome.';
        Store.upsert('servicos', { ...s, nome: d.nome.trim(), categoria: d.categoria, duracao: Number(d.duracao), preco: Number(d.preco), ativo: !!d.ativo });
        U.toast('Serviço salvo'); App.refresh(); return true;
      },
    });
  }

  function render(el) {
    const todos = Store.all('servicos');
    el.innerHTML = `
      <div class="page-head">
        <div><h1>Serviços e preços</h1><p class="sub">${todos.filter((s) => s.ativo).length} serviço(s) ativo(s)</p></div>
        <button class="btn primary" id="novo">＋ Novo serviço</button>
      </div>
      <div class="svc-grid">
        ${Store.LISTAS.categoriasServico.map((cat) => {
          const it = todos.filter((s) => s.categoria === cat).sort((a, b) => a.nome.localeCompare(b.nome));
          return `<section class="card flush"><header class="card-h pad"><h2>${cat}</h2><span class="muted">${it.length}</span></header>
            ${it.length ? `<ul class="svc">${it.map((s) => `<li><button type="button" data-id="${s.id}" class="${s.ativo ? '' : 'off'}">
              <span>${U.esc(s.nome)}${s.ativo ? '' : ' <em>(inativo)</em>'}</span><span class="muted">${s.duracao} min</span><b>${U.money(s.preco)}</b></button></li>`).join('')}</ul>`
              : '<p class="empty">Nenhum serviço.</p>'}</section>`;
        }).join('')}
      </div>`;
    el.querySelector('#novo').onclick = () => editar();
    el.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => editar(b.dataset.id));
  }

  App.pages.servicos = { title: 'Serviços', icon: App.ICONS.servicos, render };
})();
