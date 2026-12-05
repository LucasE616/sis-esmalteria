# Planejamento: do protótipo ao sistema com servidor

> **Status (dez/2026):** o front-end está pronto como protótipo, com os dados no navegador.
> O backend ainda **não foi iniciado**. Este documento é o plano combinado com o dono do projeto,
> para ser seguido depois por qualquer pessoa ou IA.

## 1. Onde estamos

- O sistema é um front-end em HTML, CSS e JS puro, publicado no GitHub Pages: https://lucase616.github.io/sis-esmalteria/
- Os dados ficam no `localStorage`, com um banco por navegador. Por isso não há sincronização entre aparelhos nem login real.
- WhatsApp e e-mail são **simulados**: toda a integração está concentrada em `js/conectores.js`.
- O modelo de dados atual está descrito em [MODELO-DE-DADOS.md](MODELO-DE-DADOS.md).

## 2. Arquitetura alvo (custo zero ou quase zero)

```text
 Navegador (HTML/CSS/JS atual)  ──►  Supabase
   GitHub Pages ou Cloudflare Pages    ├─ Postgres (dados) + RLS
                                       ├─ Auth (login da equipe)
                                       ├─ Realtime (chat interno, conversas, agenda)
                                       ├─ Storage (fotos, anexos, mídia do WhatsApp)
                                       └─ Edge Functions (TypeScript/Deno)
                                            ├─ /whatsapp-enviar, /whatsapp-webhook
                                            └─ /email-enviar
 Meta WhatsApp Cloud API  ◄──────────► Edge Function (webhook)
 Evolution API (opcional) ◄──────────► VM sempre ligada (Oracle Cloud Always Free)
 Brevo ou Resend (envio de e-mail) ◄── Edge Function
 Gmail/IMAP (recebimento)  ◄────────── job na mesma VM (lê IMAP e grava em `emails`)
```

| Peça | Escolha | Por quê |
|---|---|---|
| Front-end | Continua o HTML/CSS/JS atual no GitHub Pages (ou Cloudflare Pages) | Já funciona e é gratuito |
| Banco, login e tempo real | **Supabase** (plano gratuito) | Postgres, Auth, Realtime, Storage e Edge Functions num lugar só, com cliente JS que funciona sem build |
| WhatsApp oficial | **Meta WhatsApp Cloud API** com webhook numa Edge Function | Sem risco de bloqueio do número |
| WhatsApp não oficial | **Evolution API** numa VM (Oracle Cloud Always Free) | Usa um WhatsApp comum. ⚠️ Pode levar ao bloqueio do número |
| Envio de e-mail | **Brevo** ou **Resend** (plano gratuito) | Entrega melhor que SMTP próprio |
| Recebimento de e-mail | IMAP (ex.: Gmail com senha de app), lido por um job na VM | As Edge Functions não ficam ligadas o tempo todo |

### Limites e custos (conferir os valores atuais antes de começar)
- **Supabase grátis:** o projeto **pausa depois de cerca de 7 dias sem uso** e o banco tem **500 MB**. Para não pausar, é preciso uso diário ou o plano pago.
- **Meta:** conversas **iniciadas pela empresa** (lembretes, confirmações, marketing) são **cobradas** e exigem **modelos aprovados**. Responder a cliente dentro de 24h da última mensagem dela é mais barato ou grátis, conforme a regra vigente.
- **Evolution API:** é gratuita, mas precisa de uma VM ligada 24h, e o número pode ser banido. Use um número exclusivo.
- **Brevo/Resend:** têm limite diário ou mensal de envios no plano gratuito.

## 3. Etapas

### Etapa 1: Projeto Supabase e banco
- Criar o projeto no Supabase (região São Paulo, se houver).
- Rodar [`docs/supabase/schema.sql`](supabase/schema.sql), revisando os nomes e as políticas de RLS.
- Criar as funções RPC atômicas: `concluir_atendimento`, `reabrir_atendimento` e `movimentar_estoque`. Elas espelham as regras que hoje estão em `js/store.js`.
- Criar o primeiro usuário admin e ligá-lo a um registro em `funcionarios`.
- **Pronto quando:** as tabelas existem, a RLS está ativa e as RPCs passam em testes manuais.

### Etapa 2: Trocar o localStorage pelo Supabase e ativar o login
- Incluir `@supabase/supabase-js` via CDN (`<script>` do jsDelivr/unpkg), sem precisar de build.
- Criar `js/supabase.js` com a URL e a **anon key**. A anon key pode ser pública; a segurança vem da RLS.
- Reescrever `js/store.js` **mantendo a mesma interface pública** (`all`, `get`, `upsert`, `remove`, `cfg`, `concluir`…), para as telas mudarem o mínimo possível.
  - Sugestão: carregar as tabelas na memória ao entrar (cache) e gravar no Supabase em cada `upsert` e `remove`. As telas continuam síncronas, e as escritas viram `async` com aviso de erro.
