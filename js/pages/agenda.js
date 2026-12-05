/* =========================================================
   Agenda — visão do dia em colunas por profissional
   Também expõe App.agendar() e App.receber(), usados por outras telas.
   ========================================================= */
(() => {
  const ROW = 44;          // altura (px) de cada intervalo de 30 min
  let dia = U.today();     // dia exibido
  let filtroProf = '';     // '' = todas

  /* ---------- Formulário de agendamento (novo / editar) ---------- */
  App.agendar = function (pre = {}) {
    const ag = pre.id ? { ...Store.get('agendamentos', pre.id) } : {
      clienteId: pre.clienteId || '', servicoId: '', profissionalId: pre.profissionalId || '',
      data: pre.data || dia, hora: pre.hora || '09:00', duracao: 60, valor: '', status: 'agendado', obs: '',
    };
    const clientes = [...Store.all('clientes')].sort((a, b) => a.nome.localeCompare(b.nome));
    const servs = Store.all('servicos').filter((s) => s.ativo || s.id === ag.servicoId);
    const profs = Store.all('profissionais').filter((p) => (p.ativo && p.atende !== false) || p.id === ag.profissionalId);
    const cats = Store.lista('servico');
    const grupos = [...cats, ''].map((cat) => {
      const it = servs.filter((s) => (cat ? s.categoria === cat : !cats.includes(s.categoria)));
      return it.length ? `<optgroup label="${U.esc(cat || 'Outros')}">${U.opts(it, ag.servicoId, (s) => `${s.nome} — ${U.money(s.preco)}`)}</optgroup>` : '';
    }).join('');
    const cli = Store.get('clientes', ag.clienteId);
    const sv = Store.get('servicos', ag.servicoId);
    const prof = Store.get('profissionais', ag.profissionalId);
    const mConf = U.modelo('confirmacao');
    const msg = cli && sv && mConf ? U.preencher(mConf.texto, { cliente: cli.nome, servico: sv.nome, data: U.fmtShort(ag.data), hora: ag.hora, profissional: prof?.nome || '' }) : '';

    const body = `
      ${!servs.length || !profs.length ? `<p class="note">Antes de agendar, cadastre ${!servs.length ? '<a href="#servicos" data-close>serviços</a>' : ''}${!servs.length && !profs.length ? ' e ' : ''}${!profs.length ? '<a href="#profissionais" data-close>funcionários</a>' : ''}.</p>` : ''}
      <div class="grid2">
        <label class="span2">Cliente
          <select name="clienteId" required>
            <option value="">Selecione…</option>
            <option value="__nova">＋ Nova cliente</option>
            ${U.opts(clientes, ag.clienteId)}
          </select>
        </label>
        <div class="span2 grid2 nova-cli" hidden>
          <label>Nome da nova cliente<input name="novoNome" autocomplete="off"></label>
          <label>Telefone / WhatsApp<input name="novoTel" inputmode="tel" placeholder="(12) 99999-9999"></label>
        </div>
        <label class="span2">Serviço
          <select name="servicoId" required><option value="">Selecione…</option>${grupos}</select>
        </label>
        <label>Profissional<select name="profissionalId" required><option value="">Selecione…</option>${U.opts(profs, ag.profissionalId)}</select></label>
        <label>Status<select name="status">${Object.entries(Store.STATUS).map(([k, v]) => `<option value="${k}" ${k === ag.status ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
        <label>Data<input type="date" name="data" value="${ag.data}" required></label>
        <label>Horário<input type="time" name="hora" value="${ag.hora}" step="900" required></label>
        <label>Duração (min)<input type="number" name="duracao" value="${ag.duracao}" min="5" step="5"></label>
        <label>Valor (R$)<input type="number" name="valor" value="${ag.valor}" min="0" step="0.01"></label>
        <label class="span2">Observações<textarea name="obs" rows="2" placeholder="Cor desejada, referência, alergias…">${U.esc(ag.obs)}</textarea></label>
      </div>
      ${msg && cli.telefone ? `<p class="hint"><a href="${U.esc(U.zap(cli.telefone, msg))}" target="_blank" rel="noopener">Enviar confirmação pelo WhatsApp</a> · <button type="button" class="link" data-zap-outro>outra mensagem</button> · ${U.esc(cli.telefone)}</p>` : ''}
      ${ag.status === 'concluido' ? `<p class="hint ok">Pago via ${U.esc(ag.pagamento || '—')} · ${U.money(ag.valor)} lançado no caixa.</p>` : ''}`;

    const actions = [];
    if (ag.id) {
      if (ag.status !== 'concluido') actions.push({ label: 'Concluir e receber', cls: 'accent', onClick: (f, close) => { close(); App.receber(ag.id); } });
      else actions.push({ label: 'Reabrir', onClick: (f, close) => { Store.reabrir(ag.id); close(); U.toast('Atendimento reaberto e entrada removida do caixa'); App.refresh(); } });
      actions.push({ label: 'Excluir', cls: 'danger', onClick: (f, close) => { close(); U.confirm('Excluir este agendamento?', () => { if (ag.movId) Store.remove('caixa', ag.movId); Store.remove('agendamentos', ag.id); App.refresh(); U.toast('Agendamento excluído'); }, 'Excluir'); } });
    }

    const { form } = U.modal({
      title: ag.id ? 'Editar agendamento' : 'Novo agendamento', body, actions, submit: ag.id ? 'Salvar' : 'Agendar',
      onSubmit: (f, d) => {
        let clienteId = d.clienteId;
        if (clienteId === '__nova') {
          if (!d.novoNome.trim()) return 'Informe o nome da nova cliente.';
          clienteId = Store.upsert('clientes', { nome: d.novoNome.trim(), telefone: d.novoTel.trim(), nascimento: '', obs: '' }).id;
        }
        if (!clienteId || !d.servicoId || !d.profissionalId) return 'Preencha cliente, serviço e profissional.';
        const h = U.horario(d.data);
        if (!h) return 'A esmalteria não abre neste dia.';
        const ini = U.toMin(d.hora), fim = ini + Number(d.duracao);
        if (ini < h.abre || fim > h.fecha) return `Fora do horário de funcionamento (${U.fromMin(h.abre)}–${U.fromMin(h.fecha)}).`;
        const novo = { ...ag, clienteId, servicoId: d.servicoId, profissionalId: d.profissionalId, data: d.data, hora: d.hora,
          duracao: Number(d.duracao), valor: Number(d.valor) || 0, status: d.status, obs: d.obs };
        const c = Store.conflito(novo);
        if (c) return `Conflito: a profissional já tem ${Store.get('clientes', c.clienteId)?.nome || 'atendimento'} às ${c.hora}.`;
        Store.upsert('agendamentos', novo);
        dia = d.data;
        U.toast(ag.id ? 'Agendamento atualizado' : 'Agendamento criado');
        App.refresh();
        return true;
      },
    });

    form.querySelector('[data-zap-outro]')?.addEventListener('click', () => App.enviarWhats({ clienteId: ag.clienteId, agendamentoId: ag.id }));
    const selCli = form.elements.clienteId, nova = form.querySelector('.nova-cli');
    selCli.addEventListener('change', () => { nova.hidden = selCli.value !== '__nova'; if (!nova.hidden) form.elements.novoNome.focus(); });
    form.elements.servicoId.addEventListener('change', (e) => {
      const s = Store.get('servicos', e.target.value);
      if (s) { form.elements.duracao.value = s.duracao; form.elements.valor.value = s.preco; }
    });
  };

  /* ---------- Receber pagamento de um atendimento ---------- */
  App.receber = function (agId) {
    const ag = Store.get('agendamentos', agId);
    const cli = Store.get('clientes', ag.clienteId), sv = Store.get('servicos', ag.servicoId);
    U.modal({
      title: 'Concluir e receber',
      body: `<p class="lead">${U.esc(sv?.nome)} · ${U.esc(cli?.nome)}</p>
        <div class="grid2">
          <label>Valor (R$)<input type="number" name="valor" value="${ag.valor}" min="0" step="0.01" required></label>
          <label>Forma de pagamento<select name="forma">${U.optList(Store.lista('pagamento'))}</select></label>
        </div>`,
      submit: 'Confirmar recebimento',
      onSubmit: (f, d) => {
        if (!(Number(d.valor) >= 0)) return 'Valor inválido.';
        Store.concluir(agId, d.forma, d.valor);
        U.toast(`${U.money(d.valor)} lançado no caixa`);
        App.refresh();
        return true;
      },
    });
  };

  /* ---------- Tela ---------- */
  function render(el) {
    const h = U.horario(dia);
    const equipe = Store.all('profissionais').filter((p) => p.ativo && p.atende !== false);
    const profs = equipe.filter((p) => !filtroProf || p.id === filtroProf);
    const ags = Store.all('agendamentos').filter((a) => a.data === dia && (!filtroProf || a.profissionalId === filtroProf));
    const validos = ags.filter((a) => !['cancelado', 'faltou'].includes(a.status));
    const previsto = validos.reduce((s, a) => s + Number(a.valor || 0), 0);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Agenda</h1><p class="sub">${U.fmtLong(dia)}${dia === U.today() ? ' · hoje' : ''}</p></div>
        <button class="btn primary" id="novo">＋ Novo agendamento</button>
      </div>
      <div class="toolbar">
        <div class="seg">
          <button class="btn ghost" id="ant" aria-label="Dia anterior">‹</button>
          <button class="btn ghost" id="hoje">Hoje</button>
          <button class="btn ghost" id="prox" aria-label="Próximo dia">›</button>
        </div>
        <input type="date" id="dia" value="${dia}" aria-label="Escolher dia">
        <select id="fprof" aria-label="Filtrar profissional"><option value="">Todas as profissionais</option>${U.opts(equipe, filtroProf)}</select>
        <span class="muted">${validos.length} atendimento(s) · previsto ${U.money(previsto)}</span>
      </div>
      ${h ? grade(h, profs, ags) : `<div class="empty"><p><strong>Fechado neste dia.</strong><br>Os dias e horários de funcionamento ficam em <a href="#config">Configurações</a>.</p><button class="btn ghost" id="pula">Ir para o próximo dia</button></div>`}
      <p class="legend">${Object.entries(Store.STATUS).map(([k]) => App.badge(k)).join(' ')} <span class="muted">Clique num horário vazio para agendar.</span></p>`;

    const go = (d) => { dia = d; App.refresh(); };
    el.querySelector('#novo').onclick = () => App.agendar({ data: dia, profissionalId: filtroProf });
    el.querySelector('#ant').onclick = () => go(U.addDays(dia, -1));
    el.querySelector('#prox').onclick = () => go(U.addDays(dia, 1));
    el.querySelector('#hoje').onclick = () => go(U.today());
    el.querySelector('#dia').onchange = (e) => e.target.value && go(e.target.value);
    el.querySelector('#fprof').onchange = (e) => { filtroProf = e.target.value; App.refresh(); };
    el.querySelector('#pula')?.addEventListener('click', () => go(U.addDays(dia, 1)));

    el.querySelectorAll('.ag-col').forEach((col) => col.addEventListener('click', (e) => {
      const card = e.target.closest('.ag-item');
      if (card) return App.agendar({ id: card.dataset.id });
      const y = e.clientY - col.getBoundingClientRect().top;
      const hora = U.fromMin(h.abre + Math.floor(y / ROW) * U.SLOT);
      App.agendar({ data: dia, hora, profissionalId: col.dataset.prof });
    }));
  }

  function grade(h, profs, ags) {
    const rows = (h.fecha - h.abre) / U.SLOT;
    const horas = Array.from({ length: rows }, (_, i) => U.fromMin(h.abre + i * U.SLOT));
    const agora = dia === U.today() ? U.nowMin() : -1;
    const linhaAgora = agora >= h.abre && agora <= h.fecha ? `<div class="now" style="top:${((agora - h.abre) / U.SLOT) * ROW}px"></div>` : '';
    const col = (p) => {
      const itens = ags.filter((a) => a.profissionalId === p.id).map((a) => {
        const top = ((U.toMin(a.hora) - h.abre) / U.SLOT) * ROW;
        const alt = Math.max((a.duracao / U.SLOT) * ROW - 4, 26);
        const c = Store.get('clientes', a.clienteId), s = Store.get('servicos', a.servicoId);
        return `<button type="button" class="ag-item st-${a.status}" data-id="${a.id}" style="top:${top}px;height:${alt}px;--pc:${U.esc(p.cor)}">
          <b>${a.hora} · ${U.esc(c?.nome || '—')}</b><span>${U.esc(s?.nome || '')}</span></button>`;
      }).join('');
      return `<div class="ag-col" data-prof="${p.id}" style="height:${rows * ROW}px">${linhaAgora}${itens}</div>`;
    };
    return `<div class="agenda scroll"><div class="ag-grid" style="--cols:${Math.max(profs.length, 1)};--row:${ROW}px">
      <div class="ag-h"></div>${profs.map((p) => `<div class="ag-h"><i style="background:${U.esc(p.cor)}"></i>${U.esc(p.nome)}</div>`).join('')}
      <div class="ag-times">${horas.map((x) => `<span>${x.endsWith(':00') ? x : ''}</span>`).join('')}</div>
      ${profs.length ? profs.map(col).join('') : '<div class="empty">Nenhum funcionário que atende cadastrado. <a href="#profissionais">Cadastrar equipe</a></div>'}
    </div></div>`;
  }

  App.pages.agenda = { title: 'Agenda', icon: App.ICONS.agenda, render };
})();
