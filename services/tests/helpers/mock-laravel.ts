import { vi } from 'vitest';
import type { LaravelApi } from '../../src/clients/laravel.js';

export function createMockLaravel(overrides: Partial<LaravelApi> = {}): LaravelApi {
  return {
    findResidentByPhone: vi.fn().mockResolvedValue({
      id: 1,
      user_id: 10,
      name: 'Ahmed',
      unit: 'A-12',
    }),
    listFaultTypes: vi.fn().mockResolvedValue([
      { id: 3, name: 'مكيف', description: 'AC', is_active: true },
      { id: 4, name: 'سباكة', description: 'Plumbing', is_active: true },
    ]),
    createTicket: vi.fn().mockResolvedValue({
      id: 99,
      ticket_number: 'FIX-2026-0001',
      status: 'pending',
    }),
    getTicketByNumber: vi.fn().mockResolvedValue({
      id: 99,
      ticket_number: 'FIX-2026-0001',
      status: 'in_progress',
      fault_type_name: 'مكيف',
    }),
    canUpload: vi.fn().mockResolvedValue({ allowed: true, kind: 'after' }),
    attachImages: vi.fn().mockResolvedValue(undefined),
    ...overrides,
  };
}
