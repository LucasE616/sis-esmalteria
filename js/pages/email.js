/* =========================================================
   E-mail — caixa de entrada, enviados, escrever e configuração.
   Envio (SMTP) e recebimento (IMAP) passam por Conectores.email
   e só funcionam de verdade quando houver servidor.
   ========================================================= */
(() => {
  let pasta = 'entrada', atualId = '', busca = '';

  const quando = (iso) => { const d = new Date(iso); return U.ymd(d) === U.today() ? `${String(d.getHours()).padStart(2, '0')}:${String(d.getMinutes()).padStart(2, '0')}` : U.fmtDate(U.ymd(d)).slice(0, 5); };

  function escrever(pre = {}) {
    const clientes = Store.all('clientes').filter((c) => c.email).sort((a, b) => a.nome.localeCompare(b.nome));
    const { form } = U.modal({
      title: pre.respostaDe ? 'Responder e-mail' : 'Escrever e-mail', wide: true,
      body: `<div class="grid2">
        <label>Cliente (opcional)<select name="clienteId"><option value="">—</option>${U.opts(clientes, pre.clienteId || '', (c) => `${c.nome} · ${c.email}`)}</select></label>
        <label>Para<input type="email" name="para" value="${U.esc(pre.para || '')}" required placeholder="email@exemplo.com"></label>
        <label class="span2">Assunto<input name="assunto" value="${U.esc(pre.assunto || '')}"></label>
        <label class="span2">Mensagem<textarea name="corpo" rows="10">${U.esc(pre.corpo || '')}</textarea></label>
      </div>
      ${Conectores.email.configurado() ? '' : '<p class="hint">E-mail ainda não configurado: a mensagem fica salva em Enviados como pendente.</p>'}`,
      submit: 'Enviar',
      onSubmit: (f, d) => {
        if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(d.para.trim())) return 'Informe um e-mail válido.';
        if (!d.assunto.trim() && !d.corpo.trim()) return 'Escreva o assunto ou a mensagem.';
        const cli = Store.get('clientes', d.clienteId);
        const e = Conectores.email.enviar({ para: d.para.trim(), paraNome: cli?.nome || '', assunto: d.assunto.trim(), corpo: d.corpo, clienteId: d.clienteId, respostaDe: pre.respostaDe || '' });
        pasta = 'enviados'; atualId = e.id;
        U.toast(e.status === 'pendente' ? 'Salvo em Enviados (pendente)' : 'E-mail registrado (simulado)'); App.refresh(); return true;
      },
    });
    form.elements.clienteId.addEventListener('change', (e) => { const c = Store.get('clientes', e.target.value); if (c) form.elements.para.value = c.email; });
  }

  function simular() {
    U.modal({
      title: 'Simular e-mail recebido',
      body: `<p class="hint" style="margin-top:0">Só para testar o esboço: no sistema real, o servidor busca os e-mails por IMAP.</p>
        <div class="grid2"><label>Nome<input name="deNome" value="Cliente"></label><label>E-mail<input name="de" value="cliente@exemplo.com"></label>
        <label class="span2">Assunto<input name="assunto" value="Dúvida sobre horário"></label>
        <label class="span2">Mensagem<textarea name="corpo" rows="4">Olá! Vocês abrem no feriado?</textarea></label></div>`,
      submit: 'Receber',
      onSubmit: (f, d) => { const e = Conectores.email.receber(d); pasta = 'entrada'; atualId = e.id; App.refresh(); return true; },
    });
  }

  function config(el) {
    const c = Store.cfg().integracoes.email;
    el.innerHTML = `<form class="card" id="f-email" style="max-width:760px">
      <header class="card-h"><h2>Conta de e-mail</h2></header>
      <div class="grid2">
        <label>Nome do remetente<input name="nome" value="${U.esc(c.nome)}" placeholder="${U.esc(Store.cfg().empresa.nome || 'Kenna Esmalteria')}"></label>
        <label>E-mail da esmalteria<input type="email" name="email" value="${U.esc(c.email)}" placeholder="contato@seudominio.com.br"></label>
        <label>Servidor SMTP (envio)<input name="smtpHost" value="${U.esc(c.smtpHost)}" placeholder="smtp.gmail.com"></label>
        <div class="grid2"><label>Porta<input name="smtpPorta" value="${U.esc(c.smtpPorta)}" inputmode="numeric"></label>
          <label>Segurança<select name="smtpSeguranca">${U.optList(['STARTTLS', 'SSL/TLS', 'Nenhuma'], c.smtpSeguranca)}</select></label></div>
        <label>Servidor IMAP (recebimento)<input name="imapHost" value="${U.esc(c.imapHost)}" placeholder="imap.gmail.com"></label>
        <label>Porta IMAP<input name="imapPorta" value="${U.esc(c.imapPorta)}" inputmode="numeric"></label>
        <label>Usuário<input name="usuario" value="${U.esc(c.usuario)}" autocomplete="off"></label>
        <label>Senha<input type="password" disabled placeholder="Definida no servidor"></label>
      </div>
      <p class="hint">Por segurança, a senha (ou senha de app) não é salva no navegador: ela será guardada no servidor quando ele existir. No Gmail e no Outlook use uma "senha de app".</p>
      <div class="btns end"><button class="btn primary">Salvar configuração</button></div>
    </form>`;
    el.querySelector('#f-email').onsubmit = (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      const i = Store.cfg().integracoes;
      Store.setConfig({ integracoes: { ...i, email: { ...i.email, ...d } } });
      U.toast('Configuração de e-mail salva'); App.refresh();
    };
  }

  function render(el) {
    const naoLidos = Store.all('emails').filter((e) => e.pasta === 'entrada' && !e.lido).length;
    const pend = Store.all('emails').filter((e) => e.pasta === 'enviados' && e.status === 'pendente').length;
    el.innerHTML = `
      <div class="page-head">
        <div><h1>E-mail</h1><p class="sub">${Conectores.email.configurado() ? U.esc(Store.cfg().integracoes.email.email) : 'Conta ainda não configurada'}</p></div>
        <div class="btns"><button class="btn ghost" id="simular">Simular recebido</button><button class="btn primary" id="escrever">Escrever</button></div>
      </div>
      <div class="toolbar">
        <div class="seg">${[['entrada', `Entrada${naoLidos ? ` (${naoLidos})` : ''}`], ['enviados', `Enviados${pend ? ` (${pend} pendente${pend > 1 ? 's' : ''})` : ''}`], ['config', 'Configuração']].map(([k, v]) =>
          `<button class="btn ${pasta === k ? 'on' : 'ghost'}" data-p="${k}">${v}</button>`).join('')}</div>
        ${pasta !== 'config' ? `<input type="search" id="busca" placeholder="Buscar e-mails" value="${U.esc(busca)}" aria-label="Buscar e-mails">` : ''}
      </div>
      <div id="area"></div>`;
    el.querySelector('#escrever').onclick = () => escrever();
    el.querySelector('#simular').onclick = simular;
    el.querySelectorAll('[data-p]').forEach((b) => b.onclick = () => { pasta = b.dataset.p; atualId = ''; App.refresh(); });
    const area = el.querySelector('#area');
    if (pasta === 'config') return config(area);

    const q = busca.toLowerCase().trim();
    const lista = Store.all('emails').filter((e) => e.pasta === pasta)
      .filter((e) => !q || [e.assunto, e.corpo, e.de, e.deNome, e.para, e.paraNome].join(' ').toLowerCase().includes(q))
      .sort((a, b) => b.em.localeCompare(a.em));
    const atual = Store.get('emails', atualId) || lista[0];
    if (atual && !atual.lido) { Store.upsert('emails', { id: atual.id, lido: true }); atual.lido = true; }
    const quem = (e) => (e.pasta === 'entrada' ? e.deNome || e.de : `Para: ${e.paraNome || e.para}`);

    area.innerHTML = `<div class="chat mail">
      <aside class="chat-side mail-list">
        ${lista.length ? lista.map((e) => `<button class="mail-item ${atual && e.id === atual.id ? 'on' : ''} ${e.lido ? '' : 'novo'}" data-id="${e.id}">
          <span class="mail-top"><b>${U.esc(quem(e))}</b><time>${quando(e.em)}</time></span>
          <span class="mail-ass">${U.esc(e.assunto || '(sem assunto)')}${e.status === 'pendente' ? ' <span class="badge st-agendado">pendente</span>' : ''}</span>
          <span class="mail-prev">${U.esc(e.corpo.slice(0, 90))}</span></button>`).join('') : `<p class="empty">${pasta === 'entrada' ? 'Nenhum e-mail recebido.' : 'Nenhum e-mail enviado.'}</p>`}
      </aside>
      <section class="chat-main mail-read">
        ${atual ? `<header class="chat-head"><div><b class="mail-assunto">${U.esc(atual.assunto || '(sem assunto)')}</b><br>
            <span class="muted">${atual.pasta === 'entrada' ? `De: ${U.esc(atual.deNome ? `${atual.deNome} <${atual.de}>` : atual.de)}` : `Para: ${U.esc(atual.paraNome ? `${atual.paraNome} <${atual.para}>` : atual.para)}`} · ${U.fmtDate(U.ymd(new Date(atual.em)))} ${quando(atual.em).includes(':') ? quando(atual.em) : ''}</span>
            ${atual.clienteId ? `<br><a href="#clientes">Cliente: ${U.esc(Store.get('clientes', atual.clienteId)?.nome || '')}</a>` : ''}</div>
            <div class="btns">${atual.pasta === 'entrada' ? '<button class="btn ghost sm" id="responder">Responder</button>' : ''}<button class="btn danger sm" id="excluir">Excluir</button></div></header>
          <div class="mail-body">${U.esc(atual.corpo).replace(/\n/g, '<br>')}</div>` : '<div class="empty" style="margin:auto">Selecione um e-mail.</div>'}
      </section>
    </div>`;

    area.querySelectorAll('[data-id]').forEach((b) => b.onclick = () => { atualId = b.dataset.id; App.refresh(); });
    const inp = el.querySelector('#busca');
    inp.oninput = () => { busca = inp.value; const pos = inp.selectionStart; App.refresh(); const n = document.getElementById('busca'); n.focus(); n.setSelectionRange(pos, pos); };
    if (!atual) return;
    area.querySelector('#responder')?.addEventListener('click', () => escrever({
      para: atual.de, clienteId: atual.clienteId, assunto: /^re:/i.test(atual.assunto) ? atual.assunto : `Re: ${atual.assunto}`, respostaDe: atual.id,
      corpo: `\n\n---\nEm ${U.fmtDate(U.ymd(new Date(atual.em)))}, ${atual.deNome || atual.de} escreveu:\n${atual.corpo.split('\n').map((l) => '> ' + l).join('\n')}`,
    }));
    area.querySelector('#excluir').onclick = () => U.confirm('Excluir este e-mail do sistema?', () => { Store.remove('emails', atual.id); atualId = ''; App.refresh(); }, 'Excluir');
  }

  App.pages.email = {
    title: 'E-mail', icon: App.ICONS.email, render,
    badge: () => Store.all('emails').filter((e) => e.pasta === 'entrada' && !e.lido).length,
  };
})();
