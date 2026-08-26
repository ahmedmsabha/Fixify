import { describe, expect, it } from 'vitest';
import { MemorySessionStore, parseIntent } from '../src/modules/whatsapp/fsm.js';

describe('parseIntent', () => {
  it('detects Arabic and English fault commands', () => {
    expect(parseIntent({ text: 'عطل' })).toEqual({ type: 'fault' });
    expect(parseIntent({ text: 'Fault' })).toEqual({ type: 'fault' });
    expect(parseIntent({ text: 'FAULT' })).toEqual({ type: 'fault' });
  });

  it('parses status inquiry with ticket number', () => {
    expect(parseIntent({ text: 'حالة 105' })).toEqual({ type: 'status', ticketNumber: '105' });
    expect(parseIntent({ text: 'Status FIX-2026-0001' })).toEqual({
      type: 'status',
      ticketNumber: 'FIX-2026-0001',
    });
  });

  it('parses interactive fault type replies', () => {
    expect(parseIntent({ interactiveId: 'fault:3' })).toEqual({ type: 'fault_type', faultTypeId: 3 });
  });

  it('detects help, cancel, and skip', () => {
    expect(parseIntent({ text: 'مساعدة' }).type).toBe('help');
    expect(parseIntent({ text: 'cancel' }).type).toBe('cancel');
    expect(parseIntent({ text: 'تخطي' }).type).toBe('skip');
  });
});

describe('MemorySessionStore', () => {
  it('expires sessions after TTL', async () => {
    const store = new MemorySessionStore(20);
    store.set({ phone: '+9665', state: 'awaiting_fault_type', updatedAt: Date.now() });
    expect(store.get('+9665')?.state).toBe('awaiting_fault_type');
    await new Promise((resolve) => setTimeout(resolve, 30));
    expect(store.get('+9665')).toBeUndefined();
  });
});
