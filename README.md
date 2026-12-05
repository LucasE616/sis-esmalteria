# Kenna Esmalteria & Escovaria — Sistema de gestão (esboço)

Protótipo em **HTML, CSS e JavaScript puro**, sem backend. Os dados ficam salvos no `localStorage` do navegador.

## Como abrir
Abra o `index.html` no navegador (duplo clique) ou acesse a versão do GitHub Pages.

## Telas
| Tela | O que faz |
|---|---|
| Painel | Atendimentos do dia, recebido hoje, saldo do mês, próximos horários, faturamento por área, aniversariantes |
| Agenda | Grade do dia por profissional (seg–sex 8h–20h, sáb 8h–18h), novo agendamento clicando no horário, aviso de conflito, confirmação por WhatsApp, "Concluir e receber" lança no caixa |
| Clientes | Cadastro, busca, ficha com histórico, visitas, total gasto e ticket médio |
| Caixa | Entradas e saídas, filtros por período, saldo, totais por forma de pagamento |
| Serviços | Serviços por categoria com duração e preço |
| Profissionais | Equipe, cor na agenda, produção e comissão do mês |
| Configurações | Backup (exportar/importar JSON), restaurar dados de exemplo |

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
