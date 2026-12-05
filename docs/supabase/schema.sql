-- =====================================================================
-- Esboço do esquema Postgres/Supabase para o sistema da esmalteria
-- STATUS: rascunho para a Etapa 1 do docs/PLANEJAMENTO.md (ainda não executado)
-- Uma esmalteria por projeto Supabase (single-tenant). Para virar SaaS,
-- acrescentar empresa_id em todas as tabelas e nas políticas de RLS.
-- Nomes em português para casar com o front-end (js/store.js).
-- =====================================================================

create extension if not exists "pgcrypto";

-- ---------- Usuários e funcionários ----------
-- Cada login (auth.users) aponta para um funcionário. Funcionário pode existir sem login.
create table funcionarios (
  id uuid primary key default gen_random_uuid(),
  user_id uuid unique references auth.users(id) on delete set null,
  nome text not null,
  cargo text,
  telefone text,
  email text,
  admissao date,
  especialidades text,
  comissao numeric(5,2) not null default 0,
  cor text not null default '#D9665A',
  atende boolean not null default true,       -- tem coluna na agenda
  papel text not null default 'equipe' check (papel in ('admin','equipe')),
  ativo boolean not null default true,
  criado_em timestamptz not null default now()
);

-- Função auxiliar: funcionário logado
create or replace function eu() returns uuid language sql stable security definer as $$
  select id from funcionarios where user_id = auth.uid()
$$;
create or replace function sou_admin() returns boolean language sql stable security definer as $$
  select exists(select 1 from funcionarios where user_id = auth.uid() and papel = 'admin' and ativo)
$$;

-- ---------- Configuração (linha única) ----------
-- Guarda empresa, horario, listas, whatsapp (números/modelos) e integracoes
-- (SEM segredos) no mesmo formato JSON do front: ver docs/MODELO-DE-DADOS.md
create table configuracao (
  id int primary key default 1 check (id = 1),
  dados jsonb not null default '{}'::jsonb,
  atualizado_em timestamptz not null default now()
);
-- Segredos (tokens da Meta/Evolution, senha SMTP/IMAP): usar Supabase Vault
-- ou "secrets" das Edge Functions. NUNCA numa tabela legível pelo navegador.

-- ---------- Cadastros ----------
create table clientes (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  telefone text,            -- só dígitos com DDD, ex.: 12991234567
  email text,
  nascimento date,
  obs text,
  criado_em timestamptz not null default now()
);
create index on clientes (telefone);

create table servicos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  categoria text,
  duracao int not null default 60,       -- minutos
  preco numeric(10,2) not null default 0,
  descricao text,
  ativo boolean not null default true
);

create table produtos (
  id uuid primary key default gen_random_uuid(),
  nome text not null,
  codigo text,
  categoria text,
  custo numeric(10,2) not null default 0,
  preco numeric(10,2) not null default 0,
  estoque int not null default 0,
  minimo int not null default 0,
  ativo boolean not null default true
);

-- ---------- Agenda e financeiro ----------
create table caixa (
  id uuid primary key default gen_random_uuid(),
  tipo text not null check (tipo in ('entrada','saida')),
  data date not null default current_date,
  descricao text not null,
  categoria text,
  forma text,
  valor numeric(10,2) not null check (valor >= 0),
  agendamento_id uuid,                   -- FK adicionada abaixo
  criado_por uuid references funcionarios(id),
  criado_em timestamptz not null default now()
);

create table agendamentos (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid not null references clientes(id),
  servico_id uuid not null references servicos(id),
  funcionario_id uuid not null references funcionarios(id),
  data date not null,
  hora time not null,
  duracao int not null,
  valor numeric(10,2) not null default 0,
  status text not null default 'agendado' check (status in ('agendado','confirmado','concluido','cancelado','faltou')),
  obs text,
  pagamento text,
  mov_id uuid references caixa(id) on delete set null,
  criado_em timestamptz not null default now()
);
create index on agendamentos (data, funcionario_id);
alter table caixa add constraint caixa_agendamento_fk foreign key (agendamento_id) references agendamentos(id) on delete set null;

-- Regra de conflito (hoje em Store.conflito): impedir sobreposição por funcionário.
-- Opção: extension btree_gist + exclusion constraint sobre tsrange(data+hora, data+hora+duracao)
-- filtrando status not in ('cancelado','faltou'). Alternativa: validar numa RPC.

