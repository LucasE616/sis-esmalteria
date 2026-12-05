/* =========================================================
   Configurações — dados da esmalteria, horário de funcionamento,
   categorias/listas, backup e dados de exemplo
   Também expõe App.editarLista(nome), usado por outras telas.
   ========================================================= */
(() => {
  const FIXOS = () => [Store.CAT_ATENDIMENTO, Store.CAT_VENDA, Store.CAT_COMPRA]; // usados nos lançamentos automáticos

  /* ---------- Editor de lista (categorias, cargos, formas de pagamento…) ---------- */
  App.editarLista = function (nome) {
    const { form } = U.modal({
      title: Store.LISTAS_INFO[nome],
      body: `<ul class="lista-ed"></ul>
        <div class="add-row"><input name="novo" placeholder="Adicionar item" autocomplete="off" aria-label="Novo item"><button type="button" class="btn ghost" data-add>Adicionar</button></div>
        <p class="hint">Renomear um item atualiza os cadastros que já usam ele.</p>`,
      submit: 'Concluir',
      onSubmit: () => { App.refresh(); return true; },
    });
    const ul = form.querySelector('.lista-ed'), err = form.querySelector('.form-err');
    const erro = (m) => { err.textContent = m; err.hidden = !m; };
    const desenhar = () => {
      const itens = Store.lista(nome);
      ul.innerHTML = itens.length ? itens.map((x, i) => {
        const fixo = FIXOS().includes(x);
        return `<li><input value="${U.esc(x)}" data-i="${i}" ${fixo ? 'disabled title="Usada automaticamente pelo sistema"' : ''} aria-label="Item ${i + 1}">
          <span class="muted">${Store.emUso(nome, x) || ''}</span>
          ${fixo ? '<span class="muted">fixa</span>' : `<button type="button" class="icon-btn" data-del="${i}" aria-label="Remover ${U.esc(x)}">✕</button>`}</li>`;
      }).join('') : '<li class="empty">Nenhum item ainda.</li>';
    };
    const adicionar = () => {
      const v = form.elements.novo.value.trim();
      if (!v) return;
      if (Store.lista(nome).includes(v)) return erro('Esse item já existe.');
      Store.setLista(nome, [...Store.lista(nome), v]);
      form.elements.novo.value = ''; erro(''); desenhar(); form.elements.novo.focus();
    };
    form.querySelector('[data-add]').onclick = adicionar;
    form.elements.novo.addEventListener('keydown', (e) => { if (e.key === 'Enter') { e.preventDefault(); adicionar(); } });
    ul.addEventListener('change', (e) => {
      const i = e.target.dataset.i; if (i === undefined) return;
      const de = Store.lista(nome)[i], para = e.target.value.trim();
      if (!para || para === de) { e.target.value = de; return; }
      if (Store.lista(nome).includes(para)) { e.target.value = de; return erro('Já existe um item com esse nome.'); }
      Store.renomearItem(nome, de, para); erro(''); desenhar();
    });
    ul.addEventListener('click', (e) => {
      const b = e.target.closest('[data-del]'); if (!b) return;
      const item = Store.lista(nome)[b.dataset.del], uso = Store.emUso(nome, item);
      if (uso) return erro(`"${item}" está em uso em ${uso} cadastro(s). Renomeie, ou troque nesses cadastros antes de remover.`);
      Store.setLista(nome, Store.lista(nome).filter((x) => x !== item)); erro(''); desenhar();
    });
    desenhar();
    form.elements.novo.focus();
  };

  function render(el) {
    const c = Store.cfg(), e = c.empresa;
    el.innerHTML = `
      <div class="page-head"><div><h1>Configurações</h1><p class="sub">Cadastro da esmalteria e preferências do sistema</p></div></div>
      <div class="cols">
        <div class="stack-col">
          <form class="card" id="f-emp">
            <header class="card-h"><h2>Dados da esmalteria</h2></header>
            <div class="grid2">
              <label class="span2">Nome<input name="nome" value="${U.esc(e.nome)}" placeholder="Ex.: Kenna Esmalteria e Escovaria"></label>
              <label>Telefone / WhatsApp<input name="telefone" value="${U.esc(e.telefone)}" inputmode="tel"></label>
              <label>Instagram<input name="instagram" value="${U.esc(e.instagram)}" placeholder="@perfil"></label>
              <label>Endereço<input name="endereco" value="${U.esc(e.endereco)}"></label>
              <label>Cidade<input name="cidade" value="${U.esc(e.cidade)}" placeholder="Ex.: Jacareí-SP"></label>
              <label class="span2">CNPJ (opcional)<input name="cnpj" value="${U.esc(e.cnpj)}"></label>
            </div>
            <div class="btns end"><button class="btn primary">Salvar dados</button></div>
          </form>

          <form class="card" id="f-hor">
            <header class="card-h"><h2>Horário de funcionamento</h2></header>
            <div class="horarios">
              ${[1, 2, 3, 4, 5, 6, 0].map((d) => { const h = c.horario[d]; return `<div class="hor-row">
                <label class="check"><input type="checkbox" name="a${d}" ${h.aberto ? 'checked' : ''}> ${U.DIAS_NOME[d][0].toUpperCase() + U.DIAS_NOME[d].slice(1)}</label>
                <input type="time" name="i${d}" value="${h.abre}" step="900" aria-label="Abre ${U.DIAS_NOME[d]}">
                <input type="time" name="f${d}" value="${h.fecha}" step="900" aria-label="Fecha ${U.DIAS_NOME[d]}"></div>`; }).join('')}
            </div>
            <p class="form-err" id="hor-err" hidden></p>
            <div class="btns end"><button class="btn primary">Salvar horários</button></div>
          </form>
        </div>

        <div class="stack-col">
          <section class="card">
            <header class="card-h"><h2>Aparência</h2></header>
            <div class="temas">
              <button type="button" class="tema-op" data-tema="claro" aria-pressed="${App.tema() === 'claro'}">
                <span class="mini"><i style="background:#1F3D2B"></i><b></b></span>Claro (padrão)</button>
              <button type="button" class="tema-op" data-tema="escuro" aria-pressed="${App.tema() === 'escuro'}">
                <span class="mini"><i style="background:#1F3D2B"></i><b style="background:#121A15"></b></span>Escuro</button>
            </div>
            ${App.pwa && !App.pwa.instalado() ? `<div class="btns" style="margin-top:14px"><button type="button" class="btn ghost" id="instalar">📲 Instalar como app</button></div>
              <p class="hint">Instala o sistema no celular ou no computador, com ícone próprio e abrindo em tela cheia.</p>` : ''}
          </section>
          <section class="card">
            <header class="card-h"><h2>Categorias e listas</h2></header>
            <ul class="plain">${Object.entries(Store.LISTAS_INFO).map(([k, v]) => `<li><span><b>${v}</b><br><span class="muted">${Store.lista(k).map(U.esc).join(', ') || 'Nenhum item'}</span></span>
              <button class="btn ghost sm" data-lista="${k}">Editar</button></li>`).join('')}</ul>
          </section>
          <section class="card">
            <header class="card-h"><h2>Backup</h2></header>
            <p class="muted">Os dados ficam só neste navegador. Copie ou baixe o backup com frequência; para restaurar, cole um backup e clique em Importar.</p>
            <textarea id="json" rows="6" spellcheck="false"></textarea>
            <div class="btns"><button class="btn ghost" id="copiar">Copiar</button><button class="btn ghost" id="baixar">Baixar arquivo</button><button class="btn primary" id="importar">Importar</button></div>
          </section>
          <section class="card">
            <header class="card-h"><h2>Recomeçar</h2></header>
            <p class="muted">Apague tudo para cadastrar do zero, ou carregue dados de exemplo para testar o sistema.</p>
            <div class="btns"><button class="btn danger" id="zerar">Apagar tudo</button><button class="btn ghost" id="demo">Carregar exemplo</button></div>
          </section>
        </div>
      </div>`;

    el.querySelector('#f-emp').onsubmit = (ev) => {
      ev.preventDefault();
      const d = Object.fromEntries(new FormData(ev.target));
      Object.keys(d).forEach((k) => { d[k] = d[k].trim(); });
      Store.setConfig({ empresa: d }); U.toast('Dados da esmalteria salvos'); App.refresh();
    };
    el.querySelector('#f-hor').onsubmit = (ev) => {
      ev.preventDefault();
      const f = ev.target.elements, horario = {};
      for (const d of [0, 1, 2, 3, 4, 5, 6]) {
        const h = { aberto: f[`a${d}`].checked, abre: f[`i${d}`].value || '08:00', fecha: f[`f${d}`].value || '18:00' };
        if (h.aberto && U.toMin(h.fecha) <= U.toMin(h.abre)) {
          const er = el.querySelector('#hor-err'); er.textContent = `${U.DIAS_NOME[d]}: o fechamento precisa ser depois da abertura.`; er.hidden = false; return;
        }
        horario[d] = h;
      }
      Store.setConfig({ horario, horarioRevisado: true }); U.toast('Horários salvos'); App.refresh();
    };
    el.querySelector('#instalar')?.addEventListener('click', () => App.instalar());
    el.querySelectorAll('[data-tema]').forEach((b) => b.onclick = () => { App.setTema(b.dataset.tema); App.refresh(); });
    el.querySelectorAll('[data-lista]').forEach((b) => b.onclick = () => App.editarLista(b.dataset.lista));

    const ta = el.querySelector('#json');
    ta.value = Store.exportar();
    el.querySelector('#copiar').onclick = async () => {
      try { await navigator.clipboard.writeText(ta.value); U.toast('Backup copiado'); } catch { ta.select(); U.toast('Selecionado: use Ctrl+C'); }
    };
    el.querySelector('#baixar').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ta.value], { type: 'application/json' }));
      a.download = `esmalteria-backup-${U.today()}.json`; a.click();
    };
    el.querySelector('#importar').onclick = () => U.confirm('Substituir todos os dados atuais pelo backup colado?', () => {
      try { Store.importar(ta.value); U.toast('Backup importado'); App.refresh(); } catch (er) { U.toast('Backup inválido: ' + er.message); }
    }, 'Importar');
    el.querySelector('#zerar').onclick = () => U.confirm('Apagar TODOS os dados (cadastros, agenda, caixa e configurações)? Isso não pode ser desfeito. Faça um backup antes, se precisar.', () => { Store.zerar(); App.refresh(); U.toast('Sistema zerado'); }, 'Apagar tudo');
    el.querySelector('#demo').onclick = () => U.confirm('Substituir tudo pelos dados de exemplo?', () => { Store.carregarExemplo(); App.refresh(); U.toast('Dados de exemplo carregados'); }, 'Carregar');
  }

  App.pages.config = { title: 'Configurações', icon: App.ICONS.config, render };
})();
