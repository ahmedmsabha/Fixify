export interface WhatsAppListRow {
  id: string;
  title: string;
  description?: string;
}

export interface WhatsAppAdapter {
  sendText(to: string, body: string): Promise<void>;
  sendFaultTypeList(to: string, rows: WhatsAppListRow[]): Promise<void>;
}

export interface MockWhatsAppMessage {
  to: string;
  type: 'text' | 'list';
  body?: string;
  rows?: WhatsAppListRow[];
}
