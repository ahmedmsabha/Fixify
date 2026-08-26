import type { LaravelApi } from '../../clients/laravel.js';
import type { WhatsAppAdapter } from '../../adapters/whatsapp/types.js';
import { LaravelApiError } from '../../shared/errors.js';
import { STATUS_LABELS_AR } from '../../shared/types.js';
import { BOT_COPY, parseIntent, type MemorySessionStore } from './fsm.js';

export interface IncomingWhatsAppMessage {
  from: string;
  text?: string;
  interactiveId?: string;
}

export class WhatsAppBot {
  constructor(
    private readonly laravel: LaravelApi,
    private readonly whatsapp: WhatsAppAdapter,
    private readonly sessions: MemorySessionStore,
  ) {}

  async handle(message: IncomingWhatsAppMessage): Promise<void> {
    const phone = message.from;
    let resident;
    try {
      resident = await this.laravel.findResidentByPhone(phone);
    } catch {
      await this.whatsapp.sendText(phone, BOT_COPY.laravelDown);
      return;
    }
    if (!resident) {
      await this.whatsapp.sendText(phone, BOT_COPY.unregistered);
      return;
    }

    const intent = parseIntent({ text: message.text, interactiveId: message.interactiveId });
    const session = this.sessions.get(phone) ?? {
      phone,
      state: 'idle' as const,
      residentId: resident.id,
      updatedAt: Date.now(),
    };
    session.residentId = resident.id;

    if (intent.type === 'cancel') {
      this.sessions.clear(phone);
      await this.whatsapp.sendText(phone, BOT_COPY.cancelled);
      return;
    }

    if (intent.type === 'help') {
      await this.whatsapp.sendText(phone, BOT_COPY.help);
      return;
    }

    if (intent.type === 'status') {
      await this.replyStatus(phone, resident.id, intent.ticketNumber);
      return;
    }

    if (intent.type === 'fault' || (session.state === 'idle' && intent.type === 'fault_type')) {
      if (intent.type === 'fault_type') {
        session.faultTypeId = intent.faultTypeId;
        session.state = 'awaiting_description';
        this.sessions.set(session);
        await this.whatsapp.sendText(phone, BOT_COPY.askDescription);
        return;
      }
      await this.startFaultFlow(phone, session);
      return;
    }

    if (session.state === 'awaiting_fault_type' && intent.type === 'fault_type') {
      session.faultTypeId = intent.faultTypeId;
      session.state = 'awaiting_description';
      this.sessions.set(session);
      await this.whatsapp.sendText(phone, BOT_COPY.askDescription);
      return;
    }

    if (session.state === 'awaiting_description' && (intent.type === 'text' || intent.type === 'skip')) {
      const description =
        intent.type === 'skip' || !intent.text
          ? 'تم الإبلاغ عبر واتساب'
          : intent.text;
      await this.createTicket(phone, session, description);
      return;
    }

    await this.whatsapp.sendText(phone, BOT_COPY.unknown);
  }

  private async startFaultFlow(
    phone: string,
    session: { phone: string; residentId?: number; faultTypeId?: number; state: 'idle' | 'awaiting_fault_type' | 'awaiting_description' },
  ): Promise<void> {
    try {
      const types = (await this.laravel.listFaultTypes()).filter((item) => item.is_active);
      if (types.length === 0) {
        await this.whatsapp.sendText(phone, BOT_COPY.noFaultTypes);
        return;
      }

      session.state = 'awaiting_fault_type';
      this.sessions.set({ ...session, phone, state: 'awaiting_fault_type', updatedAt: Date.now() });
      await this.whatsapp.sendFaultTypeList(
        phone,
        types.map((item) => ({
          id: `fault:${item.id}`,
          title: item.name,
          description: item.description ?? undefined,
        })),
      );
      await this.whatsapp.sendText(phone, BOT_COPY.chooseFault);
    } catch (error) {
      await this.replyLaravelError(phone, error);
    }
  }

  private async createTicket(
    phone: string,
    session: { residentId?: number; faultTypeId?: number },
    description: string,
  ): Promise<void> {
    if (!session.residentId || !session.faultTypeId) {
      this.sessions.clear(phone);
      await this.whatsapp.sendText(phone, BOT_COPY.unknown);
      return;
    }

    try {
      const ticket = await this.laravel.createTicket({
        resident_id: session.residentId,
        fault_type_id: session.faultTypeId,
        description,
        created_via: 'whatsapp',
      });
      this.sessions.clear(phone);
      await this.whatsapp.sendText(phone, BOT_COPY.created(ticket.ticket_number));
    } catch (error) {
      if (error instanceof LaravelApiError && (error.code === 'duplicate_ticket' || error.statusCode === 409)) {
        this.sessions.clear(phone);
        await this.whatsapp.sendText(phone, BOT_COPY.duplicate);
        return;
      }
      await this.replyLaravelError(phone, error);
    }
  }

  private async replyStatus(phone: string, residentId: number, ticketNumber: string): Promise<void> {
    try {
      const ticket = await this.laravel.getTicketByNumber(ticketNumber, residentId);
      const label = STATUS_LABELS_AR[ticket.status] ?? ticket.status;
      await this.whatsapp.sendText(phone, BOT_COPY.status(ticket.ticket_number, label));
    } catch (error) {
      if (error instanceof LaravelApiError && error.statusCode === 404) {
        await this.whatsapp.sendText(phone, BOT_COPY.notFound);
        return;
      }
      await this.replyLaravelError(phone, error);
    }
  }

  private async replyLaravelError(phone: string, error: unknown): Promise<void> {
    if (error instanceof LaravelApiError && error.statusCode === 404) {
      await this.whatsapp.sendText(phone, BOT_COPY.notFound);
      return;
    }
    await this.whatsapp.sendText(phone, BOT_COPY.laravelDown);
  }
}
