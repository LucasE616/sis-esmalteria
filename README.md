# Kenna Esmalteria & Escovaria — Sistema de gestão (esboço)

Protótipo em **HTML, CSS e JavaScript puro**, sem backend. Os dados ficam salvos no `localStorage` do navegador.

**Site:** https://lucase616.github.io/sis-esmalteria/ (GitHub Pages, atualizado a cada push na `main`)

## Documentação
| Arquivo | Conteúdo |
|---|---|
| [AGENTS.md](AGENTS.md) | Regras do projeto e mapa do código (para pessoas e IAs) |
| [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md) | Plano para ter servidor: Supabase, WhatsApp, e-mail, etapas, limites e custos |
| [docs/MODELO-DE-DADOS.md](docs/MODELO-DE-DADOS.md) | Como os dados estão organizados hoje e as regras de negócio |
| [docs/supabase/schema.sql](docs/supabase/schema.sql) | Esboço das tabelas do banco e das políticas de acesso |

O sistema **começa vazio**: o Painel mostra os *Primeiros passos* para cadastrar a esmalteria do zero. Para testar com dados prontos, use Configurações → Recomeçar → Carregar exemplo.

## Como abrir
Abra o `index.html` no navegador (duplo clique) ou acesse a versão do GitHub Pages. Não há instalação nem build.

## App no celular (PWA)
O sistema pode ser instalado como app, com ícone próprio e abrindo em tela cheia:
- **Android (Chrome, Edge, Samsung Internet):** ao abrir o link no celular aparece o botão **Baixar app**, que abre o instalador do navegador.
- **iPhone/iPad:** o botão **Baixar app** mostra o passo a passo: *Compartilhar → Adicionar à Tela de Início*. A Apple não deixa o site instalar sozinho.
- **Computador:** Configurações → Aparência → *Instalar como app*, ou o ícone de instalar na barra de endereço do Chrome/Edge.
- Funciona **offline** com a última versão aberta. Com internet, sempre busca a versão mais nova e mostra o aviso *Nova versão disponível → Atualizar*.

Arquivos: `manifest.webmanifest`, `sw.js` (service worker), `js/pwa.js` (botão de instalar e atualização) e `icons/`.
**Ao publicar uma mudança, aumente `VERSAO` em `sw.js`.** Ao criar uma tela nova, inclua o arquivo na lista `ARQUIVOS` do `sw.js`.

## Limitações atuais
- Os dados ficam só no navegador de cada aparelho, sem sincronização. Use Configurações → Backup.
- Não há login: "Usando como", no menu, simula o usuário.
- WhatsApp e e-mail são simulados. O plano para ligar de verdade está em [docs/PLANEJAMENTO.md](docs/PLANEJAMENTO.md).

## Telas
| Tela | O que faz |
|---|---|
| Painel | Primeiros passos do cadastro, atendimentos do dia, recebido hoje, saldo do mês, próximos horários, estoque baixo, aniversariantes |
| Agenda | Grade do dia por funcionário (horário vindo das Configurações), novo agendamento clicando no horário, aviso de conflito, confirmação por WhatsApp, "Concluir e receber" lança no caixa |
| Clientes | Cadastro, busca, ficha com histórico, visitas, total gasto e ticket médio |
| Caixa | Entradas e saídas, filtros por período, saldo, totais por forma de pagamento |
| Produtos | Cadastro com custo, preço, margem e estoque mínimo; venda (baixa estoque + entrada no caixa), reposição (soma estoque + saída no caixa opcional), ajuste de inventário e histórico |
| Serviços | Serviços por categoria com duração e preço |
| Funcionários | Equipe com cargo, contato, admissão, cor na agenda, se atende clientes, produção e comissão do mês |
| Conversas | Atendimento de clientes pelo WhatsApp: lista de conversas, histórico, atendente responsável, resolver/reabrir, modelos, vincular à ficha |
| E-mail | Entrada, enviados, escrever/responder e configuração SMTP/IMAP |
| Chat interno | Chat interno da equipe: canais (#geral e outros) e mensagens diretas, com contador de não lidas |
| Anotações | Notas de cada funcionário, com cor e fixar; compartilha com toda a equipe ou pessoas escolhidas (só leitura) |
| WhatsApp | Conexão com API oficial (Cloud API da Meta) ou não oficial (Evolution, Z-API, WPPConnect), números da esmalteria/atendentes, modelos de mensagem com variáveis, lembretes de amanhã, abrir no app ou no WhatsApp Web |
| Configurações | Dados da esmalteria, horário por dia da semana, categorias e listas editáveis (serviço, produto, cargos, formas de pagamento, categorias do caixa), backup, apagar tudo / carregar exemplo |

## Usuários
Ainda não há login. No menu lateral, "Usando como" escolhe qual funcionário está usando o sistema neste aparelho (vale para Chat interno e Anotações). Sem backend, mensagens e anotações ficam só neste navegador.

## Integrações (WhatsApp e e-mail)
Toda integração passa por `js/conectores.js`. Hoje o envio e o recebimento são **simulados** (ficam salvos no navegador).
Para funcionar de verdade é preciso um servidor que guarde tokens/senhas, chame as APIs e receba os webhooks;
depois basta trocar o corpo das funções em `conectores.js` por chamadas a esse servidor.
A API não oficial do WhatsApp pode levar ao bloqueio do número.

## Estrutura
```
index.html            menu + inclusão dos scripts
css/style.css         visual (cores da marca nas variáveis do topo)
js/utils.js           datas, dinheiro, horário de funcionamento, modal
js/store.js           dados (localStorage), listas fixas, regras e dados de exemplo
js/conectores.js      integrações (WhatsApp/e-mail), hoje simuladas
js/pwa.js             instalação como app (PWA) e aviso de nova versão
sw.js                 service worker: cache offline (rede primeiro)
manifest.webmanifest  nome, cores e ícones do app
icons/                ícones do app (gerados a partir da logo)
js/app.js             navegação por #hash e ícones do menu
js/pages/*.js         uma tela por arquivo
```

Mais detalhes em [AGENTS.md](AGENTS.md). Para criar uma tela nova: crie `js/pages/nova.js` registrando `App.pages.nova = { title, icon, render(el) }`, inclua o `<script>` no `index.html` e adicione `'nova'` em `App.MENU` (`js/app.js`).
