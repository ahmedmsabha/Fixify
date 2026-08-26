import type { FastifyPluginAsync } from 'fastify';
import { verifyMetaSignature } from '../../adapters/whatsapp/signature.js';
import { normalizePhone } from '../../shared/phone.js';

interface MetaWebhookBody {
  object?: string;
  entry?: Array<{
    changes?: Array<{
      value?: {
        messages?: Array<{
          from: string;
          type?: string;
          text?: { body?: string };
          interactive?: {
            type?: string;
            list_reply?: { id?: string };
            button_reply?: { id?: string };
          };
        }>;
      };
    }>;
  }>;
}

export const whatsappRoutes: FastifyPluginAsync = async (app) => {
  app.get<{
    Querystring: { 'hub.mode'?: string; 'hub.verify_token'?: string; 'hub.challenge'?: string };
  }>('/whatsapp', async (request, reply) => {
    const mode = request.query['hub.mode'];
    const token = request.query['hub.verify_token'];
    const challenge = request.query['hub.challenge'];

    if (mode === 'subscribe' && token === app.env.WHATSAPP_VERIFY_TOKEN && challenge) {
      return reply.type('text/plain').send(challenge);
    }

    return reply.code(403).send({ error: 'forbidden' });
  });

  app.post('/whatsapp', async (request, reply) => {
    if (app.env.WHATSAPP_PROVIDER === 'meta') {
      const signature = request.headers['x-hub-signature-256'];
      const signatureHeader = Array.isArray(signature) ? signature[0] : signature;
      const valid = verifyMetaSignature(
        request.rawBody ?? '',
        signatureHeader,
        app.env.WHATSAPP_APP_SECRET,
      );
      if (!valid) {
        return reply.code(401).send({ error: 'invalid_signature' });
      }
    }

    const messages = extractMessages(request.body as MetaWebhookBody);
    for (const message of messages) {
      await app.bot.handle({
        from: normalizePhone(message.from),
        text: message.text,
        interactiveId: message.interactiveId,
      });
    }

    return reply.code(200).send({ ok: true });
  });
};

export function extractMessages(body: MetaWebhookBody): Array<{
  from: string;
  text?: string;
  interactiveId?: string;
}> {
  const messages: Array<{ from: string; text?: string; interactiveId?: string }> = [];
  for (const entry of body.entry ?? []) {
    for (const change of entry.changes ?? []) {
      for (const item of change.value?.messages ?? []) {
        messages.push({
          from: item.from,
          text: item.text?.body,
          interactiveId: item.interactive?.list_reply?.id ?? item.interactive?.button_reply?.id,
        });
      }
    }
  }
  return messages;
}
