/* =========================================================
   Profissionais — equipe, cor na agenda e comissão
   ========================================================= */
(() => {
  function editar(id) {
    const p = id ? Store.get('profissionais', id) : { nome: '', especialidades: '', cor: '#D9665A', comissao: 40, ativo: true };
    U.modal({
      title: id ? 'Editar profissional' : 'Nova profissional',
      body: `<div class="grid2">
        <label class="span2">Nome<input name="nome" value="${U.esc(p.nome)}" required></label>
        <label class="span2">Especialidades<input name="especialidades" value="${U.esc(p.especialidades)}" placeholder="Ex.: Unhas, Alongamento"></label>
        <label>Comissão (%)<input type="number" name="comissao" value="${p.comissao}" min="0" max="100" step="1"></label>
        <label>Cor na agenda<input type="color" name="cor" value="${U.esc(p.cor)}"></label>
        <label class="check span2"><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}> Ativa (aparece na agenda)</label>
      </div>`,
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome.';
        Store.upsert('profissionais', { ...p, nome: d.nome.trim(), especialidades: d.especialidades, comissao: Number(d.comissao) || 0, cor: d.cor, ativo: !!d.ativo });
        U.toast('Profissional salva'); App.refresh(); return true;
      },
    });
  }

  function render(el) {
    const t = U.today(), ini = U.monthStart(t), fim = U.monthEnd(t);
    const feitos = Store.all('agendamentos').filter((a) => a.status === 'concluido' && a.data >= ini && a.data <= fim);
    el.innerHTML = `
      <div class="page-head">
        <div><h1>Profissionais</h1><p class="sub">Produção e comissão de ${U.MESES[Number(t.slice(5, 7)) - 1]}</p></div>
        <button class="btn primary" id="nova">＋ Nova profissional</button>
      </div>
      <div class="pro-grid">
        ${Store.all('profissionais').map((p) => {
          const meus = feitos.filter((a) => a.profissionalId === p.id);
          const prod = meus.reduce((s, a) => s + Number(a.valor), 0);
          const hoje = Store.all('agendamentos').filter((a) => a.data === t && a.profissionalId === p.id && !['cancelado', 'faltou'].includes(a.status)).length;
          return `<button type="button" class="card pro ${p.ativo ? '' : 'off'}" data-id="${p.id}" style="--pc:${U.esc(p.cor)}">
            <span class="avatar">${U.esc(p.nome.charAt(0))}</span>
            <h2>${U.esc(p.nome)}${p.ativo ? '' : ' <em>(inativa)</em>'}</h2>
            <p class="muted">${U.esc(p.especialidades || '—')}</p>
            <dl><div><dt>Hoje</dt><dd>${hoje}</dd></div><div><dt>No mês</dt><dd>${meus.length}</dd></div>
              <div><dt>Produção</dt><dd>${U.money(prod)}</dd></div><div><dt>Comissão ${p.comissao}%</dt><dd>${U.money(prod * p.comissao / 100)}</dd></div></dl>
          </button>`;
        }).join('')}
      </div>`;
    el.querySelector('#nova').onclick = () => editar();
    el.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => editar(b.dataset.id));
  }

  App.pages.profissionais = { title: 'Profissionais', icon: App.ICONS.profissionais, render };
})();
