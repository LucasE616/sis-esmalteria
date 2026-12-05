/* =========================================================
   WhatsApp — números da esmalteria, modelos de mensagem e envio rápido
   Sem backend, o envio abre o WhatsApp (app ou Web) com a mensagem pronta;
   quem envia é a conta logada no aparelho. A integração oficial
   (API do WhatsApp Business) precisa de servidor e fica para depois.
   Expõe App.enviarWhats({ clienteId, agendamentoId }).
   ========================================================= */
(() => {
  const VARS = ['primeiro_nome', 'cliente', 'servico', 'data', 'hora', 'profissional', 'esmalteria'];
  const wa = () => Store.cfg().whatsapp;
  const salvarWa = (patch) => Store.setConfig({ whatsapp: { ...wa(), ...patch } });

  function varsDe(clienteId, agendamentoId) {
    const c = Store.get('clientes', clienteId);
    let ag = agendamentoId && Store.get('agendamentos', agendamentoId);
    if (!ag && c) ag = Store.historicoCliente(c.id).filter((a) => a.data >= U.today() && ['agendado', 'confirmado'].includes(a.status)).pop();
    return {
      cliente: c?.nome || '',
      servico: ag ? Store.get('servicos', ag.servicoId)?.nome || '' : '',
      data: ag ? U.fmtShort(ag.data) : '',
      hora: ag?.hora || '',
      profissional: ag ? Store.get('profissionais', ag.profissionalId)?.nome || '' : '',
    };
  }

  /* ---------- Enviar mensagem (usado por Agenda, Clientes e aqui) ---------- */
  App.enviarWhats = function ({ clienteId = '', agendamentoId = '' } = {}) {
    const clientes = [...Store.all('clientes')].filter((c) => c.telefone).sort((a, b) => a.nome.localeCompare(b.nome));
    const modelos = wa().modelos;
    const { form } = U.modal({
      title: 'Enviar pelo WhatsApp',
      body: `<div class="grid2">
        <label class="span2">Cliente<select name="clienteId"><option value="">Selecione…</option>${U.opts(clientes, clienteId, (c) => `${c.nome} · ${c.telefone}`)}</select></label>
        <label class="span2">Modelo<select name="modelo"><option value="">Mensagem livre</option>${U.opts(modelos, modelos[0]?.id)}</select></label>
        <label class="span2">Mensagem<textarea name="texto" rows="5"></textarea></label>
      </div>
      <p class="hint">Abre o WhatsApp ${wa().abrirEm === 'web' ? 'Web' : 'do aparelho'} com a mensagem pronta. Você confere e toca em enviar.</p>`,
      submit: 'Abrir WhatsApp',
      onSubmit: (f, d) => {
        const c = Store.get('clientes', d.clienteId);
        if (!c) return 'Escolha uma cliente com telefone.';
        if (!d.texto.trim()) return 'Escreva a mensagem.';
        window.open(U.zap(c.telefone, d.texto), '_blank', 'noopener');
        return true;
      },
    });
    const preencher = () => {
      const m = modelos.find((x) => x.id === form.elements.modelo.value);
      if (m) form.elements.texto.value = U.preencher(m.texto, varsDe(form.elements.clienteId.value, agendamentoId));
    };
    form.elements.modelo.addEventListener('change', preencher);
    form.elements.clienteId.addEventListener('change', () => { agendamentoId = ''; preencher(); });
    preencher();
  };

  /* ---------- Números ---------- */
  function editarNumero(id) {
    const n = wa().numeros.find((x) => x.id === id) || { nome: '', numero: '', funcionarioId: '', principal: !wa().numeros.length };
    const equipe = Store.all('profissionais').filter((p) => p.ativo);
    U.modal({
      title: id ? 'Editar número' : 'Novo número de WhatsApp',
      body: `<div class="grid2">
        <label>Nome / uso<input name="nome" value="${U.esc(n.nome)}" placeholder="Ex.: Recepção, Agendamentos" required></label>
        <label>Número com DDD<input name="numero" value="${U.esc(n.numero)}" inputmode="tel" placeholder="(12) 99999-9999" required></label>
        <label class="span2">Atendente responsável (opcional)<select name="funcionarioId"><option value="">—</option>${U.opts(equipe, n.funcionarioId)}</select></label>
        <label class="check span2"><input type="checkbox" name="principal" ${n.principal ? 'checked' : ''}> Número principal da esmalteria</label>
      </div>`,
      actions: id ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => { close(); salvarWa({ numeros: wa().numeros.filter((x) => x.id !== id) }); App.refresh(); } }] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim() || d.numero.replace(/\D/g, '').length < 10) return 'Informe o nome e um número com DDD.';
        const novo = { ...n, id: n.id || U.uid(), nome: d.nome.trim(), numero: d.numero.trim(), funcionarioId: d.funcionarioId, principal: !!d.principal };
        let lista = wa().numeros.filter((x) => x.id !== novo.id);
        if (novo.principal) lista = lista.map((x) => ({ ...x, principal: false }));
        salvarWa({ numeros: [...lista, novo] });
        U.toast('Número salvo'); App.refresh(); return true;
      },
    });
  }

  /* ---------- Modelos ---------- */
  function editarModelo(id) {
    const m = wa().modelos.find((x) => x.id === id) || { nome: '', texto: '' };
    const { form } = U.modal({
      title: id ? 'Editar modelo' : 'Novo modelo de mensagem',
      body: `<label>Nome do modelo<input name="nome" value="${U.esc(m.nome)}" required ${m.chave ? 'readonly' : ''}></label>
        <label style="margin-top:12px">Texto<textarea name="texto" rows="6" required>${U.esc(m.texto)}</textarea></label>
        <p class="hint">Clique para inserir: ${VARS.map((v) => `<button type="button" class="chip" data-var="${v}">{${v}}</button>`).join(' ')}</p>
        <p class="hint"><b>Prévia:</b> <span id="previa"></span></p>
        ${m.chave ? '<p class="hint">Modelo usado automaticamente pelo sistema: pode editar o texto, mas não excluir.</p>' : ''}`,
      actions: id && !m.chave ? [{ label: 'Excluir', cls: 'danger', onClick: (f, close) => { close(); salvarWa({ modelos: wa().modelos.filter((x) => x.id !== id) }); App.refresh(); } }] : [],
      onSubmit: (f, d) => {
        if (!d.nome.trim() || !d.texto.trim()) return 'Preencha o nome e o texto.';
        const novo = { ...m, id: m.id || U.uid(), nome: d.nome.trim(), texto: d.texto };
        salvarWa({ modelos: m.id ? wa().modelos.map((x) => (x.id === m.id ? novo : x)) : [...wa().modelos, novo] });
        U.toast('Modelo salvo'); App.refresh(); return true;
      },
    });
    const ta = form.elements.texto, prev = form.querySelector('#previa');
    const exemplo = { cliente: 'Ana Paula Souza', servico: 'Esmaltação em gel', data: U.fmtShort(U.today()), hora: '14:00', profissional: Store.usuario()?.nome || 'Juliana' };
    const atualiza = () => { prev.textContent = U.preencher(ta.value, exemplo); };
    ta.addEventListener('input', atualiza);
    form.querySelectorAll('[data-var]').forEach((b) => b.onclick = () => {
      const t = `{${b.dataset.var}}`, i = ta.selectionStart ?? ta.value.length;
      ta.value = ta.value.slice(0, i) + t + ta.value.slice(ta.selectionEnd ?? i);
      ta.focus(); ta.setSelectionRange(i + t.length, i + t.length); atualiza();
    });
    atualiza();
  }

  /* ---------- Conexão com API ---------- */
  function conexao() {
    const ic = Store.cfg().integracoes, w = ic.whatsapp;
    const o = w.oficial, n = w.naooficial;
    return `<section class="card">
      <header class="card-h"><h2>Conexão com a API</h2><span class="badge ${w.provedor === 'nenhum' ? 'st-agendado' : 'st-confirmado'}">${U.esc(Conectores.whatsapp.descricao())}</span></header>
      <form id="f-api">
        <div class="temas tres">
          ${[['nenhum', 'Sem API', 'Abre o WhatsApp do aparelho'], ['oficial', 'API oficial', 'WhatsApp Cloud API (Meta)'], ['naooficial', 'API não oficial', 'Evolution, Z-API, WPPConnect']].map(([k, t, d]) =>
            `<label class="tema-op"><input type="radio" name="provedor" value="${k}" ${w.provedor === k ? 'checked' : ''}> ${t}<span class="muted">${d}</span></label>`).join('')}
        </div>
        <div class="api-box" data-p="oficial" ${w.provedor === 'oficial' ? '' : 'hidden'}>
          <div class="grid2">
            <label>Phone number ID<input name="phoneId" value="${U.esc(o.phoneId)}" autocomplete="off"></label>
            <label>WhatsApp Business Account ID<input name="wabaId" value="${U.esc(o.wabaId)}" autocomplete="off"></label>
            <label>Versão da Graph API<input name="versao" value="${U.esc(o.versao)}" placeholder="conforme a documentação da Meta"></label>
            <label>URL do webhook (servidor)<input name="webhookUrl" value="${U.esc(o.webhookUrl)}" placeholder="https://seu-servidor/api/whatsapp/webhook"></label>
            <label class="span2">Token de acesso<input type="password" disabled placeholder="Guardado no servidor"></label>
          </div>
          <p class="hint">Número aprovado pela Meta, sem risco de bloqueio. Mensagens que a esmalteria inicia, ou enviadas depois de 24h da última mensagem da cliente, precisam usar modelos aprovados pela Meta e são cobradas por conversa.</p>
        </div>
        <div class="api-box" data-p="naooficial" ${w.provedor === 'naooficial' ? '' : 'hidden'}>
          <div class="grid2">
            <label>Serviço<select name="servico">${Object.entries(Conectores.whatsapp.SERVICOS).map(([k, v]) => `<option value="${k}" ${n.servico === k ? 'selected' : ''}>${v}</option>`).join('')}</select></label>
            <label>Instância / sessão<input name="instancia" value="${U.esc(n.instancia)}" autocomplete="off"></label>
            <label class="span2">URL do servidor da API<input name="url" value="${U.esc(n.url)}" placeholder="https://api.seuservidor.com"></label>
            <label class="span2">Chave da API<input type="password" disabled placeholder="Guardada no servidor"></label>
          </div>
          <div class="qr"><div class="qr-box">QR code</div><p class="muted">Quando o servidor estiver ligado, o QR code aparece aqui. Escaneie pelo WhatsApp do celular da esmalteria em Aparelhos conectados.</p></div>
          <p class="hint warn">Atenção: a API não oficial conecta um WhatsApp comum, o que vai contra os termos do WhatsApp. O número pode ser bloqueado, principalmente com envios em massa. Use um número só para isso.</p>
        </div>
        <div class="btns end"><button class="btn primary">Salvar conexão</button></div>
      </form>
    </section>`;
  }

  function render(el) {
    const w = wa();
    const amanha = U.addDays(U.today(), 1);
    const lembretes = Store.all('agendamentos').filter((a) => a.data === amanha && ['agendado', 'confirmado'].includes(a.status)).sort((a, b) => a.hora.localeCompare(b.hora));
    const mLemb = U.modelo('lembrete');

    el.innerHTML = `
      <div class="page-head">
        <div><h1>WhatsApp</h1><p class="sub">Conexão, números, modelos de mensagem e lembretes</p></div>
        <div class="btns"><a class="btn ghost" href="#conversas">Ver conversas</a><button class="btn accent" id="enviar">Enviar mensagem</button></div>
      </div>
      ${conexao()}
      <div class="cols" style="margin-top:18px">
        <div class="stack-col">
          <section class="card">
            <header class="card-h"><h2>Números da esmalteria</h2><button class="link" id="novoNum">＋ Adicionar</button></header>
            ${w.numeros.length ? `<ul class="plain">${w.numeros.map((n) => { const f = Store.get('profissionais', n.funcionarioId); return `<li>
              <span><b>${U.esc(n.nome)}</b>${n.principal ? ' <span class="badge st-confirmado">principal</span>' : ''}<br><span class="muted">${U.esc(n.numero)}${f ? ' · ' + U.esc(f.nome) : ''}</span></span>
              <button class="btn ghost sm" data-num="${n.id}">Editar</button></li>`; }).join('')}</ul>`
              : '<p class="empty">Cadastre o número de WhatsApp da esmalteria e, se quiser, o de cada atendente.</p>'}
          </section>
          <section class="card">
            <header class="card-h"><h2>Lembretes de amanhã</h2><span class="muted">${U.fmtShort(amanha)}</span></header>
            ${lembretes.length ? `<ul class="plain">${lembretes.map((a) => {
              const c = Store.get('clientes', a.clienteId), s = Store.get('servicos', a.servicoId), p = Store.get('profissionais', a.profissionalId);
              const txt = mLemb ? U.preencher(mLemb.texto, { cliente: c?.nome || '', servico: s?.nome || '', data: U.fmtShort(a.data), hora: a.hora, profissional: p?.nome || '' }) : '';
              return `<li><span><b>${a.hora} · ${U.esc(c?.nome)}</b><br><span class="muted">${U.esc(s?.nome)} · ${U.esc(p?.nome)}</span></span>
                ${c?.telefone ? `<a class="btn ghost sm" href="${U.esc(U.zap(c.telefone, txt))}" target="_blank" rel="noopener">Enviar lembrete</a>` : '<span class="muted">sem telefone</span>'}</li>`;
            }).join('')}</ul>` : '<p class="empty">Nenhum horário marcado para amanhã.</p>'}
          </section>
          <section class="card">
            <header class="card-h"><h2>Abrir conversas no</h2></header>
            <div class="temas">
              <button type="button" class="tema-op" data-abrir="app" aria-pressed="${w.abrirEm !== 'web'}">WhatsApp do aparelho<span class="muted">Celular ou app instalado no computador</span></button>
              <button type="button" class="tema-op" data-abrir="web" aria-pressed="${w.abrirEm === 'web'}">WhatsApp Web<span class="muted">Abre web.whatsapp.com no navegador</span></button>
            </div>
          </section>
        </div>
        <div class="stack-col">
          <section class="card">
            <header class="card-h"><h2>Modelos de mensagem</h2><button class="link" id="novoMod">＋ Novo modelo</button></header>
            <ul class="modelos">${w.modelos.map((m) => `<li><button type="button" data-mod="${m.id}"><b>${U.esc(m.nome)}</b><span>${U.esc(m.texto)}</span></button></li>`).join('')}</ul>
          </section>
        </div>
      </div>`;

    el.querySelector('#enviar').onclick = () => App.enviarWhats();
    el.querySelector('#novoNum').onclick = () => editarNumero();
    el.querySelector('#novoMod').onclick = () => editarModelo();
    el.querySelectorAll('[data-num]').forEach((b) => b.onclick = () => editarNumero(b.dataset.num));
    el.querySelectorAll('[data-mod]').forEach((b) => b.onclick = () => editarModelo(b.dataset.mod));
    const fa = el.querySelector('#f-api');
    fa.querySelectorAll('[name=provedor]').forEach((r) => r.onchange = () => fa.querySelectorAll('.api-box').forEach((b) => { b.hidden = b.dataset.p !== fa.elements.provedor.value; }));
    fa.onsubmit = (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(fa));
      const ic = Store.cfg().integracoes;
      Store.setConfig({ integracoes: { ...ic, whatsapp: { provedor: d.provedor,
        oficial: { phoneId: d.phoneId.trim(), wabaId: d.wabaId.trim(), versao: d.versao.trim(), webhookUrl: d.webhookUrl.trim() },
        naooficial: { servico: d.servico, url: d.url.trim(), instancia: d.instancia.trim() } } } });
      U.toast('Conexão salva'); App.refresh();
    };
    el.querySelectorAll('[data-abrir]').forEach((b) => b.onclick = () => { salvarWa({ abrirEm: b.dataset.abrir }); App.refresh(); });
  }

  App.pages.whatsapp = { title: 'WhatsApp', icon: App.ICONS.whatsapp, render };
})();