- Criar a tela de **login** (e-mail e senha, ou link mágico) e trocar o "Usando como" pelo usuário logado (`Store.usuario()` passa a vir de `auth.uid()`).
- Converter os IDs para UUID e criar um importador para o backup JSON atual (Configurações → Backup), assim os dados digitados no protótipo não se perdem.
- **Pronto quando:** duas pessoas em aparelhos diferentes veem os mesmos dados e cada uma entra com o próprio login.

### Etapa 3: Tempo real
- Assinar o Realtime em `mensagens` (Chat interno), `conversas` e `msgs_cliente` (Conversas) e `agendamentos` (Agenda/Painel).
- Ao receber um evento, atualizar o cache e chamar `App.refresh()`. Cuidado para não perder o texto que está sendo digitado.
- **Pronto quando:** uma mensagem enviada num aparelho aparece no outro sem recarregar a página.

### Etapa 4: WhatsApp e e-mail de verdade
- Substituir o corpo das funções de `js/conectores.js` por chamadas às Edge Functions (ver seção 4).
- WhatsApp oficial: configurar o app na Meta, o número, o webhook (verificação GET e mensagens POST) e os modelos aprovados (confirmação, lembrete, aniversário).
- WhatsApp não oficial (opcional): subir a Evolution API na VM, ler o QR code e apontar o webhook para a Edge Function.
- E-mail: domínio verificado no Brevo ou Resend para envio; job IMAP na VM para recebimento.
- Lembretes automáticos: agendar uma Edge Function (cron do Supabase) para a véspera de cada atendimento.
- **Pronto quando:** a cliente responde no WhatsApp e a mensagem aparece em Conversas; um e-mail enviado chega ao destinatário.

### Depois (ideias registradas)
- Agendamento online pela cliente (página pública), comissões fechadas por período e relatórios.
- Fotos dos trabalhos (Storage), nota fiscal e fidelidade/pacotes.
- PWA para instalar no celular e receber notificações.

## 4. Como ligar o `js/conectores.js`

O arquivo já é o **único ponto** de integração. Hoje ele grava localmente; o alvo é este:

| Função atual | Vira | Lado servidor |
|---|---|---|
| `Conectores.whatsapp.enviar(conversa, texto, autorId)` | `supabase.functions.invoke('whatsapp-enviar', { body: { conversa_id, texto } })` | A Edge Function lê o provedor em `configuracao`, chama a Meta (`POST graph.facebook.com/{versao}/{phone_number_id}/messages`) ou a Evolution (`POST {url}/message/sendText/{instancia}`), grava `msgs_cliente` com o `externo_id` e devolve o status |
| `Conectores.whatsapp.receber(...)` | Deixa de ser chamada pelo front | Edge Function `whatsapp-webhook`: valida a assinatura e o token, acha ou cria a `conversa` pelo telefone, grava `msgs_cliente (de='cliente')`, incrementa `nao_lidas` e atualiza status de entrega e leitura |
| `Conectores.email.enviar(...)` | `functions.invoke('email-enviar', ...)` | Chama a API do Brevo ou Resend e grava `emails (pasta='enviados', status)` |
| `Conectores.email.receber(...)` | Deixa de ser chamada pelo front | Job IMAP na VM grava `emails (pasta='entrada')`, sem duplicar, usando o `message_id` |

Os botões "Simular recebida/recebido" (em `pages/conversas.js` e `pages/email.js`) devem ser **removidos** quando o recebimento real estiver ligado.

**Segredos** (token da Meta, apikey da Evolution, chave do Brevo/Resend, senha IMAP) ficam nos *secrets* das Edge Functions ou no Supabase Vault. **Nunca** devem ficar no front, no `localStorage` ou no repositório.

## 5. Decisões já tomadas com o dono do projeto

- Visual: menu verde-escuro em **dois temas**: claro (padrão, conteúdo claro) e escuro (conteúdo escuro). O tema com menu branco foi descartado.
- O sistema começa **vazio**. Os dados de exemplo ficam só em Configurações → Carregar exemplo.
- Front-end em HTML, CSS e JS puro, **sem framework e sem build**, para ficar fácil de mexer.
- Textos da interface e da documentação em **português do Brasil**.
- O WhatsApp terá as duas opções, oficial e não oficial. O aviso de risco de bloqueio da não oficial deve continuar visível na tela.
