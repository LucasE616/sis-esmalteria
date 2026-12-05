# Modelo de dados atual (protótipo)

Hoje todos os dados ficam em **um único objeto JSON** salvo no `localStorage`, na chave `kenna.sistema.v2`.
Quem lê e grava é só o `js/store.js`. As telas nunca acessam o `localStorage` direto.

Outras chaves do `localStorage`, que ficam **fora** do backup:

| Chave | Conteúdo |
|---|---|
| `kenna.tema.v2` | `'escuro'` ou ausente (o tema claro é o padrão) |
| `kenna.usuario` | id do funcionário escolhido em "Usando como" (login simulado) |

## Estrutura do objeto

```text
{
  config,          // objeto único (ver abaixo)
  clientes[], servicos[], profissionais[], produtos[], estoque[],
  agendamentos[], caixa[],
  canais[], mensagens[], notas[], leituras{},     // chat interno e anotações
  conversas[], msgsCliente[], emails[]            // atendimento a clientes
}
```

Todo registro tem `id` (string gerada por `U.uid()`) e `criadoEm` (ISO), que são criados pelo `Store.upsert`.
As datas de negócio usam `YYYY-MM-DD` no horário local e as horas usam `HH:MM`.

### config
| Campo | Tipo / exemplo |
|---|---|
| `empresa` | `{ nome, telefone, instagram, endereco, cidade, cnpj }` |
| `horario` | `{ 0..6: { aberto: bool, abre: 'HH:MM', fecha: 'HH:MM' } }`, onde 0 = domingo |
| `horarioRevisado` | bool, usado nos "Primeiros passos" |
| `listas` | `{ servico[], produto[], cargo[], pagamento[], entrada[], saida[] }`: textos editáveis |
| `passosOcultos` | bool |
| `whatsapp` | `{ abrirEm: 'app'|'web', numeros[{id,nome,numero,funcionarioId,principal}], modelos[{id,chave?,nome,texto}] }` |
| `integracoes.whatsapp` | `{ provedor: 'nenhum'|'oficial'|'naooficial', oficial:{phoneId,wabaId,versao,webhookUrl}, naooficial:{servico,url,instancia} }` |
| `integracoes.email` | `{ nome, email, smtpHost, smtpPorta, smtpSeguranca, imapHost, imapPorta, usuario }` |

Tokens e senhas **nunca** são salvos aqui; eles vão para o servidor.
Os modelos de WhatsApp aceitam as variáveis `{primeiro_nome} {cliente} {servico} {data} {hora} {profissional} {esmalteria}`, que são preenchidas por `U.preencher`.
Os modelos que têm `chave` (`confirmacao`, `lembrete`, `aniversario`, `pos`) são usados pelo sistema e não podem ser excluídos.

### Cadastros
| Coleção | Campos |
|---|---|
| `clientes` | `nome, telefone, email, nascimento (YYYY-MM-DD), obs` |
| `servicos` | `nome, categoria (texto de listas.servico), duracao (min), preco, descricao, ativo` |
| `profissionais` (funcionários) | `nome, cargo, telefone, email, admissao, especialidades, comissao (%), cor (#hex), atende (bool: tem coluna na agenda), ativo` |
| `produtos` | `nome, codigo, categoria, custo, preco, estoque (int), minimo, ativo` |

### Movimento
| Coleção | Campos |
|---|---|
| `agendamentos` | `clienteId, servicoId, profissionalId, data, hora, duracao, valor, status ('agendado'|'confirmado'|'concluido'|'cancelado'|'faltou'), obs, pagamento, movId` |
| `caixa` | `tipo ('entrada'|'saida'), data, descricao, categoria, forma, valor, agendamentoId?` |
| `estoque` | `produtoId, tipo ('venda'|'reposicao'|'ajuste'), qtd, valor, forma, data, clienteId, obs, movId` |

Regras importantes, que estão em `js/store.js` e precisam ser mantidas no backend:
- **Concluir atendimento** (`Store.concluir`): o agendamento passa a `concluido` e é criada uma entrada no caixa com a categoria `Atendimento`. O `movId` guarda o vínculo entre os dois. **Reabrir** apaga essa entrada do caixa.
- **Venda de produto** (`Store.movimentarEstoque`): baixa o estoque e cria uma entrada `Venda de produto`. **Reposição** soma ao estoque e, se a opção for marcada, cria uma saída `Compra de produtos`. **Ajuste** só altera a quantidade.
- **Conflito de agenda** (`Store.conflito`): o mesmo profissional não pode ter horários sobrepostos no mesmo dia (cancelados e faltas não contam). Também não se agenda fora do horário de funcionamento.
- As categorias `Atendimento`, `Venda de produto` e `Compra de produtos` são fixas, porque os lançamentos automáticos usam esses nomes.
- Ao renomear um item de lista (`Store.renomearItem`), o novo nome é atualizado em todos os cadastros que usavam o antigo.

### Comunicação
| Coleção | Campos |
|---|---|
| `canais` | `nome, descricao, tipo ('canal'|'dm'), membros[] (só dm, ids ordenados)` |
| `mensagens` | `canalId, autorId, texto, em (ISO)` |
| `leituras` | `{ [usuarioId]: { [canalId]: ISO da última leitura } }` |
| `notas` | `autorId, titulo, texto, cor, fixada, compartilhada ('ninguem'|'todos'|'alguns'), com[], atualizadaEm` |
| `conversas` | `clienteId?, nome, telefone, atendenteId, status ('aberta'|'resolvida'), naoLidas, ultimaEm` |
| `msgsCliente` | `conversaId, de ('cliente'|'equipe'), autorId, texto, em, status ('recebida'|'enviada'|'simulada'|'pendente')` |
| `emails` | `pasta ('entrada'|'enviados'), de, deNome, para, paraNome, assunto, corpo, em, lido, status, clienteId?, respostaDe?` |

A correspondência dessas coleções com as tabelas do banco está em [`supabase/schema.sql`](supabase/schema.sql).
