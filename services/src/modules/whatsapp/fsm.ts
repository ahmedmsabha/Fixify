export type SessionState = 'idle' | 'awaiting_fault_type' | 'awaiting_description';

export interface Session {
  phone: string;
  state: SessionState;
  residentId?: number;
  faultTypeId?: number;
  updatedAt: number;
}

export class MemorySessionStore {
  private readonly sessions = new Map<string, Session>();

  constructor(private readonly ttlMs: number) {}

  get(phone: string): Session | undefined {
    const session = this.sessions.get(phone);
    if (!session) {
      return undefined;
    }
    if (Date.now() - session.updatedAt > this.ttlMs) {
      this.sessions.delete(phone);
      return undefined;
    }
    return session;
  }

  set(session: Session): void {
    this.sessions.set(session.phone, { ...session, updatedAt: Date.now() });
  }

  clear(phone: string): void {
    this.sessions.delete(phone);
  }
}

export type BotIntent =
  | { type: 'fault' }
  | { type: 'status'; ticketNumber: string }
  | { type: 'help' }
  | { type: 'cancel' }
  | { type: 'skip' }
  | { type: 'fault_type'; faultTypeId: number }
  | { type: 'text'; text: string };

export function parseIntent(input: { text?: string; interactiveId?: string }): BotIntent {
  if (input.interactiveId) {
    const match = /^fault:(\d+)$/.exec(input.interactiveId);
    if (match?.[1]) {
      return { type: 'fault_type', faultTypeId: Number(match[1]) };
    }
  }

  const text = input.text?.trim() ?? '';
  if (!text) {
    return { type: 'text', text: '' };
  }

  if (/^(عطل|fault)$/i.test(text)) {
    return { type: 'fault' };
  }

  const status = /^(?:حالة|status)\s+(\S+)/i.exec(text);
  if (status?.[1]) {
    return { type: 'status', ticketNumber: status[1] };
  }

  if (/^(مساعدة|help|hi|hello|مرحبا|مرحباً)$/i.test(text)) {
    return { type: 'help' };
  }

  if (/^(الغاء|إلغاء|cancel)$/i.test(text)) {
    return { type: 'cancel' };
  }

  if (/^(تخطي|skip|\.)$/i.test(text)) {
    return { type: 'skip' };
  }

  const numeric = /^(\d+)$/.exec(text);
  if (numeric?.[1]) {
    return { type: 'fault_type', faultTypeId: Number(numeric[1]) };
  }

  return { type: 'text', text };
}

export const BOT_COPY = {
  unregistered: 'رقمك غير مسجّل في النظام. يرجى التواصل مع الإدارة.',
  help: 'مرحباً بك في FIXIFY.\nأرسل «عطل» لفتح تذكرة صيانة.\nأرسل «حالة» ثم رقم التذكرة للاستعلام، مثل: حالة FIX-2026-0001',
  chooseFault: 'اختر نوع العطل من القائمة.',
  askDescription: 'اكتب وصفاً مختصراً للعطل، أو أرسل «تخطي».',
  created: (ticketNumber: string) => `تم فتح التذكرة. الرقم المرجعي: ${ticketNumber}`,
  duplicate: 'يوجد طلب نشط لنفس نوع العطل. لا يمكن فتح تذكرة جديدة.',
  status: (ticketNumber: string, label: string) => `حالة التذكرة ${ticketNumber}: ${label}`,
  notFound: 'لم يتم العثور على هذه التذكرة.',
  cancelled: 'تم إلغاء العملية. أرسل «عطل» للبدء من جديد.',
  unknown: 'لم أفهم الرسالة. أرسل «عطل» لفتح تذكرة أو «حالة» مع رقم التذكرة.',
  noFaultTypes: 'لا توجد أنواع أعطال متاحة حالياً. يرجى المحاولة لاحقاً.',
  laravelDown: 'الخدمة غير متاحة مؤقتاً. حاول مرة أخرى بعد قليل.',
} as const;
