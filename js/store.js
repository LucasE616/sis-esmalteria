/* =========================================================
   store.js — "banco de dados" do protótipo (localStorage)
   Coleções: clientes, servicos, profissionais, agendamentos, caixa
   Quando houver backend, basta trocar load()/save() por chamadas à API.
   ========================================================= */
window.Store = (() => {
  const KEY = 'kenna.sistema.v1';
  const COLS = ['clientes', 'servicos', 'profissionais', 'agendamentos', 'caixa'];

  // Listas fixas usadas nos formulários (edite à vontade)
  const LISTAS = {
    categoriasServico: ['Unhas', 'Alongamento', 'Esmaltação', 'Cutilagem', 'Cabelos', 'Formação'],
    formasPagamento: ['Pix', 'Dinheiro', 'Débito', 'Crédito'],
    categoriasEntrada: ['Atendimento', 'Venda de produto', 'Curso / Formação', 'Outros'],
    categoriasSaida: ['Produtos e material', 'Aluguel', 'Contas (água, luz, internet)', 'Comissões', 'Marketing', 'Outros'],
    status: {
      agendado: 'Agendado',
      confirmado: 'Confirmado',
      concluido: 'Concluído',
      cancelado: 'Cancelado',
      faltou: 'Faltou',
    },
  };

  let db = null;
  let mem = null; // reserva caso o localStorage esteja bloqueado

  function load() {
    try { db = JSON.parse(localStorage.getItem(KEY)); } catch { db = mem; }
    if (!db || !COLS.every((c) => Array.isArray(db[c]))) { db = seed(); save(); }
  }
  function save() {
    mem = db;
    try { localStorage.setItem(KEY, JSON.stringify(db)); } catch { /* sem armazenamento: segue só em memória */ }
  }

  const all = (col) => db[col];
  const get = (col, id) => db[col].find((x) => x.id === id);
  function upsert(col, obj) {
    if (!obj.id) { obj.id = U.uid(); obj.criadoEm = new Date().toISOString(); db[col].push(obj); }
    else { const i = db[col].findIndex((x) => x.id === obj.id); if (i >= 0) db[col][i] = { ...db[col][i], ...obj }; else db[col].push(obj); }
    save();
    return obj;
  }
  function remove(col, id) { db[col] = db[col].filter((x) => x.id !== id); save(); }

  /* ---------- Regras de negócio ---------- */

  // Conflito de horário: mesma profissional, mesmo dia, horários sobrepostos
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
    let mov = ag.movId && get('caixa', ag.movId);
    mov = upsert('caixa', {
      ...(mov || {}),
      tipo: 'entrada', data: ag.data, categoria: 'Atendimento', forma, valor: Number(valor),
      descricao: `${sv ? sv.nome : 'Serviço'} — ${cli ? cli.nome : 'Cliente'}`, agendamentoId: ag.id,
    });
    upsert('agendamentos', { id: ag.id, status: 'concluido', valor: Number(valor), pagamento: forma, movId: mov.id });
  }

  // Reabre um atendimento concluído (remove a entrada do caixa)
  function reabrir(agId) {
    const ag = get('agendamentos', agId);
    if (ag.movId) remove('caixa', ag.movId);
    upsert('agendamentos', { id: agId, status: 'confirmado', movId: null, pagamento: null });
  }

  function historicoCliente(id) {
    return db.agendamentos.filter((a) => a.clienteId === id).sort((a, b) => (b.data + b.hora).localeCompare(a.data + a.hora));
  }

  function exportar() { return JSON.stringify(db, null, 2); }
  function importar(txt) {
    const d = JSON.parse(txt);
    if (!COLS.every((c) => Array.isArray(d[c]))) throw new Error('Arquivo não tem o formato esperado.');
    db = d; save();
  }
  function resetDemo() { db = seed(); save(); }
  function limpar() { db = { clientes: [], servicos: seed().servicos, profissionais: seed().profissionais, agendamentos: [], caixa: [] }; save(); }

  /* ---------- Dados de exemplo (gerados em volta da data de hoje) ---------- */
  function seed() {
    const t = U.today();
    const id = (p, n) => `${p}${n}`;
    const servicos = [
      ['Manicure', 'Unhas', 45, 35], ['Pedicure', 'Unhas', 50, 40], ['Pé e mão', 'Unhas', 90, 70],
      ['Alongamento em gel', 'Alongamento', 150, 180], ['Manutenção de alongamento', 'Alongamento', 90, 110], ['Fibra de vidro', 'Alongamento', 150, 200],
      ['Esmaltação em gel', 'Esmaltação', 60, 80], ['Blindagem', 'Esmaltação', 60, 70], ['Nail art (por unha)', 'Esmaltação', 15, 10],
      ['Cutilagem russa', 'Cutilagem', 60, 60],
      ['Escova', 'Cabelos', 45, 50], ['Escova + hidratação', 'Cabelos', 75, 90], ['Progressiva', 'Cabelos', 180, 250],
      ['Curso de alongamento', 'Formação', 480, 900],
    ].map(([nome, categoria, duracao, preco], i) => ({ id: id('s', i + 1), nome, categoria, duracao, preco, ativo: true }));

    const profissionais = [
      { id: 'p1', nome: 'Kenna', especialidades: 'Alongamento, Formação', cor: '#D9665A', comissao: 0, ativo: true },
      { id: 'p2', nome: 'Juliana', especialidades: 'Unhas, Esmaltação, Cutilagem', cor: '#1F3D2B', comissao: 40, ativo: true },
      { id: 'p3', nome: 'Bruna', especialidades: 'Cabelos, Escova', cor: '#C48A84', comissao: 40, ativo: true },
    ];

    const nomes = [
      ['Ana Paula Souza', '12991234567', '1992-03-14'], ['Beatriz Lima', '12992345678', '1998-12-02'], ['Camila Rocha', '12993456789', '1987-07-21'],
      ['Daniela Ferreira', '12994567890', '1995-12-19'], ['Eduarda Martins', '12995678901', '2000-05-30'], ['Fernanda Alves', '12996789012', '1990-09-08'],
      ['Gabriela Costa', '12997890123', '1985-12-27'], ['Helena Ribeiro', '12998901234', '1979-01-11'], ['Isabela Santos', '12999012345', '2001-04-03'],
      ['Larissa Oliveira', '12990123456', '1996-08-16'],
    ];
    const clientes = nomes.map(([nome, telefone, nascimento], i) => ({
      id: id('c', i + 1), nome, telefone, nascimento, obs: i === 2 ? 'Alergia a acetona comum' : '', criadoEm: new Date().toISOString(),
    }));

    // Agenda: alguns dias passados (concluídos) e os próximos dias
    const plano = [
      // [diaRelativo, hora, cliente, servico, profissional, status]
      [-6, '09:00', 1, 4, 'p1', 'concluido'], [-6, '14:00', 2, 3, 'p2', 'concluido'], [-5, '10:00', 3, 11, 'p3', 'concluido'],
      [-4, '15:00', 4, 7, 'p2', 'concluido'], [-3, '09:30', 5, 5, 'p1', 'concluido'], [-3, '16:00', 6, 12, 'p3', 'faltou'],
      [-2, '11:00', 7, 10, 'p2', 'concluido'], [-1, '08:30', 8, 1, 'p2', 'concluido'], [-1, '13:00', 9, 13, 'p3', 'concluido'],
      [0, '08:00', 1, 7, 'p2', 'concluido'], [0, '09:00', 10, 4, 'p1', 'confirmado'], [0, '10:00', 2, 11, 'p3', 'confirmado'],
      [0, '11:30', 3, 3, 'p2', 'agendado'], [0, '14:00', 4, 5, 'p1', 'agendado'], [0, '15:00', 5, 12, 'p3', 'agendado'],
      [0, '16:30', 6, 10, 'p2', 'agendado'],
      [1, '09:00', 7, 4, 'p1', 'agendado'], [1, '10:30', 8, 2, 'p2', 'agendado'], [1, '14:00', 9, 11, 'p3', 'agendado'],
      [2, '09:00', 10, 8, 'p2', 'agendado'], [3, '13:00', 1, 6, 'p1', 'agendado'],
    ];
    const caixa = [];
    const agendamentos = plano.map(([d, hora, c, s, p, status], i) => {
      const sv = servicos[s - 1];
      const ag = { id: id('a', i + 1), clienteId: id('c', c), servicoId: sv.id, profissionalId: p, data: U.addDays(t, d), hora,
        duracao: sv.duracao, valor: sv.preco, status, obs: '', pagamento: null, movId: null };
      if (status === 'concluido') {
        const forma = LISTAS.formasPagamento[i % 4];
        const mov = { id: id('m', i + 1), tipo: 'entrada', data: ag.data, categoria: 'Atendimento', forma, valor: sv.preco,
          descricao: `${sv.nome} — ${clientes[c - 1].nome}`, agendamentoId: ag.id };
        caixa.push(mov); ag.pagamento = forma; ag.movId = mov.id;
      }
      return ag;
    });
    caixa.push(
      { id: 'mx1', tipo: 'saida', data: U.addDays(t, -5), categoria: 'Produtos e material', forma: 'Pix', valor: 320, descricao: 'Géis e tips — fornecedor' },
      { id: 'mx2', tipo: 'saida', data: U.addDays(t, -2), categoria: 'Contas (água, luz, internet)', forma: 'Débito', valor: 185.9, descricao: 'Conta de luz' },
      { id: 'mx3', tipo: 'entrada', data: U.addDays(t, -1), categoria: 'Venda de produto', forma: 'Pix', valor: 45, descricao: 'Óleo de cutícula' },
    );
    return { clientes, servicos, profissionais, agendamentos, caixa };
  }

  load();
  return { LISTAS, all, get, upsert, remove, conflito, concluir, reabrir, historicoCliente, exportar, importar, resetDemo, limpar };
})();
