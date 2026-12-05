/* =========================================================
   Painel — resumo do dia e do mês
   ========================================================= */
(() => {
  function render(el) {
    const hoje = U.today(), ini = U.monthStart(hoje), fim = U.monthEnd(hoje);
    const ags = Store.all('agendamentos');
    const doDia = ags.filter((a) => a.data === hoje).sort((a, b) => a.hora.localeCompare(b.hora));
    const ativosDia = doDia.filter((a) => !['cancelado', 'faltou'].includes(a.status));
    const concluidosDia = doDia.filter((a) => a.status === 'concluido');
    const mov = Store.all('caixa');
    const soma = (lista, tipo) => lista.filter((m) => m.tipo === tipo).reduce((s, m) => s + Number(m.valor), 0);
    const movDia = mov.filter((m) => m.data === hoje);
    const movMes = mov.filter((m) => m.data >= ini && m.data <= fim);
    const entMes = soma(movMes, 'entrada'), saiMes = soma(movMes, 'saida');
    const previstoDia = ativosDia.filter((a) => a.status !== 'concluido').reduce((s, a) => s + Number(a.valor), 0);

    // Próximos horários (a partir de agora)
    const agora = U.nowMin();
    const proximos = doDia.filter((a) => ['agendado', 'confirmado'].includes(a.status) && U.toMin(a.hora) + Number(a.duracao) > agora);

    // Serviços mais feitos no mês
    const cont = {};
    ags.filter((a) => a.status === 'concluido' && a.data >= ini && a.data <= fim).forEach((a) => {
      const s = Store.get('servicos', a.servicoId); if (!s) return;
      cont[s.categoria] = (cont[s.categoria] || 0) + Number(a.valor);
    });
    const ranking = Object.entries(cont).sort((a, b) => b[1] - a[1]);
    const max = ranking[0]?.[1] || 1;

    // Aniversariantes do mês
    const mes = hoje.slice(5, 7);
    const aniv = Store.all('clientes').filter((c) => c.nascimento && c.nascimento.slice(5, 7) === mes)
      .sort((a, b) => a.nascimento.slice(8).localeCompare(b.nascimento.slice(8)));

    // Primeiros passos (some quando tudo estiver feito ou ao ocultar)
    const c = Store.cfg();
    const passos = [
      ['Dados da esmalteria', !!c.empresa.nome, '#config'],
      ['Horário de funcionamento', !!c.horarioRevisado, '#config'],
      ['Categorias de serviço', Store.lista('servico').length > 0, 'lista:servico'],
      ['Serviços e preços', Store.all('servicos').length > 0, '#servicos'],
      ['Funcionários', Store.all('profissionais').length > 0, '#profissionais'],
      ['Produtos (opcional)', Store.all('produtos').length > 0, '#produtos'],
      ['Primeira cliente', Store.all('clientes').length > 0, '#clientes'],
      ['Primeiro agendamento', ags.length > 0, '#agenda'],
    ];
    const feitos = passos.filter((p) => p[1]).length;
    const mostrarPassos = !c.passosOcultos && feitos < passos.length;
    const baixos = Store.all('produtos').filter((p) => p.ativo && Number(p.estoque) <= Number(p.minimo || 0));
    const nomeLoja = c.empresa.nome ? c.empresa.nome.split(' ')[0] : '';
    const loja = c.empresa.nome || 'esmalteria';
    const h = new Date().getHours();

    el.innerHTML = `
      ${mostrarPassos ? `<section class="card passos">
        <header class="card-h"><h2>Primeiros passos</h2><button class="link" id="ocultar">Ocultar</button></header>
        <p class="muted">${feitos} de ${passos.length} concluídos. Cadastre a esmalteria nesta ordem para o sistema ficar pronto.</p>
        <div class="track big"><i style="width:${(feitos / passos.length) * 100}%"></i></div>
        <ol>${passos.map(([t, ok, dest], i) => `<li class="${ok ? 'ok' : ''}"><button type="button" data-ir="${dest}"><span class="n">${ok ? '✓' : i + 1}</span>${t}</button></li>`).join('')}</ol>
      </section>` : ''}
      <div class="page-head">
        <div><h1>${h < 12 ? 'Bom dia' : h < 18 ? 'Boa tarde' : 'Boa noite'}${nomeLoja ? ', ' + U.esc(nomeLoja) : ''}</h1><p class="sub">${U.fmtLong(hoje)}</p></div>
        <button class="btn primary" id="novo">＋ Novo agendamento</button>
      </div>

      <section class="kpis">
        <div class="kpi"><span>Atendimentos hoje</span><strong>${ativosDia.length}</strong><small>${concluidosDia.length} concluído(s)</small></div>
        <div class="kpi"><span>Recebido hoje</span><strong>${U.money(soma(movDia, 'entrada'))}</strong><small>+ ${U.money(previstoDia)} a receber</small></div>
        <div class="kpi"><span>Entradas no mês</span><strong>${U.money(entMes)}</strong><small>saídas ${U.money(saiMes)}</small></div>
        <div class="kpi hl"><span>Saldo do mês</span><strong>${U.money(entMes - saiMes)}</strong><small>${U.MESES[Number(mes) - 1]}</small></div>
      </section>

      <div class="cols">
        <section class="card">
          <header class="card-h"><h2>Próximos horários de hoje</h2><a href="#agenda">Ver agenda</a></header>
          ${proximos.length ? `<ul class="timeline">${proximos.map((a) => {
            const c = Store.get('clientes', a.clienteId), s = Store.get('servicos', a.servicoId), p = Store.get('profissionais', a.profissionalId);
            return `<li><button type="button" data-ag="${a.id}">
              <time>${a.hora}</time>
              <div><b>${U.esc(c?.nome)}</b><span>${U.esc(s?.nome)} · ${U.esc(p?.nome)}</span></div>
              ${App.badge(a.status)}</button></li>`;
          }).join('')}</ul>` : '<p class="empty">Nenhum horário pendente para hoje.</p>'}
        </section>

        <div class="stack-col">
          <section class="card">
            <header class="card-h"><h2>Faturamento do mês por área</h2></header>
            ${ranking.length ? `<div class="bars">${ranking.map(([cat, v]) => `
              <div class="bar"><span>${U.esc(cat)}</span><div class="track"><i style="width:${(v / max) * 100}%"></i></div><b>${U.money(v)}</b></div>`).join('')}</div>`
              : '<p class="empty">Sem atendimentos concluídos neste mês.</p>'}
          </section>
          ${baixos.length ? `<section class="card">
            <header class="card-h"><h2>Estoque baixo</h2><a href="#produtos">Ver produtos</a></header>
            <ul class="plain">${baixos.map((p) => `<li><span>${U.esc(p.nome)}</span><span class="badge st-faltou">${p.estoque} un.</span></li>`).join('')}</ul>
          </section>` : ''}
          <section class="card">
            <header class="card-h"><h2>Aniversariantes de ${U.MESES[Number(mes) - 1]}</h2></header>
            ${aniv.length ? `<ul class="plain">${aniv.map((c) => `<li><span>${U.esc(c.nome)}</span><span class="muted">dia ${c.nascimento.slice(8)}</span>
              ${c.telefone ? `<a href="${U.zap(c.telefone)}?text=${encodeURIComponent(`Feliz aniversário, ${c.nome.split(' ')[0]}! 🎉 Um presente da ${loja} te espera.`)}" target="_blank" rel="noopener">Parabenizar</a>` : ''}</li>`).join('')}</ul>`
              : '<p class="empty">Nenhuma aniversariante este mês.</p>'}
          </section>
        </div>
      </div>`;

    el.querySelector('#novo').onclick = () => App.agendar({ data: hoje });
    el.querySelector('#ocultar')?.addEventListener('click', () => { Store.setConfig({ passosOcultos: true }); App.refresh(); });
    el.querySelectorAll('[data-ir]').forEach((b) => b.onclick = () => {
      const d = b.dataset.ir;
      if (d.startsWith('lista:')) App.editarLista(d.slice(6)); else location.hash = d;
    });
    el.querySelectorAll('[data-ag]').forEach((b) => b.onclick = () => App.agendar({ id: b.dataset.ag }));
  }

  App.pages.painel = { title: 'Painel', icon: App.ICONS.painel, render };
})();
