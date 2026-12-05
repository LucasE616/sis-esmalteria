/* =========================================================
   Funcionários — equipe, cargo, contato, cor na agenda e comissão
   (rota #profissionais; "atende" = aparece como coluna na agenda)
   ========================================================= */
(() => {
  const CORES = ['#D9665A', '#1F3D2B', '#C48A84', '#7A9E7E', '#B5838D', '#E0A458', '#5C6B9C', '#8E5A4E'];

  function editar(id) {
    const n = Store.all('profissionais').length;
    const p = id ? Store.get('profissionais', id) : { nome: '', cargo: Store.lista('cargo')[0] || '', telefone: '', email: '', especialidades: '',
      cor: CORES[n % CORES.length], comissao: 0, admissao: '', atende: true, ativo: true };
    const { form } = U.modal({
      title: id ? 'Editar funcionário' : 'Novo funcionário',
      body: `<div class="grid2">
        <label class="span2">Nome<input name="nome" value="${U.esc(p.nome)}" required></label>
        ${U.catField('cargo', 'cargo', p.cargo, 'Cargo / função')}
        <label>Telefone / WhatsApp<input name="telefone" value="${U.esc(p.telefone || '')}" inputmode="tel"></label>
        <label>E-mail<input type="email" name="email" value="${U.esc(p.email || '')}"></label>
        <label>Data de admissão<input type="date" name="admissao" value="${U.esc(p.admissao || '')}"></label>
        <label class="span2">Especialidades<input name="especialidades" value="${U.esc(p.especialidades || '')}" placeholder="Ex.: Unhas, Alongamento"></label>
        <label>Comissão sobre serviços (%)<input type="number" name="comissao" value="${p.comissao}" min="0" max="100" step="1"></label>
        <label>Cor na agenda<input type="color" name="cor" value="${U.esc(p.cor)}"></label>
        <label class="check span2"><input type="checkbox" name="atende" ${p.atende !== false ? 'checked' : ''}> Atende clientes (tem coluna na agenda)</label>
        <label class="check span2"><input type="checkbox" name="ativo" ${p.ativo ? 'checked' : ''}> Ativo</label>
      </div>`,
      actions: id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => {
        if (Store.all('agendamentos').some((a) => a.profissionalId === id)) return 'Este funcionário tem agendamentos. Desmarque "Ativo" para escondê-lo.';
        close(); U.confirm(`Excluir ${p.nome}?`, () => { Store.remove('profissionais', id); App.refresh(); }, 'Excluir');
      } }] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome.';
        if (d.cargo === '__nova' && !d.cargoNova.trim()) return 'Informe o nome do novo cargo.';
        Store.upsert('profissionais', { ...p, nome: d.nome.trim(), cargo: U.catValue(d, 'cargo', 'cargo'), telefone: d.telefone.trim(), email: d.email.trim(),
          admissao: d.admissao, especialidades: d.especialidades, comissao: Number(d.comissao) || 0, cor: d.cor, atende: !!d.atende, ativo: !!d.ativo });
        U.toast('Funcionário salvo'); App.refresh(); return true;
      },
    });
    U.catBind(form, 'cargo');
  }

  function render(el) {
    const t = U.today(), ini = U.monthStart(t), fim = U.monthEnd(t);
    const feitos = Store.all('agendamentos').filter((a) => a.status === 'concluido' && a.data >= ini && a.data <= fim);
    const equipe = Store.all('profissionais');
    el.innerHTML = `
      <div class="page-head">
        <div><h1>Funcionários</h1><p class="sub">${equipe.length ? `Produção e comissão de ${U.MESES[Number(t.slice(5, 7)) - 1]}` : 'Cadastre a equipe da esmalteria'}</p></div>
        <div class="btns"><button class="btn ghost" id="cargos">Cargos</button><button class="btn primary" id="nova">＋ Novo funcionário</button></div>
      </div>
      ${equipe.length ? `<div class="pro-grid">
        ${equipe.map((p) => {
          const meus = feitos.filter((a) => a.profissionalId === p.id);
          const prod = meus.reduce((s, a) => s + Number(a.valor), 0);
          const hoje = Store.all('agendamentos').filter((a) => a.data === t && a.profissionalId === p.id && !['cancelado', 'faltou'].includes(a.status)).length;
          return `<button type="button" class="card pro ${p.ativo ? '' : 'off'}" data-id="${p.id}" style="--pc:${U.esc(p.cor)}">
            <span class="avatar">${U.esc(p.nome.charAt(0))}</span>
            <h2>${U.esc(p.nome)}${p.ativo ? '' : ' <em>(inativo)</em>'}</h2>
            <p class="muted">${U.esc(p.cargo || 'Sem cargo')}${p.atende === false ? ' · não atende na agenda' : ''}</p>
            ${p.especialidades ? `<p class="muted">${U.esc(p.especialidades)}</p>` : ''}
            <dl><div><dt>Hoje</dt><dd>${hoje}</dd></div><div><dt>No mês</dt><dd>${meus.length}</dd></div>
              <div><dt>Produção</dt><dd>${U.money(prod)}</dd></div><div><dt>Comissão ${p.comissao}%</dt><dd>${U.money(prod * p.comissao / 100)}</dd></div></dl>
          </button>`;
        }).join('')}
      </div>` : `<div class="card empty-big"><h2>Nenhum funcionário cadastrado</h2>
        <p class="muted">Cadastre quem trabalha na esmalteria. Quem atende clientes ganha uma coluna própria na agenda.</p>
        <div class="btns center"><button class="btn primary" id="nova2">＋ Primeiro funcionário</button></div></div>`}`;
    el.querySelector('#nova').onclick = () => editar();
    el.querySelector('#nova2')?.addEventListener('click', () => editar());
    el.querySelector('#cargos').onclick = () => App.editarLista('cargo');
    el.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => editar(b.dataset.id));
  }

  App.pages.profissionais = { title: 'Funcionários', icon: App.ICONS.profissionais, render };
})();
