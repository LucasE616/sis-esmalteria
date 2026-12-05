/* =========================================================
   Clientes — cadastro, busca e histórico de atendimentos
   ========================================================= */
(() => {
  let busca = '';

  function resumo(c) {
    const hist = Store.historicoCliente(c.id);
    const feitos = hist.filter((a) => a.status === 'concluido');
    return { hist, visitas: feitos.length, total: feitos.reduce((s, a) => s + Number(a.valor), 0), ultima: feitos[0]?.data, proxima: hist.filter((a) => a.data >= U.today() && ['agendado', 'confirmado'].includes(a.status)).pop() };
  }

  function editar(id) {
    const c = id ? Store.get('clientes', id) : { nome: '', telefone: '', nascimento: '', obs: '' };
    const actions = id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => {
      if (Store.historicoCliente(id).length) return 'Esta cliente tem atendimentos registrados e não pode ser excluída.';
      close(); U.confirm(`Excluir ${c.nome}?`, () => { Store.remove('clientes', id); App.refresh(); U.toast('Cliente excluída'); }, 'Excluir');
    } }] : [];
    U.modal({
      title: id ? 'Editar cliente' : 'Nova cliente', actions,
      body: `<div class="grid2">
        <label class="span2">Nome<input name="nome" value="${U.esc(c.nome)}" required></label>
        <label>Telefone / WhatsApp<input name="telefone" value="${U.esc(c.telefone)}" inputmode="tel" placeholder="(12) 99999-9999"></label>
        <label>Data de nascimento<input type="date" name="nascimento" value="${U.esc(c.nascimento)}"></label>
        <label class="span2">E-mail<input type="email" name="email" value="${U.esc(c.email || '')}"></label>
        <label class="span2">Observações<textarea name="obs" rows="3" placeholder="Preferências, alergias, formato de unha…">${U.esc(c.obs)}</textarea></label>
      </div>`,
      onSubmit: (f, d) => {
        if (!d.nome.trim()) return 'Informe o nome.';
        Store.upsert('clientes', { ...c, nome: d.nome.trim(), telefone: d.telefone.trim(), nascimento: d.nascimento, email: (d.email || '').trim(), obs: d.obs });
        U.toast('Cliente salva'); App.refresh(); return true;
      },
    });
  }

  function ficha(id) {
    const c = Store.get('clientes', id), r = resumo(c);
    U.modal({
      title: c.nome, wide: true,
      body: `
        <div class="mini-kpis">
          <div><span>Visitas</span><b>${r.visitas}</b></div>
          <div><span>Total gasto</span><b>${U.money(r.total)}</b></div>
          <div><span>Ticket médio</span><b>${U.money(r.visitas ? r.total / r.visitas : 0)}</b></div>
          <div><span>Última visita</span><b>${U.fmtDate(r.ultima)}</b></div>
        </div>
        <p class="muted">${c.telefone ? `<a href="${U.zap(c.telefone)}" target="_blank" rel="noopener">WhatsApp</a> ${U.esc(c.telefone)} · ` : ''}${c.nascimento ? `Nasc. ${U.fmtDate(c.nascimento)}` : ''}</p>
        ${c.obs ? `<p class="note">${U.esc(c.obs)}</p>` : ''}
        <h3>Histórico</h3>
        ${r.hist.length ? `<div class="scroll"><table class="stack"><thead><tr><th>Data</th><th>Serviço</th><th>Profissional</th><th>Status</th><th class="num">Valor</th></tr></thead><tbody>
          ${r.hist.map((a) => `<tr><td>${U.fmtDate(a.data)} ${a.hora}</td><td>${U.esc(Store.get('servicos', a.servicoId)?.nome)}</td>
            <td>${U.esc(Store.get('profissionais', a.profissionalId)?.nome)}</td><td>${App.badge(a.status)}</td><td class="num">${U.money(a.valor)}</td></tr>`).join('')}
        </tbody></table></div>` : '<p class="empty">Nenhum atendimento ainda.</p>'}`,
      actions: [
        ...(c.telefone ? [{ label: 'Conversa', onClick: (f, close) => { close(); Store.conversaDe({ clienteId: id }); location.hash = 'conversas'; } }] : []),
        { label: 'Editar dados', onClick: (f, close) => { close(); editar(id); } },
        { label: '＋ Agendar', cls: 'accent', onClick: (f, close) => { close(); App.agendar({ clienteId: id }); } },
      ],
    });
  }

  function render(el) {
    const q = busca.toLowerCase().trim();
    const lista = Store.all('clientes').filter((c) => !q || c.nome.toLowerCase().includes(q) || (c.telefone || '').replace(/\D/g, '').includes(q.replace(/\D/g, '') || '¬'))
      .sort((a, b) => a.nome.localeCompare(b.nome));
    const mes = U.today().slice(5, 7);

    el.innerHTML = `
      <div class="page-head">
        <div><h1>Clientes</h1><p class="sub">${Store.all('clientes').length} cadastrada(s)</p></div>
        <button class="btn primary" id="nova">＋ Nova cliente</button>
      </div>
      <div class="toolbar"><input type="search" id="busca" placeholder="Buscar por nome ou telefone" value="${U.esc(busca)}" aria-label="Buscar cliente"></div>
      <section class="card flush">
        ${lista.length ? `<table class="stack rows"><thead><tr><th>Nome</th><th>Telefone</th><th>Última visita</th><th>Próximo horário</th><th class="num">Visitas</th><th class="num">Total gasto</th></tr></thead><tbody>
        ${lista.map((c) => { const r = resumo(c); return `<tr data-id="${c.id}" tabindex="0">
          <td><b>${U.esc(c.nome)}</b>${c.nascimento?.slice(5, 7) === mes ? ' <span class="badge st-confirmado">aniversário</span>' : ''}</td>
          <td>${U.esc(c.telefone || '—')}</td><td>${U.fmtDate(r.ultima)}</td>
          <td>${r.proxima ? `${U.fmtShort(r.proxima.data)} ${r.proxima.hora}` : '—'}</td>
          <td class="num">${r.visitas}</td><td class="num">${U.money(r.total)}</td></tr>`; }).join('')}
        </tbody></table>` : `<p class="empty">${q ? 'Nenhuma cliente encontrada.' : 'Nenhuma cliente cadastrada.'}</p>`}
      </section>`;

    el.querySelector('#nova').onclick = () => editar();
    const inp = el.querySelector('#busca');
    inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; App.refresh(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos); };
    el.querySelectorAll('tr[data-id]').forEach((tr) => {
      tr.onclick = () => ficha(tr.dataset.id);
      tr.onkeydown = (e) => { if (e.key === 'Enter') ficha(tr.dataset.id); };
    });
  }

  App.pages.clientes = { title: 'Clientes', icon: App.ICONS.clientes, render };
})();
