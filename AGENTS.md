# Orientações para IAs e novos desenvolvedores

Este arquivo vale para qualquer assistente de código (Claude, ChatGPT/Codex, Cursor, Copilot, Gemini…) e para pessoas que estão chegando ao projeto.

## O que é
Sistema de gestão da **Kenna Esmalteria e Escovaria** (Jacareí-SP), com agenda, clientes, caixa, produtos, equipe, WhatsApp, e-mail, chat interno e anotações.
Hoje é um **protótipo só de front-end**, com os dados no `localStorage`. O plano para ter servidor está em [`docs/PLANEJAMENTO.md`](docs/PLANEJAMENTO.md).

## Regras do projeto
1. **Português do Brasil** em tudo: interface, mensagens, comentários e documentação. O dono do projeto prefere respostas diretas.
2. **HTML, CSS e JS puro, sem framework e sem build.** Não introduza React, Vue, npm build, TypeScript no front etc. sem pedido explícito. Bibliotecas, só via `<script>` de CDN e quando fizerem trabalho real.
3. **Uma tela por arquivo** em `js/pages/`. Cada tela registra `App.pages.<id> = { title, icon, render(el), badge?() }`.
4. **Dados só pelo `Store`** (`js/store.js`). As telas nunca acessam `localStorage` nem a API diretamente. Na migração para o Supabase, mantenha a interface pública do `Store`.
5. **Integrações externas só pelo `js/conectores.js`.** Nenhuma tela chama API de WhatsApp ou e-mail direto.
6. **Nunca salve segredos** (tokens, senhas, chaves) no front, no `localStorage` ou no repositório. Os campos de token e senha nas telas ficam desabilitados de propósito.
7. Escape tudo o que vem de dados ao montar HTML: use `U.esc()`. As telas montam HTML com template strings.
8. Visual: as cores da marca estão nas variáveis no topo de `css/style.css`. Os dois temas usam o menu verde: o claro é o padrão e o escuro usa `html[data-tema=escuro]`. Ao criar componentes, use as variáveis (`--card`, `--ink`, `--line`…) para funcionarem nos dois temas.
9. **PWA:** ao publicar mudanças, aumente `VERSAO` em `sw.js`. Ao criar ou remover arquivos, atualize a lista `ARQUIVOS` do `sw.js` e a ordem dos `<script>` no `index.html`. O site roda em subpasta (`/sis-esmalteria/`), então use sempre caminhos relativos (`./`, sem `/` no começo).
10. O sistema começa vazio. Os dados de exemplo ficam em `Store.carregarExemplo()` e são opcionais.

## Mapa rápido
```
index.html              menu + ordem dos <script> (utils → store → conectores → app → pwa → pages)
manifest.webmanifest    PWA: nome, cores, ícones (icons/)
sw.js                   service worker (rede primeiro, cache offline; VERSAO controla atualização)
js/pwa.js               botão "Baixar app" no celular (Android: beforeinstallprompt; iPhone: instruções) e aviso de nova versão
css/style.css           todo o visual; temas no topo e no fim do arquivo
js/utils.js             U: datas (local, YYYY-MM-DD), dinheiro, modal, toast, horário, WhatsApp (zap/preencher)
js/store.js             Store: dados, regras de negócio, exemplo, usuário atual
js/conectores.js        Conectores: WhatsApp (oficial/não oficial) e e-mail, hoje simulados
js/app.js               App: rotas por #hash, menu, ícones, tema, seletor de usuário
js/pages/*.js           telas
docs/                   modelo de dados, planejamento do backend, esquema SQL
```

## Como testar
Não há build nem testes automatizados. Abra o `index.html` no navegador, carregue o exemplo em Configurações e passe por todas as telas, nos dois temas e na largura de celular (abaixo de 860px o menu vira barra inferior).
O site publicado é atualizado a cada push na `main`, pelo GitHub Pages, sem workflow.
O service worker não roda em `file://`. Para testar o PWA, sirva a pasta pai (`python3 -m http.server`) e abra `http://localhost:8000/sis-esmalteria/`.

## Próximo passo combinado
Seguir a **Etapa 1** do [`docs/PLANEJAMENTO.md`](docs/PLANEJAMENTO.md): projeto Supabase e o esquema em [`docs/supabase/schema.sql`](docs/supabase/schema.sql).
