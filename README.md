# Kenna Esmalteria & Escovaria — Sistema de gestão (esboço)

Protótipo em **HTML, CSS e JavaScript puro**, sem backend. Os dados ficam salvos no `localStorage` do navegador.

O sistema **começa vazio**: o Painel mostra os *Primeiros passos* para cadastrar a esmalteria do zero. Para testar com dados prontos, use Configurações → Recomeçar → Carregar exemplo.

## Como abrir
Abra o `index.html` no navegador (duplo clique) ou acesse a versão do GitHub Pages.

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
| Comunicação | Chat interno da equipe: canais (#geral e outros) e mensagens diretas, com contador de não lidas |
| Anotações | Notas de cada funcionário, com cor e fixar; compartilha com toda a equipe ou pessoas escolhidas (só leitura) |
| WhatsApp | Números da esmalteria/atendentes, modelos de mensagem com variáveis, lembretes de amanhã, abrir no app ou no WhatsApp Web |
| Configurações | Dados da esmalteria, horário por dia da semana, categorias e listas editáveis (serviço, produto, cargos, formas de pagamento, categorias do caixa), backup, apagar tudo / carregar exemplo |

## Usuários
Ainda não há login. No menu lateral, "Usando como" escolhe qual funcionário está usando o sistema neste aparelho (vale para Comunicação e Anotações). Sem backend, mensagens e anotações ficam só neste navegador.

## Estrutura
```
index.html            menu + inclusão dos scripts
css/style.css         visual (cores da marca nas variáveis do topo)
js/utils.js           datas, dinheiro, horário de funcionamento, modal
js/store.js           dados (localStorage), listas fixas, regras e dados de exemplo
js/app.js             navegação por #hash e ícones do menu
js/pages/*.js         uma tela por arquivo
```

Para criar uma tela nova: crie `js/pages/nova.js` registrando `App.pages.nova = { title, icon, render(el) }`, inclua o `<script>` no `index.html` e adicione `'nova'` em `App.MENU` (`js/app.js`).
