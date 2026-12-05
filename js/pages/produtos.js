/* =========================================================
   Produtos — cadastro, estoque, venda e reposição
   Venda   → baixa o estoque e lança entrada no caixa
   Reposição → soma ao estoque e (opcional) lança saída no caixa
   ========================================================= */
(() => {
  let busca = '', filtroCat = '', soBaixo = false;
  const baixo = (p) => Number(p.estoque) <= Number(p.minimo || 0);

  function editar(id) {
    const p = id ? Store.get('produtos', id) : { nome: '', codigo: '', categoria: Store.lista('produto')[0] || '', custo: '', preco: '', estoque: 0, minimo: 0, ativo: true };
    const movs = id ? Store.movimentosProduto(id).slice(0, 8) : [];
    const ROT = { venda: 'Venda', reposicao: 'Reposição', ajuste: 'Ajuste' };
    const { form } = U.modal({
      title: id ? 'Editar produto' : 'Novo produto', wide: !!id,
      body: `<div class="grid2">
        <label class="span2">Nome do produto<input name="nome" value="${U.esc(p.nome)}" required placeholder="Ex.: Óleo de cutícula 15ml"></label>
        ${U.catField('categoria', 'produto', p.categoria, 'Categoria')}
        <label>Código / marca (opcional)<input name="codigo" value="${U.esc(p.codigo || '')}"></label>
        <label>Custo unitário (R$)<input type="number" name="custo" value="${p.custo}" min="0" step="0.01"></label>
        <label>Preço de venda (R$)<input type="number" name="preco" value="${p.preco}" min="0" step="0.01"></label>
        ${id ? `<label>Estoque atual<input value="${p.estoque}" disabled></label>` : '<label>Estoque inicial<input type="number" name="estoque" value="0" step="1"></label>'}
        <label>Estoque mínimo (alerta)<input type="number" name="minimo" value="${p.minimo || 0}" min="0" step="1"></label>
        <label class="check span2"><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}> Ativo (disponível para venda)</label>
      </div>
      ${id ? `<h3>Movimentações</h3>${movs.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Tipo</th><th class="num">Qtd</th><th class="num">Valor</th></tr></thead><tbody>
        ${movs.map((m) => `<tr><td>${U.fmtDate(m.data)}</td><td>${ROT[m.tipo]}${m.obs ? ' · ' + U.esc(m.obs) : ''}</td>
          <td class="num">${m.tipo === 'venda' ? '−' : m.qtd < 0 ? '' : '+'}${m.qtd}</td><td class="num">${m.valor ? U.money(m.valor) : '—'}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="empty">Nenhuma movimentação ainda.</p>'}` : ''}`,
      actions: id ? [
        { label: 'Ajustar estoque', onClick: (f, close) => { close(); ajustar(id); } },
        { label: 'Excluir', cls: 'danger', onClick: (f, close) => {
          if (Store.movimentosProduto(id).length) return 'Produto com movimentações. Desmarque "Ativo" para escondê-lo.';
          close(); U.confirm(`Excluir ${p.nome}?`, () => { Store.remove('produtos', id); App.refresh(); }, 'Excluir');
        } },
      ] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome do produto.';
        if (d.categoria === '__nova' && !d.categoriaNova.trim()) return 'Informe o nome da nova categoria.';
        const novo = !id;
        const salvo = Store.upsert('produtos', { ...p, nome: d.nome.trim(), codigo: d.codigo.trim(), categoria: U.catValue(d, 'categoria', 'produto'),
          custo: Number(d.custo) || 0, preco: Number(d.preco) || 0, minimo: Number(d.minimo) || 0, ativo: !!d.ativo, ...(novo ? { estoque: 0 } : {}) });
        if (novo && Number(d.estoque)) Store.movimentarEstoque({ produtoId: salvo.id, tipo: 'ajuste', qtd: Number(d.estoque), obs: 'Estoque inicial' });
        U.toast('Produto salvo'); App.refresh(); return true;
      },
    });
    U.catBind(form, 'categoria');
  }

  function ajustar(id) {
    const p = Store.get('produtos', id);
    U.modal({
      title: `Ajustar estoque · ${p.nome}`,
      body: `<div class="grid2"><label>Quantidade contada<input type="number" name="qtd" value="${p.estoque}" step="1" required></label>
        <label>Motivo<input name="obs" placeholder="Ex.: inventário, perda, uso interno"></label></div>
        <p class="hint">Hoje o sistema registra ${p.estoque} unidade(s). O ajuste não mexe no caixa.</p>`,
      onSubmit: (f, d) => {
        const delta = Number(d.qtd) - Number(p.estoque);
        if (!delta) return true;
        Store.movimentarEstoque({ produtoId: id, tipo: 'ajuste', qtd: delta, obs: d.obs || 'Ajuste' });
        U.toast('Estoque ajustado'); App.refresh(); return true;
      },
    });
  }

  function vender(id = '') {
    const prods = Store.all('produtos').filter((p) => p.ativo);
    if (!prods.length) return U.toast('Cadastre um produto primeiro');
    const clientes = [...Store.all('clientes')].sort((a, b) => a.nome.localeCompare(b.nome));
    const p0 = Store.get('produtos', id) || prods[0];
    const { form } = U.modal({
      title: 'Vender produto',
      body: `<div class="grid2">
        <label class="span2">Produto<select name="produtoId">${U.opts(prods, p0.id, (p) => `${p.nome} — ${U.money(p.preco)} (estoque ${p.estoque})`)}</select></label>
        <label>Quantidade<input type="number" name="qtd" value="1" min="1" step="1" required></label>
        <label>Valor total (R$)<input type="number" name="valor" value="${p0.preco}" min="0" step="0.01" required></label>
        <label>Forma de pagamento<select name="forma">${U.optList(Store.lista('pagamento'))}</select></label>
        <label>Data<input type="date" name="data" value="${U.today()}"></label>
        <label class="span2">Cliente (opcional)<select name="clienteId"><option value="">—</option>${U.opts(clientes, '')}</select></label>
      </div>`,
      submit: 'Registrar venda',
      onSubmit: (f, d) => {
        const p = Store.get('produtos', d.produtoId), q = Number(d.qtd);
        if (!(q > 0)) return 'Informe a quantidade.';
        if (q > Number(p.estoque)) return `Estoque insuficiente: há ${p.estoque} unidade(s) de ${p.nome}.`;
        Store.movimentarEstoque({ produtoId: p.id, tipo: 'venda', qtd: q, valor: Number(d.valor), forma: d.forma, data: d.data, clienteId: d.clienteId });
        U.toast(`Venda registrada · ${U.money(d.valor)} no caixa`); App.refresh(); return true;
      },
    });
    const recalcular = () => { const p = Store.get('produtos', form.elements.produtoId.value); form.elements.valor.value = (p.preco * Number(form.elements.qtd.value || 0)).toFixed(2); };
    form.elements.produtoId.addEventListener('change', recalcular);
    form.elements.qtd.addEventListener('input', recalcular);
  }

  function repor(id) {
    const p = Store.get('produtos', id);
    const { form } = U.modal({
      title: `Repor estoque · ${p.nome}`,
      body: `<div class="grid2">
        <label>Quantidade comprada<input type="number" name="qtd" value="1" min="1" step="1" required></label>
        <label>Custo total (R$)<input type="number" name="valor" value="${p.custo || 0}" min="0" step="0.01"></label>
        <label>Forma de pagamento<select name="forma">${U.optList(Store.lista('pagamento'))}</select></label>
        <label>Data<input type="date" name="data" value="${U.today()}"></label>
        <label class="span2">Fornecedor / observação<input name="obs"></label>
        <label class="check span2"><input type="checkbox" name="caixa" checked> Lançar como saída no caixa</label>
      </div>`,
      submit: 'Registrar reposição',
      onSubmit: (f, d) => {
        if (!(Number(d.qtd) > 0)) return 'Informe a quantidade.';
        Store.movimentarEstoque({ produtoId: id, tipo: 'reposicao', qtd: Number(d.qtd), valor: Number(d.valor), forma: d.forma, data: d.data, obs: d.obs, lancarCaixa: !!d.caixa });
        U.toast('Estoque atualizado'); App.refresh(); return true;
      },
    });
    form.elements.qtd.addEventListener('input', () => { form.elements.valor.value = ((p.custo || 0) * Number(form.elements.qtd.value || 0)).toFixed(2); });
  }

  function render(el) {
    const todos = Store.all('produtos');
    const q = busca.toLowerCase().trim();
    const lista = todos.filter((p) => (!q || p.nome.toLowerCase().includes(q) || (p.codigo || '').toLowerCase().includes(q)) &&
      (!filtroCat || p.categoria === filtroCat) && (!soBaixo || baixo(p))).sort((a, b) => a.nome.localeCompare(b.nome));
    const ativos = todos.filter((p) => p.ativo);
    const unid = ativos.reduce((s, p) => s + Math.max(Number(p.estoque), 0), 0);
    const valorEst = ativos.reduce((s, p) => s + Math.max(Number(p.estoque), 0) * Number(p.custo || 0), 0);
    const alerta = ativos.filter(baixo).length;
    const ini = U.monthStart(U.today());
    const vendasMes = Store.all('estoque').filter((m) => m.tipo === 'venda' && m.data >= ini).reduce((s, m) => s + Number(m.valor), 0);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Produtos e estoque</h1><p class="sub">${todos.length ? `${ativos.length} produto(s) ativo(s)` : 'Cadastre os produtos que vende ou usa'}</p></div>
        <div class="btns"><button class="btn ghost" id="cats">Categorias</button><button class="btn accent" id="vender">Vender</button><button class="btn primary" id="novo">＋ Novo produto</button></div>
      </div>
      ${todos.length ? `
      <section class="kpis">
        <div class="kpi"><span>Unidades em estoque</span><strong>${unid}</strong><small>${ativos.length} produto(s)</small></div>
        <div class="kpi"><span>Valor em estoque (custo)</span><strong>${U.money(valorEst)}</strong></div>
        <div class="kpi ${alerta ? 'warn' : ''}"><span>Estoque baixo</span><strong>${alerta}</strong><small>no mínimo ou abaixo</small></div>
        <div class="kpi hl"><span>Vendas no mês</span><strong>${U.money(vendasMes)}</strong></div>
      </section>
      <div class="toolbar">
        <input type="search" id="busca" placeholder="Buscar produto ou código" value="${U.esc(busca)}" aria-label="Buscar produto">
        <select id="fcat" aria-label="Categoria"><option value="">Todas as categorias</option>${U.optList(Store.lista('produto'), filtroCat)}</select>
        <label class="check"><input type="checkbox" id="baixo" ${soBaixo ? 'checked' : ''}> Só estoque baixo</label>
      </div>
      <section class="card flush">
        ${lista.length ? `<table class="stack rows"><thead><tr><th>Produto</th><th>Categoria</th><th class="num">Estoque</th><th class="num">Custo</th><th class="num">Preço</th><th class="num">Margem</th><th></th></tr></thead><tbody>
        ${lista.map((p) => `<tr data-id="${p.id}" tabindex="0" class="${p.ativo ? '' : 'off'}">
          <td><b>${U.esc(p.nome)}</b>${p.codigo ? ` <span class="muted">${U.esc(p.codigo)}</span>` : ''}${p.ativo ? '' : ' <em>(inativo)</em>'}</td>
          <td>${U.esc(p.categoria || '—')}</td>
          <td class="num">${baixo(p) ? `<span class="badge st-faltou">${p.estoque}</span>` : p.estoque}</td>
          <td class="num">${U.money(p.custo)}</td><td class="num">${U.money(p.preco)}</td>
          <td class="num">${p.preco ? Math.round(((p.preco - (p.custo || 0)) / p.preco) * 100) + '%' : '—'}</td>
          <td class="acts"><button class="link" data-vender="${p.id}">Vender</button><button class="link" data-repor="${p.id}">Repor</button></td></tr>`).join('')}
        </tbody></table>` : '<p class="empty">Nenhum produto encontrado.</p>'}
      </section>` : `<div class="card empty-big"><h2>Nenhum produto cadastrado</h2>
        <p class="muted">Cadastre os produtos que a esmalteria vende (esmaltes, óleos, cremes) ou usa nos atendimentos, com custo, preço e estoque mínimo para receber alertas.</p>
        <div class="btns center"><button class="btn ghost" id="cats2">Criar categorias</button><button class="btn primary" id="novo2">＋ Primeiro produto</button></div></div>`}`;

    el.querySelector('#novo').onclick = () => editar();
    el.querySelector('#novo2')?.addEventListener('click', () => editar());
    el.querySelector('#vender').onclick = () => vender();
    el.querySelector('#cats').onclick = () => App.editarLista('produto');
    el.querySelector('#cats2')?.addEventListener('click', () => App.editarLista('produto'));
    const inp = el.querySelector('#busca');
    if (inp) inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; App.refresh(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelector('#fcat')?.addEventListener('change', (e) => { filtroCat = e.target.value; App.refresh(); });
    el.querySelector('#baixo')?.addEventListener('change', (e) => { soBaixo = e.target.checked; App.refresh(); });
    el.querySelectorAll('[data-vender]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); vender(b.dataset.vender); });
    el.querySelectorAll('[data-repor]').forEach((b) => b.onclick = (e) => { e.stopPropagation(); repor(b.dataset.repor); });
    el.querySelectorAll('tr[data-id]').forEach((tr) => {
      tr.onclick = () => editar(tr.dataset.id);
      tr.onkeydown = (e) => { if (e.key === 'Enter' && e.target === tr) editar(tr.dataset.id); };
    });
  }

  App.pages.produtos = { title: 'Produtos', icon: App.ICONS.produtos, render };
})();
