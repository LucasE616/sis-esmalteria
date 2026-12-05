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

    el.innerHTML = `
      <div class="page-head">
        <div><h1>${new Date().getHours() < 12 ? 'Bom dia' : new Date().getHours() < 18 ? 'Boa tarde' : 'Boa noite'}, Kenna</h1><p class="sub">${U.fmtLong(hoje)}</p></div>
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
          <section class="card">
            <header class="card-h"><h2>Aniversariantes de ${U.MESES[Number(mes) - 1]}</h2></header>
            ${aniv.length ? `<ul class="plain">${aniv.map((c) => `<li><span>${U.esc(c.nome)}</span><span class="muted">dia ${c.nascimento.slice(8)}</span>
              ${c.telefone ? `<a href="${U.zap(c.telefone)}?text=${encodeURIComponent(`Feliz aniversário, ${c.nome.split(' ')[0]}! 🎉 Um presente da Kenna Esmalteria te espera.`)}" target="_blank" rel="noopener">Parabenizar</a>` : ''}</li>`).join('')}</ul>`
              : '<p class="empty">Nenhuma aniversariante este mês.</p>'}
          </section>
        </div>
      </div>`;

    el.querySelector('#novo').onclick = () => App.agendar({ data: hoje });
    el.querySelectorAll('[data-ag]').forEach((b) => b.onclick = () => App.agendar({ id: b.dataset.ag }));
  }

  App.pages.painel = { title: 'Painel', icon: App.ICONS.painel, render };
})();
