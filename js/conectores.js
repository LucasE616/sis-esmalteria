/* =========================================================
   conectores.js — ponto ÚNICO de integração com serviços externos
   (WhatsApp oficial, WhatsApp não oficial e e-mail).

   Hoje (sem backend) tudo é SIMULADO: as mensagens ficam salvas no
   navegador e nada sai de verdade. Quando existir um servidor, basta
   trocar o corpo de enviar()/receber() por chamadas à API do servidor
   (ex.: POST /api/whatsapp/enviar). NUNCA chame as APIs abaixo direto
   do navegador: os tokens ficariam expostos para qualquer pessoa.

   Referências (confirmar na documentação de cada serviço):
   - Oficial · WhatsApp Cloud API (Meta):
       POST https://graph.facebook.com/{versao}/{phone_number_id}/messages
       Authorization: Bearer {token}
       { messaging_product: "whatsapp", to: "5512...", type: "text", text: { body } }
       Recebimento: webhook (GET de verificação + POST com as mensagens).
       Fora da janela de 24h só é possível enviar MODELOS aprovados pela Meta.
   - Não oficial (conecta um WhatsApp comum via QR code):
       Evolution API:  POST {url}/message/sendText/{instancia}  header apikey   { number, text }
       Z-API:          POST https://api.z-api.io/instances/{id}/token/{token}/send-text  header Client-Token  { phone, message }
       WPPConnect:     POST {url}/api/{sessao}/send-message  Bearer {token}  { phone, message }
       Recebimento: webhook configurado no serviço apontando para o servidor.
       Risco: o WhatsApp pode BANIR o número (contraria os termos de uso).
   - E-mail: envio por SMTP e leitura por IMAP, sempre feitos pelo servidor.
   ========================================================= */
window.Conectores = (() => {
  const SERVICOS = { evolution: 'Evolution API', zapi: 'Z-API', wppconnect: 'WPPConnect' };
  const cfg = () => Store.cfg().integracoes;

  const whatsapp = {
    SERVICOS,
    provedor: () => cfg().whatsapp.provedor,
    descricao() {
      const w = cfg().whatsapp;
      if (w.provedor === 'oficial') return 'API oficial (WhatsApp Cloud API)';
      if (w.provedor === 'naooficial') return `API não oficial (${SERVICOS[w.naooficial.servico]})`;
      return 'Sem conexão';
    },
    // Envia uma mensagem da equipe para a conversa.
    // Retorna { status, aviso }. status: 'simulada' | 'pendente'
    enviar(conversa, texto, autorId) {
      const conectado = whatsapp.provedor() !== 'nenhum';
      // TODO backend: await fetch('/api/whatsapp/enviar', { method: 'POST', body: JSON.stringify({ telefone: conversa.telefone, texto }) })
      const status = conectado ? 'simulada' : 'pendente';
      Store.registrarMsgCliente(conversa.id, { de: 'equipe', autorId, texto, status });
      return {
        status,
        aviso: conectado
          ? 'Mensagem registrada. O envio real acontece quando o servidor estiver ligado.'
          : 'Sem conexão com API: a mensagem ficou registrada; use "Abrir no WhatsApp" para enviar.',
      };
    },
    // Recebimento: no servidor, o webhook chama isto. Aqui é usado para simular.
    receber({ telefone, nome, texto, clienteId }) {
      const conv = Store.conversaDe({ clienteId, telefone, nome });
      Store.registrarMsgCliente(conv.id, { de: 'cliente', texto, status: 'recebida' });
      return conv;
    },
  };

  const email = {
    configurado: () => !!(cfg().email.email && cfg().email.smtpHost),
    // TODO backend: POST /api/email/enviar  (o servidor usa SMTP)
    enviar({ para, paraNome = '', assunto, corpo, clienteId = '', respostaDe = '' }) {
      return Store.upsert('emails', { pasta: 'enviados', de: cfg().email.email, para, paraNome, assunto, corpo, clienteId, respostaDe,
        em: new Date().toISOString(), lido: true, status: email.configurado() ? 'simulado' : 'pendente' });
    },
    // TODO backend: GET /api/email/entrada  (o servidor lê por IMAP)
    receber({ de, deNome, assunto, corpo }) {
      const cli = Store.all('clientes').find((c) => c.email && c.email.toLowerCase() === de.toLowerCase());
      return Store.upsert('emails', { pasta: 'entrada', de, deNome: deNome || cli?.nome || '', assunto, corpo, clienteId: cli?.id || '', em: new Date().toISOString(), lido: false });
    },
  };

  return { whatsapp, email };
})();