create table estoque_movimentos (
  id uuid primary key default gen_random_uuid(),
  produto_id uuid not null references produtos(id),
  tipo text not null check (tipo in ('venda','reposicao','ajuste')),
  qtd int not null,
  valor numeric(10,2) not null default 0,
  forma text,
  data date not null default current_date,
  cliente_id uuid references clientes(id),
  obs text,
  mov_id uuid references caixa(id) on delete set null,
  criado_em timestamptz not null default now()
);

-- Regras que devem virar funções (RPC) para serem atômicas:
--   concluir_atendimento(agendamento_id, forma, valor)  -> cria caixa + atualiza agendamento
--   reabrir_atendimento(agendamento_id)                 -> apaga caixa vinculado
--   movimentar_estoque(produto_id, tipo, qtd, valor, forma, cliente_id, obs, lancar_caixa)

-- ---------- Chat interno ----------
create table canais (
  id uuid primary key default gen_random_uuid(),
  nome text,
  descricao text,
  tipo text not null default 'canal' check (tipo in ('canal','dm')),
  membros uuid[] not null default '{}',   -- só para dm
  criado_em timestamptz not null default now()
);
create table mensagens (
  id uuid primary key default gen_random_uuid(),
  canal_id uuid not null references canais(id) on delete cascade,
  autor_id uuid not null references funcionarios(id),
  texto text not null,
  em timestamptz not null default now()
);
create index on mensagens (canal_id, em);
create table leituras (
  funcionario_id uuid references funcionarios(id) on delete cascade,
  canal_id uuid references canais(id) on delete cascade,
  lido_em timestamptz not null default now(),
  primary key (funcionario_id, canal_id)
);

-- ---------- Anotações ----------
create table notas (
  id uuid primary key default gen_random_uuid(),
  autor_id uuid not null references funcionarios(id),
  titulo text,
  texto text,
  cor text,
  fixada boolean not null default false,
  compartilhada text not null default 'ninguem' check (compartilhada in ('ninguem','todos','alguns')),
  com uuid[] not null default '{}',
  atualizada_em timestamptz not null default now()
);

-- ---------- Atendimento a clientes (WhatsApp) ----------
create table conversas (
  id uuid primary key default gen_random_uuid(),
  cliente_id uuid references clientes(id),
  nome text,
  telefone text not null unique,          -- dígitos, chave de busca do webhook
  atendente_id uuid references funcionarios(id),
  status text not null default 'aberta' check (status in ('aberta','resolvida')),
  nao_lidas int not null default 0,
  ultima_em timestamptz not null default now()
);
create table msgs_cliente (
  id uuid primary key default gen_random_uuid(),
  conversa_id uuid not null references conversas(id) on delete cascade,
  de text not null check (de in ('cliente','equipe')),
  autor_id uuid references funcionarios(id),
  texto text,
  midia_url text,                         -- futuras imagens/áudios (Storage)
  externo_id text,                        -- id da mensagem na Meta/Evolution (dedupe, status)
  status text not null default 'pendente' check (status in ('recebida','pendente','enviada','entregue','lida','erro')),
  em timestamptz not null default now()
);
create index on msgs_cliente (conversa_id, em);

-- ---------- E-mail ----------
create table emails (
  id uuid primary key default gen_random_uuid(),
  pasta text not null check (pasta in ('entrada','enviados')),
  de text, de_nome text, para text, para_nome text,
  assunto text, corpo text,
  em timestamptz not null default now(),
  lido boolean not null default false,
  status text,                            -- enviados: pendente | enviado | erro
  cliente_id uuid references clientes(id),
  resposta_de uuid references emails(id),
  message_id text unique                  -- Message-ID do e-mail (evita duplicar no IMAP)
);

-- =====================================================================
-- RLS (Row Level Security) — resumo das políticas a criar
-- =====================================================================
-- Ativar RLS em TODAS as tabelas: alter table <t> enable row level security;
-- Regra geral: só funcionário logado e ativo (eu() is not null) lê/escreve.
--   create policy equipe_le on clientes for select using (eu() is not null);
--   create policy equipe_escreve on clientes for all using (eu() is not null) with check (eu() is not null);
-- Exceções:
--   funcionarios, configuracao: escrita só sou_admin()
--   caixa: excluir só sou_admin() (opcional: equipe só lança)
--   mensagens: insert com autor_id = eu(); delete só do autor
--   canais tipo 'dm': select só se eu() = any(membros)
--   notas: select se autor_id = eu() or compartilhada='todos' or eu() = any(com);
--          insert/update/delete só autor_id = eu()
-- Realtime: habilitar publicação em mensagens, msgs_cliente, conversas, agendamentos.
