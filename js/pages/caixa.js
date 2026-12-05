/* =========================================================
   Caixa — entradas e saídas de dinheiro
   Entradas de atendimento são lançadas automaticamente ao
   "Concluir e receber" na agenda.
   ========================================================= */
(() => {
  let periodo = 'mes';            // hoje | semana | mes | custom
  let de = U.monthStart(U.today()), ate = U.today();
  let tipo = '';                  // '' | entrada | saida

  function intervalo() {
    const t = U.today();
    if (periodo === 'hoje') return [t, t];
    if (periodo === 'semana') return [U.weekStart(t), U.addDays(U.weekStart(t), 6)];
    if (periodo === 'mes') return [U.monthStart(t), U.monthEnd(t)];
    return [de, ate];
  }

  function lancar(t, id) {
    const L = Store.LISTAS;
    const m = id ? Store.get('caixa', id) : { tipo: t, data: U.today(), descricao: '', categoria: '', forma: 'Pix', valor: '' };
    const cats = m.tipo === 'entrada' ? L.categoriasEntrada : L.categoriasSaida;
    const ligado = !!m.agendamentoId;
    U.modal({
      title: `${id ? 'Editar' : 'Nova'} ${m.tipo === 'entrada' ? 'entrada' : 'saída'}`,
      body: `<div class="grid2">
        <label class="span2">Descrição<input name="descricao" value="${U.esc(m.descricao)}" required placeholder="${m.tipo === 'entrada' ? 'Ex.: venda de esmalte' : 'Ex.: compra de géis'}"></label>
        <label>Valor (R$)<input type="number" name="valor" value="${m.valor}" min="0.01" step="0.01" required></label>
        <label>Data<input type="date" name="data" value="${m.data}" required></label>
        <label>Categoria<select name="categoria">${cats.map((c) => `<option ${c === m.categoria ? 'selected' : ''}>${c}</option>`).join('')}</select></label>
        <label>Forma de pagamento<select name="forma">${L.formasPagamento.map((f) => `<option ${f === m.forma ? 'selected' : ''}>${f}</option>`).join('')}</select></label>
      </div>
      ${ligado ? '<p class="hint">Lançamento gerado por um atendimento. Para removê-lo, reabra o atendimento na agenda.</p>' : ''}`,
      actions: id && !ligado ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => { close(); U.confirm('Excluir este lançamento?', () => { Store.remove('caixa', id); App.refresh(); U.toast('Lançamento excluído'); }, 'Excluir'); } }] : [],
      onSubmit: (f, d) => {
        if (!d.descricao.trim()) return 'Informe a descrição.';
        if (!(Number(d.valor) > 0)) return 'Informe um valor maior que zero.';
        Store.upsert('caixa', { ...m, descricao: d.descricao.trim(), valor: Number(d.valor), data: d.data, categoria: d.categoria, forma: d.forma });
        U.toast('Lançamento salvo'); App.refresh(); return true;
      },
    });
  }

  function render(el) {
    const [ini, fim] = intervalo();
    const lista = Store.all('caixa').filter((m) => m.data >= ini && m.data <= fim)
      .sort((a, b) => b.data.localeCompare(a.data) || (b.criadoEm || '').localeCompare(a.criadoEm || ''));
    const ent = lista.filter((m) => m.tipo === 'entrada').reduce((s, m) => s + Number(m.valor), 0);
    const sai = lista.filter((m) => m.tipo === 'saida').reduce((s, m) => s + Number(m.valor), 0);
    const porForma = Store.LISTAS.formasPagamento.map((f) => [f, lista.filter((m) => m.tipo === 'entrada' && m.forma === f).reduce((s, m) => s + Number(m.valor), 0)]);
    const maxF = Math.max(...porForma.map((x) => x[1]), 1);
    const visiveis = lista.filter((m) => !tipo || m.tipo === tipo);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Caixa</h1><p class="sub">${U.fmtDate(ini)} a ${U.fmtDate(fim)}</p></div>
        <div class="btns"><button class="btn accent" id="ent">＋ Entrada</button><button class="btn ghost" id="sai">− Saída</button></div>
      </div>
      <div class="toolbar">
        <div class="seg">${[['hoje', 'Hoje'], ['semana', 'Semana'], ['mes', 'Mês'], ['custom', 'Período']].map(([k, v]) =>
          `<button class="btn ${periodo === k ? 'on' : 'ghost'}" data-p="${k}">${v}</button>`).join('')}</div>
        ${periodo === 'custom' ? `<input type="date" id="de" value="${de}" aria-label="De"><input type="date" id="ate" value="${ate}" aria-label="Até">` : ''}
        <select id="tipo" aria-label="Tipo"><option value="">Entradas e saídas</option><option value="entrada" ${tipo === 'entrada' ? 'selected' : ''}>Só entradas</option><option value="saida" ${tipo === 'saida' ? 'selected' : ''}>Só saídas</option></select>
      </div>

      <section class="kpis three">
        <div class="kpi in"><span>Entradas</span><strong>${U.money(ent)}</strong></div>
        <div class="kpi out"><span>Saídas</span><strong>${U.money(sai)}</strong></div>
        <div class="kpi hl"><span>Saldo</span><strong>${U.money(ent - sai)}</strong></div>
      </section>

      <div class="cols wide-left">
        <section class="card flush">
          ${visiveis.length ? `<table class="stack rows"><thead><tr><th>Data</th><th>Descrição</th><th>Categoria</th><th>Forma</th><th class="num">Valor</th></tr></thead><tbody>
            ${visiveis.map((m) => `<tr data-id="${m.id}" tabindex="0"><td>${U.fmtDate(m.data)}</td><td>${U.esc(m.descricao)}</td><td>${U.esc(m.categoria)}</td><td>${U.esc(m.forma)}</td>
              <td class="num ${m.tipo}">${m.tipo === 'saida' ? '− ' : '+ '}${U.money(m.valor)}</td></tr>`).join('')}
          </tbody></table>` : '<p class="empty">Nenhum lançamento no período.</p>'}
        </section>
        <section class="card">
          <header class="card-h"><h2>Entradas por forma de pagamento</h2></header>
          <div class="bars">${porForma.map(([f, v]) => `<div class="bar"><span>${f}</span><div class="track"><i style="width:${(v / maxF) * 100}%"></i></div><b>${U.money(v)}</b></div>`).join('')}</div>
        </section>
      </div>`;

    el.querySelector('#ent').onclick = () => lancar('entrada');
    el.querySelector('#sai').onclick = () => lancar('saida');
    el.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { periodo = b.dataset.p; App.refresh(); });
    el.querySelector('#de')?.addEventListener('change', (e) => { de = e.target.value; App.refresh(); });
    el.querySelector('#ate')?.addEventListener('change', (e) => { ate = e.target.value; App.refresh(); });
    el.querySelector('#tipo').onchange = (e) => { tipo = e.target.value; App.refresh(); };
    el.querySelectorAll('tr[data-id]').forEach((tr) => {
      tr.onclick = () => lancar(null, tr.dataset.id);
      tr.onkeydown = (e) => { if (e.key === 'Enter') lancar(null, tr.dataset.id); };
    });
  }

  App.pages.caixa = { title: 'Caixa', icon: App.ICONS.caixa, render };
})();
