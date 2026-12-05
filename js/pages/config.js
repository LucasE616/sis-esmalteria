/* =========================================================
   Configurações — backup dos dados e dados de exemplo
   ========================================================= */
(() => {
  function render(el) {
    el.innerHTML = `
      <div class="page-head"><div><h1>Configurações</h1><p class="sub">Dados salvos apenas neste navegador (protótipo)</p></div></div>
      <div class="cols">
        <section class="card">
          <header class="card-h"><h2>Funcionamento</h2></header>
          <ul class="plain"><li><span>Segunda a sexta</span><b>8h às 20h</b></li><li><span>Sábado</span><b>8h às 18h</b></li><li><span>Domingo</span><b>Fechado</b></li></ul>
          <p class="hint">Para alterar, edite <code>HORARIO</code> em <code>js/utils.js</code>.</p>
          <header class="card-h"><h2>Dados de exemplo</h2></header>
          <p class="muted">Volte aos dados de demonstração ou comece do zero (mantém serviços e profissionais).</p>
          <div class="btns"><button class="btn ghost" id="demo">Restaurar exemplo</button><button class="btn danger" id="zerar">Começar do zero</button></div>
        </section>
        <section class="card">
          <header class="card-h"><h2>Backup</h2></header>
          <p class="muted">Copie o texto abaixo e guarde. Para restaurar, cole um backup e clique em Importar.</p>
          <textarea id="json" rows="9" spellcheck="false"></textarea>
          <div class="btns"><button class="btn ghost" id="copiar">Copiar</button><button class="btn ghost" id="baixar">Baixar arquivo</button><button class="btn primary" id="importar">Importar</button></div>
        </section>
      </div>`;
    const ta = el.querySelector('#json');
    ta.value = Store.exportar();
    el.querySelector('#copiar').onclick = async () => {
      try { await navigator.clipboard.writeText(ta.value); U.toast('Backup copiado'); } catch { ta.select(); U.toast('Selecionado: use Ctrl+C'); }
    };
    el.querySelector('#baixar').onclick = () => {
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([ta.value], { type: 'application/json' }));
      a.download = `kenna-backup-${U.today()}.json`; a.click();
    };
    el.querySelector('#importar').onclick = () => U.confirm('Substituir todos os dados atuais pelo backup colado?', () => {
      try { Store.importar(ta.value); U.toast('Backup importado'); App.refresh(); } catch (e) { U.toast('Backup inválido: ' + e.message); }
    }, 'Importar');
    el.querySelector('#demo').onclick = () => U.confirm('Substituir tudo pelos dados de exemplo?', () => { Store.resetDemo(); App.refresh(); U.toast('Dados de exemplo restaurados'); });
    el.querySelector('#zerar').onclick = () => U.confirm('Apagar clientes, agendamentos e caixa?', () => { Store.limpar(); App.refresh(); U.toast('Dados apagados'); }, 'Apagar');
  }

  App.pages.config = { title: 'Configurações', icon: App.ICONS.config, render };
})();
