/* =========================================================
   store.js — "banco de dados" do protótipo (localStorage)
   O sistema começa VAZIO. Tudo é cadastrado pela interface.
   Dados de exemplo podem ser carregados em Configurações.

   Estrutura:
     config       { empresa, horario, listas }
     clientes, servicos, profissionais (funcionários), produtos,
     estoque (movimentos de produto), agendamentos, caixa
   Quando houver backend, basta trocar load()/save() por chamadas à API.
   ========================================================= */
window.Store = (() => {
  const KEY = 'kenna.sistema.v2';
  const COLS = ['clientes', 'servicos', 'profissionais', 'produtos', 'estoque', 'agendamentos', 'caixa', 'canais', 'mensagens', 'notas', 'conversas', 'msgsCliente', 'emails'];

  // Status de agendamento (fixos, usados nas regras do sistema)
  const STATUS = { agendado: 'Agendado', confirmado: 'Confirmado', concluido: 'Concluído', cancelado: 'Cancelado', faltou: 'Faltou' };

  // Categorias que o sistema usa nos lançamentos automáticos do caixa
  const CAT_ATENDIMENTO = 'Atendimento';
  const CAT_VENDA = 'Venda de produto';
  const CAT_COMPRA = 'Compra de produtos';

  // Nomes legíveis das listas editáveis (Configurações → Categorias)
  const LISTAS_INFO = {
    servico: 'Categorias de serviço',
    produto: 'Categorias de produto',
    cargo: 'Cargos da equipe',
    pagamento: 'Formas de pagamento',
    entrada: 'Categorias de entrada (caixa)',
    saida: 'Categorias de saída (caixa)',
  };
  // Onde cada lista é usada (para renomear e checar uso)
  const USO = { servico: ['servicos', 'categoria'], produto: ['produtos', 'categoria'], cargo: ['profissionais', 'cargo'],
    pagamento: ['caixa', 'forma'], entrada: ['caixa', 'categoria'], saida: ['caixa', 'categoria'] };

  function configPadrao() {
    const h = (aberto, abre, fecha) => ({ aberto, abre, fecha });
    return {
      empresa: { nome: '', telefone: '', instagram: '', endereco: '', cidade: '', cnpj: '' },
      horario: { 0: h(false, '08:00', '18:00'), 1: h(true, '08:00', '20:00'), 2: h(true, '08:00', '20:00'), 3: h(true, '08:00', '20:00'),
        4: h(true, '08:00', '20:00'), 5: h(true, '08:00', '20:00'), 6: h(true, '08:00', '18:00') },
      listas: {
        servico: [],
        produto: [],
        cargo: [],
        pagamento: ['Pix', 'Dinheiro', 'Débito', 'Crédito'],
        entrada: [CAT_ATENDIMENTO, CAT_VENDA, 'Outros'],
        saida: [CAT_COMPRA, 'Aluguel', 'Contas (água, luz, internet)', 'Comissões', 'Outros'],
      },
      passosOcultos: false,
      whatsapp: {
        abrirEm: 'app',          // 'app' (WhatsApp instalado) ou 'web' (WhatsApp Web)
        numeros: [],             // { id, nome, numero, funcionarioId, principal }
        modelos: modelosPadrao(),
      },
      // Integrações. Senhas e tokens NÃO ficam aqui: serão guardados no servidor.
      integracoes: {
        whatsapp: {
          provedor: 'nenhum', // 'nenhum' | 'oficial' | 'naooficial'
          oficial: { phoneId: '', wabaId: '', versao: '', webhookUrl: '' },
          naooficial: { servico: 'evolution', url: '', instancia: '' },
        },
        email: { nome: '', email: '', smtpHost: '', smtpPorta: '587', smtpSeguranca: 'STARTTLS', imapHost: '', imapPorta: '993', usuario: '' },
      },
    };
  }

  // Modelos de mensagem. Variáveis: {primeiro_nome} {cliente} {servico} {data} {hora} {profissional} {esmalteria}
  function modelosPadrao() {
    return [
      { id: 'confirmacao', chave: 'confirmacao', nome: 'Confirmação de horário', texto: 'Olá, {primeiro_nome}! Confirmando seu horário na {esmalteria}: {servico}, {data} às {hora} com {profissional}. Podemos confirmar? 💅' },
      { id: 'lembrete', chave: 'lembrete', nome: 'Lembrete (véspera)', texto: 'Oi, {primeiro_nome}! Passando para lembrar do seu horário amanhã, {data} às {hora} ({servico}). Te esperamos na {esmalteria}!' },
      { id: 'aniversario', chave: 'aniversario', nome: 'Aniversário', texto: 'Feliz aniversário, {primeiro_nome}! 🎉 Um presente da {esmalteria} te espera neste mês.' },
      { id: 'pos', chave: 'pos', nome: 'Pós-atendimento', texto: 'Oi, {primeiro_nome}! Obrigada pela visita na {esmalteria}. Gostou do resultado? Sua opinião é muito importante pra gente.' },
    ];
  }
  const vazio = () => ({ config: configPadrao(), clientes: [], servicos: [], profissionais: [], produtos: [], estoque: [], agendamentos: [], caixa: [], canais: [], mensagens: [], notas: [], conversas: [], msgsCliente: [], emails: [], leituras: {} });

  // Garante que dados antigos/importados tenham todos os campos
  function normalizar(d) {
    const base = vazio();
    const out = { ...base, ...d };
    COLS.forEach((c) => { if (!Array.isArray(out[c])) out[c] = []; });
    out.config = { ...base.config, ...(d.config || {}) };
    out.config.empresa = { ...base.config.empresa, ...(d.config?.empresa || {}) };
    out.config.horario = { ...base.config.horario, ...(d.config?.horario || {}) };
    out.config.listas = { ...base.config.listas, ...(d.config?.listas || {}) };
    out.config.whatsapp = { ...base.config.whatsapp, ...(d.config?.whatsapp || {}) };
    const bi = base.config.integracoes, di = d.config?.integracoes || {};
    out.config.integracoes = {
      whatsapp: { ...bi.whatsapp, ...(di.whatsapp || {}), oficial: { ...bi.whatsapp.oficial, ...(di.whatsapp?.oficial || {}) }, naooficial: { ...bi.whatsapp.naooficial, ...(di.whatsapp?.naooficial || {}) } },
      email: { ...bi.email, ...(di.email || {}) },
    };
    if (typeof out.leituras !== 'object' || !out.leituras) out.leituras = {};
    return out;
  }

  let db = null;
  let mem = null; // reserva caso o localStorage esteja bloqueado

  function load() {
    let d = null;
    try { d = JSON.parse(localStorage.getItem(KEY)); } catch { d = mem; }
    db = d ? normalizar(d) : vazio();
    save();
  }
  function save() {
    mem = db;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* sem armazenamento: segue só em memória */ }
  }

  /* ---------- Acesso genérico ---------- */
  const all = (col) => db[col];
  const get = (col, id) => db[col].find((x) => x.id === id);
  function upsert(col, obj) {
    if (!obj.id) { obj.id = U.uid(); obj.criadoEm = new Date().toISOString(); db[col].push(obj); }
    else { const i = db[col].findIndex((x) => x.id === obj.id); if (i >= 0) db[col][i] = { ...db[col][i], ...obj }; else db[col].push(obj); }
    save();
    return obj;
  }
  function remove(col, id) { db[col] = db[col].filter((x) => x.id !== id); save(); }

  /* ---------- Configuração ---------- */
  const cfg = () => db.config;
  const lista = (nome) => db.config.listas[nome] || [];
  function setConfig(patch) { db.config = { ...db.config, ...patch }; save(); }
  function setLista(nome, itens) { db.config.listas[nome] = itens; save(); }
  // Renomeia um item de lista e atualiza os cadastros que usam ele
  function renomearItem(nome, de, para) {
    db.config.listas[nome] = lista(nome).map((x) => (x === de ? para : x));
    const [col, campo] = USO[nome];
    db[col].forEach((x) => { if (x[campo] === de && (nome !== 'entrada' && nome !== 'saida' || x.tipo === nome)) x[campo] = para; });
    save();
  }
  function emUso(nome, item) {
    const [col, campo] = USO[nome];
    return db[col].filter((x) => x[campo] === item && (nome !== 'entrada' && nome !== 'saida' || x.tipo === nome)).length;
  }

  /* ---------- Regras: agenda ---------- */
  function conflito(ag) {
    const ini = U.toMin(ag.hora), fim = ini + Number(ag.duracao);
    return db.agendamentos.find((o) => o.id !== ag.id && o.data === ag.data && o.profissionalId === ag.profissionalId &&
      !['cancelado', 'faltou'].includes(o.status) &&
      ini < U.toMin(o.hora) + Number(o.duracao) && U.toMin(o.hora) < fim);
  }

  // Conclui um atendimento e lança a entrada no caixa
  function concluir(agId, forma, valor) {
    const ag = get('agendamentos', agId);
    const cli = get('clientes', ag.clienteId), sv = get('servicos', ag.servicoId);
    const mov = upsert('caixa', {
      ...((ag.movId && get('caixa', ag.movId)) || {}),
      tipo: 'entrada', data: ag.data, categoria: CAT_ATENDIMENTO, forma, valor: Number(valor),
      descricao: `${sv ? sv.nome : 'Serviço'} — ${cli ? cli.nome : 'Cliente'}`, agendamentoId: ag.id,
    });
    upsert('agendamentos', { id: ag.id, status: 'concluido', valor: Number(valor), pagamento: forma, movId: mov.id });
  }
  function reabrir(agId) {
    const ag = get('agendamentos', agId);
    if (ag.movId) remove('caixa', ag.movId);
    upsert('agendamentos', { id: agId, status: 'confirmado', movId: null, pagamento: null });
  }
  function historicoCliente(id) {
    return db.agendamentos.filter((a) => a.clienteId === id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  /* ---------- Regras: produtos e estoque ----------
     tipo: 'venda'     sai do estoque e entra no caixa
           'reposicao' entra no estoque e (opcional) sai do caixa
           'ajuste'    corrige a quantidade (pode ser negativa), sem caixa */
  function movimentarEstoque({ produtoId, tipo, qtd, valor = 0, forma = '', data = U.today(), clienteId = '', obs = '', lancarCaixa = true }) {
    const p = get('produtos', produtoId);
    qtd = Number(qtd);
    const delta = tipo === 'venda' ? -qtd : qtd;
    upsert('produtos', { id: p.id, estoque: Number(p.estoque || 0) + delta });
    let movId = null;
    if (lancarCaixa && tipo !== 'ajuste' && Number(valor) > 0) {
      const cli = clienteId && get('clientes', clienteId);
      movId = upsert('caixa', {
        tipo: tipo === 'venda' ? 'entrada' : 'saida', data, forma, valor: Number(valor),
        categoria: tipo === 'venda' ? CAT_VENDA : CAT_COMPRA,
        descricao: `${tipo === 'venda' ? 'Venda' : 'Reposição'}: ${qtd}× ${p.nome}${cli ? ' — ' + cli.nome : ''}`,
      }).id;
    }
    return upsert('estoque', { produtoId, tipo, qtd, valor: Number(valor), forma, data, clienteId, obs, movId });
  }
  const movimentosProduto = (id) => db.estoque.filter((m) => m.produtoId === id)
    .sort((a, b) => (b.data + (b.criadoEm || '')).localeCompare(a.data + (a.criadoEm || '')));

  /* ---------- Usuário atual ----------
     Sem login real: cada aparelho escolhe "quem está usando" entre os funcionários.
     Salvo separado dos dados (não vai no backup). */
  const USER_KEY = 'kenna.usuario';
  function usuario() {
    let id = null;
    try { id = localStorage.getItem(USER_KEY); } catch { /* */ }
    const ativos = db.profissionais.filter((p) => p.ativo);
    return ativos.find((p) => p.id === id) || ativos[0] || null;
  }
  function setUsuario(id) { try { localStorage.setItem(USER_KEY, id); } catch { /* */ } }

  /* ---------- Comunicação interna ----------
     canal: { id, nome, descricao, tipo: 'canal'|'dm', membros: [ids] (só dm) }
     mensagem: { id, canalId, autorId, texto, em (ISO) } */
  function garantirGeral() {
    if (!db.canais.some((c) => c.tipo !== 'dm')) upsert('canais', { nome: 'geral', descricao: 'Avisos e conversas da equipe', tipo: 'canal' });
  }
  function canalDireto(a, b) {
    const ids = [a, b].sort();
    return db.canais.find((c) => c.tipo === 'dm' && c.membros.join() === ids.join()) || upsert('canais', { nome: '', tipo: 'dm', membros: ids });
  }
  const mensagensDo = (canalId) => db.mensagens.filter((m) => m.canalId === canalId).sort((a, b) => a.em.localeCompare(b.em));
  function marcarLido(userId, canalId) { db.leituras[userId] = { ...(db.leituras[userId] || {}), [canalId]: new Date().toISOString() }; save(); }
  function naoLidas(userId, canalId) {
    const ult = db.leituras[userId]?.[canalId] || '';
    return db.mensagens.filter((m) => m.canalId === canalId && m.autorId !== userId && m.em > ult).length;
  }

  /* ---------- Anotações ----------
     nota: { id, autorId, titulo, texto, cor, fixada, compartilhada: 'ninguem'|'todos'|'alguns', com: [ids], atualizadaEm } */
  function podeVer(nota, userId) {
    return nota.autorId === userId || nota.compartilhada === 'todos' || (nota.compartilhada === 'alguns' && (nota.com || []).includes(userId));
  }

  /* ---------- Conversas com clientes (WhatsApp) ----------
     conversa: { id, clienteId, nome, telefone, atendenteId, status: 'aberta'|'resolvida', naoLidas, ultimaEm }
     msgCliente: { id, conversaId, de: 'cliente'|'equipe', autorId, texto, em, status } */
  const soDigitos = (t) => String(t || '').replace(/\D/g, '').replace(/^55(?=\d{10,11}$)/, '');
  function conversaDe({ clienteId = '', telefone = '', nome = '' }) {
    const c = clienteId && get('clientes', clienteId);
    const tel = soDigitos(c ? c.telefone : telefone);
    let conv = db.conversas.find((x) => (clienteId && x.clienteId === clienteId) || (tel && soDigitos(x.telefone) === tel));
    if (!conv) {
      const cli = c || db.clientes.find((x) => tel && soDigitos(x.telefone) === tel);
      conv = upsert('conversas', { clienteId: cli?.id || '', nome: cli?.nome || nome || telefone, telefone: cli?.telefone || telefone,
        atendenteId: '', status: 'aberta', naoLidas: 0, ultimaEm: new Date().toISOString() });
    }
    return conv;
  }
  function registrarMsgCliente(conversaId, msg) {
    const m = upsert('msgsCliente', { conversaId, em: new Date().toISOString(), ...msg });
    const conv = get('conversas', conversaId);
    upsert('conversas', { id: conversaId, ultimaEm: m.em, status: 'aberta',
      naoLidas: msg.de === 'cliente' ? Number(conv.naoLidas || 0) + 1 : conv.naoLidas });
    return m;
  }
  const msgsDaConversa = (id) => db.msgsCliente.filter((m) => m.conversaId === id).sort((a, b) => a.em.localeCompare(b.em));

  /* ---------- Backup / reset ---------- */
  function exportar() { return JSON.stringify(db, null, 2); }
  function importar(txt) {
    const d = JSON.parse(txt);
    if (typeof d !== 'object' || !Array.isArray(d.clientes)) throw new Error('arquivo sem o formato esperado.');
    db = normalizar(d); save();
  }
  function zerar() { db = vazio(); save(); }
  function carregarExemplo() { db = normalizar(exemplo()); save(); }

  /* ---------- Dados de exemplo (opcionais) ---------- */
  function exemplo() {
    const t = U.today();
    const config = configPadrao();
    config.empresa = { nome: 'Kenna Esmalteria e Escovaria', telefone: '(12) 99999-0000', instagram: '@kennaesmalteriaescovaria',
      endereco: 'Pátio Villa Branca', cidade: 'Jacareí-SP', cnpj: '' };
    config.listas.servico = ['Unhas', 'Alongamento', 'Esmaltação', 'Cutilagem', 'Cabelos', 'Formação'];
    config.listas.produto = ['Esmaltes', 'Tratamento', 'Cabelos', 'Acessórios'];
    config.listas.cargo = ['Proprietária', 'Manicure', 'Cabeleireira', 'Recepção'];

    const servicos = [
      ['Manicure', 'Unhas', 45, 35], ['Pedicure', 'Unhas', 50, 40], ['Pé e mão', 'Unhas', 90, 70],
      ['Alongamento em gel', 'Alongamento', 150, 180], ['Manutenção de alongamento', 'Alongamento', 90, 110], ['Fibra de vidro', 'Alongamento', 150, 200],
      ['Esmaltação em gel', 'Esmaltação', 60, 80], ['Blindagem', 'Esmaltação', 60, 70], ['Cutilagem russa', 'Cutilagem', 60, 60],
      ['Escova', 'Cabelos', 45, 50], ['Escova + hidratação', 'Cabelos', 75, 90], ['Progressiva', 'Cabelos', 180, 250],
      ['Curso de alongamento', 'Formação', 480, 900],
    ].map(([nome, categoria, duracao, preco], i) => ({ id: `s${i + 1}`, nome, categoria, duracao, preco, ativo: true }));

    const profissionais = [
      { id: 'p1', nome: 'Kenna', cargo: 'Proprietária', telefone: '', especialidades: 'Alongamento, Formação', cor: '#D9665A', comissao: 0, atende: true, ativo: true },
      { id: 'p2', nome: 'Juliana', cargo: 'Manicure', telefone: '', especialidades: 'Unhas, Esmaltação, Cutilagem', cor: '#1F3D2B', comissao: 40, atende: true, ativo: true },
      { id: 'p3', nome: 'Bruna', cargo: 'Cabeleireira', telefone: '', especialidades: 'Cabelos, Escova', cor: '#C48A84', comissao: 40, atende: true, ativo: true },
    ];

    const produtos = [
      ['Esmalte cremoso', 'Esmaltes', 4.5, 12, 24, 6], ['Top coat brilho', 'Esmaltes', 9, 22, 8, 4], ['Óleo de cutícula', 'Tratamento', 12, 30, 5, 5],
      ['Base fortalecedora', 'Tratamento', 11, 28, 3, 4], ['Leave-in', 'Cabelos', 25, 55, 6, 3], ['Lixa descartável (kit)', 'Acessórios', 3, 8, 30, 10],
    ].map(([nome, categoria, custo, preco, estoque, minimo], i) => ({ id: `pr${i + 1}`, nome, categoria, custo, preco, estoque, minimo, codigo: '', ativo: true }));

    const clientes = [
      ['Ana Paula Souza', '12991234567', '1992-03-14'], ['Beatriz Lima', '12992345678', '1998-12-02'], ['Camila Rocha', '12993456789', '1987-07-21'],
      ['Daniela Ferreira', '12994567890', '1995-12-19'], ['Eduarda Martins', '12995678901', '2000-05-30'], ['Fernanda Alves', '12996789012', '1990-09-08'],
    ].map(([nome, telefone, nascimento], i) => ({ id: `c${i + 1}`, nome, telefone, nascimento, obs: '' }));

    const plano = [
      [-3, '09:00', 1, 4, 'p1', 'concluido'], [-2, '14:00', 2, 3, 'p2', 'concluido'], [-1, '10:00', 3, 10, 'p3', 'concluido'],
      [0, '09:00', 4, 7, 'p2', 'confirmado'], [0, '10:00', 5, 11, 'p3', 'agendado'], [0, '14:00', 6, 5, 'p1', 'agendado'],
      [1, '09:30', 1, 1, 'p2', 'agendado'], [1, '15:00', 2, 10, 'p3', 'agendado'],
    ];
    // Exemplo não marca nada no domingo (fechado): passados vão para sábado, futuros para segunda
    const semDomingo = (dt, d) => (U.parse(dt).getDay() === 0 ? U.addDays(dt, d < 0 ? -1 : 1) : dt);
    const caixa = [];
    const agendamentos = plano.map(([d, hora, c, s, p, status], i) => {
      const sv = servicos[s - 1];
      const ag = { id: `a${i + 1}`, clienteId: `c${c}`, servicoId: sv.id, profissionalId: p, data: semDomingo(U.addDays(t, d), d), hora,
        duracao: sv.duracao, valor: sv.preco, status, obs: '', pagamento: null, movId: null };
      if (status === 'concluido') {
        const mov = { id: `m${i + 1}`, tipo: 'entrada', data: ag.data, categoria: CAT_ATENDIMENTO, forma: 'Pix', valor: sv.preco,
          descricao: `${sv.nome} — ${clientes[c - 1].nome}`, agendamentoId: ag.id };
        caixa.push(mov); ag.pagamento = 'Pix'; ag.movId = mov.id;
      }
      return ag;
    });
    caixa.push({ id: 'mx1', tipo: 'saida', data: U.addDays(t, -2), categoria: 'Contas (água, luz, internet)', forma: 'Débito', valor: 185.9, descricao: 'Conta de luz' });
    config.whatsapp.numeros = [{ id: 'w1', nome: 'Recepção', numero: '(12) 99999-0000', funcionarioId: '', principal: true }];
    const agora = Date.now(), min = (n) => new Date(agora - n * 60000).toISOString();
    const canais = [{ id: 'cg', nome: 'geral', descricao: 'Avisos e conversas da equipe', tipo: 'canal' }, { id: 'ce', nome: 'estoque', descricao: 'Pedidos de material e reposição', tipo: 'canal' }];
    const mensagens = [
      { id: 'mm1', canalId: 'cg', autorId: 'p1', texto: 'Bom dia, meninas! Sábado é dia cheio, vamos caprichar ✨', em: min(180) },
      { id: 'mm2', canalId: 'cg', autorId: 'p2', texto: 'Bom dia! A cliente das 9h pediu para chegar 15 min antes.', em: min(170) },
      { id: 'mm3', canalId: 'ce', autorId: 'p3', texto: 'O leave-in está acabando, só temos 6 unidades.', em: min(90) },
    ];
    const notas = [
      { id: 'n1', autorId: 'p1', titulo: 'Ideias de promoção', texto: 'Combo pé e mão + esmaltação em gel no Dia das Mães.\nPacote de manutenção mensal para alongamento.', cor: '#F6E1DE', fixada: true, compartilhada: 'todos', com: [], atualizadaEm: min(300) },
      { id: 'n2', autorId: 'p1', titulo: 'Pagar fornecedor', texto: 'Boleto dos géis vence dia 10.', cor: '#FFF1C9', fixada: false, compartilhada: 'ninguem', com: [], atualizadaEm: min(60) },
    ];
    clientes[0].email = 'anapaula@exemplo.com'; clientes[1].email = 'bia.lima@exemplo.com';
    const conversas = [
      { id: 'cv1', clienteId: 'c1', nome: clientes[0].nome, telefone: clientes[0].telefone, atendenteId: 'p2', status: 'aberta', naoLidas: 1, ultimaEm: min(12) },
      { id: 'cv2', clienteId: 'c3', nome: clientes[2].nome, telefone: clientes[2].telefone, atendenteId: '', status: 'aberta', naoLidas: 2, ultimaEm: min(40) },
      { id: 'cv3', clienteId: '', nome: 'Número novo', telefone: '12988887777', atendenteId: '', status: 'aberta', naoLidas: 1, ultimaEm: min(75) },
      { id: 'cv4', clienteId: 'c2', nome: clientes[1].nome, telefone: clientes[1].telefone, atendenteId: 'p1', status: 'resolvida', naoLidas: 0, ultimaEm: min(1440) },
    ];
    const msgsCliente = [
      ['cv1', 'equipe', 'p2', 'Olá, Ana! Confirmando seu horário amanhã às 09:30. Podemos confirmar? 💅', 30],
      ['cv1', 'cliente', '', 'Confirmado! Posso levar uma referência de cor?', 12],
      ['cv2', 'cliente', '', 'Oi, boa tarde! Vocês têm horário para alongamento na terça?', 45],
      ['cv2', 'cliente', '', 'De preferência depois das 17h', 40],
      ['cv3', 'cliente', '', 'Olá! Quanto custa a escova com hidratação?', 75],
      ['cv4', 'cliente', '', 'Amei o resultado, obrigada!', 1450],
      ['cv4', 'equipe', 'p1', 'Que bom, Bia! Te esperamos na próxima 💕', 1440],
    ].map(([conversaId, de, autorId, texto, m], i) => ({ id: `mc${i + 1}`, conversaId, de, autorId, texto, em: min(m), status: de === 'cliente' ? 'recebida' : 'enviada' }));
    const emails = [
      { id: 'e1', pasta: 'entrada', de: 'fornecedor@belezadistribuidora.com.br', deNome: 'Beleza Distribuidora', para: '', assunto: 'Pedido #4521 enviado', corpo: 'Olá!\n\nSeu pedido de géis e tips foi despachado e chega em até 3 dias úteis.\n\nAtenciosamente,\nBeleza Distribuidora', em: min(200), lido: false },
      { id: 'e2', pasta: 'entrada', de: 'anapaula@exemplo.com', deNome: 'Ana Paula Souza', para: '', assunto: 'Nota fiscal do curso', corpo: 'Oi! Vocês conseguem me mandar a nota fiscal do curso de alongamento?\n\nObrigada,\nAna', em: min(600), lido: true, clienteId: 'c1' },
      { id: 'e3', pasta: 'enviados', de: '', para: 'bia.lima@exemplo.com', paraNome: 'Beatriz Lima', assunto: 'Promoção de dezembro', corpo: 'Oi, Bia!\n\nEm dezembro, pé e mão + esmaltação em gel com 15% de desconto.\n\nKenna Esmalteria', em: min(1500), lido: true, status: 'simulado', clienteId: 'c2' },
    ];
    return { config, clientes, servicos, profissionais, produtos, estoque: [], agendamentos, caixa, canais, mensagens, notas, conversas, msgsCliente, emails, leituras: {} };
  }

  load();
  return { STATUS, LISTAS_INFO, CAT_ATENDIMENTO, CAT_VENDA, CAT_COMPRA,
    all, get, upsert, remove, cfg, lista, setConfig, setLista, renomearItem, emUso,
    conflito, concluir, reabrir, historicoCliente, movimentarEstoque, movimentosProduto,
    exportar, importar, zerar, carregarExemplo,
    conversaDe, registrarMsgCliente, msgsDaConversa,
    usuario, setUsuario, garantirGeral, canalDireto, mensagensDo, marcarLido, naoLidas, podeVer };
})();
