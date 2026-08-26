/** Normalize WhatsApp/user phones to E.164 (+digits). */
export function normalizePhone(input: string): string {
  const trimmed = input.trim();
  const digits = trimmed.replace(/[^\d]/g, '');
  if (!digits) {
    return trimmed;
  }
  if (digits.startsWith('00')) {
    return `+${digits.slice(2)}`;
  }
  if (trimmed.startsWith('+')) {
    return `+${digits}`;
  }
  return `+${digits}`;
}
