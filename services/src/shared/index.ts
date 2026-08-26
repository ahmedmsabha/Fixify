export {
  ALLOWED_IMAGE_MIME_TYPES,
  STATUS_LABELS_AR,
  type AllowedImageMime,
  type CanUploadResult,
  type CreateTicketInput,
  type CreatedTicket,
  type CreatedVia,
  type FaultType,
  type ImageKind,
  type NotifyEvent,
  type ResidentLookup,
  type TicketStatus,
  type TicketStatusResult,
  type UserRole,
} from './types.js';
export { AppError, LaravelApiError, mapLaravelError } from './errors.js';
export { normalizePhone } from './phone.js';
