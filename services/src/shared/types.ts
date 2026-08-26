export type UserRole = 'admin' | 'technician' | 'resident';

export type TicketStatus = 'pending' | 'assigned' | 'in_progress' | 'completed' | 'cancelled';

export type CreatedVia = 'app' | 'whatsapp';

export type ImageKind = 'before' | 'after';

export type NotifyEvent = 'ticket.created' | 'ticket.assigned' | 'ticket.completed';

export interface ResidentLookup {
  id: number;
  user_id: number;
  name: string;
  unit: string | null;
}

export interface FaultType {
  id: number;
  name: string;
  description: string | null;
  is_active: boolean;
}

export interface CreateTicketInput {
  resident_id: number;
  fault_type_id: number;
  description: string;
  created_via: 'whatsapp';
}

export interface CreatedTicket {
  id: number;
  ticket_number: string;
  status: TicketStatus;
}

export interface TicketStatusResult {
  id: number;
  ticket_number: string;
  status: TicketStatus;
  fault_type_name: string | null;
}

export interface CanUploadResult {
  allowed: boolean;
  kind: 'before' | 'after' | 'resident_optional';
}

export const STATUS_LABELS_AR: Record<TicketStatus, string> = {
  pending: 'جديد',
  assigned: 'تم التعيين',
  in_progress: 'قيد التنفيذ',
  completed: 'منجز',
  cancelled: 'ملغي',
};

export const ALLOWED_IMAGE_MIME_TYPES = ['image/jpeg', 'image/png', 'image/webp'] as const;

export type AllowedImageMime = (typeof ALLOWED_IMAGE_MIME_TYPES)[number];
