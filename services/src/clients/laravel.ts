import { LaravelApiError, mapLaravelError } from '../shared/errors.js';
import type {
  CanUploadResult,
  CreateTicketInput,
  CreatedTicket,
  FaultType,
  ResidentLookup,
  TicketStatusResult,
} from '../shared/types.js';

export interface LaravelApi {
  findResidentByPhone(phone: string): Promise<ResidentLookup | null>;
  listFaultTypes(): Promise<FaultType[]>;
  createTicket(input: CreateTicketInput): Promise<CreatedTicket>;
  getTicketByNumber(ticketNumber: string, residentId: number): Promise<TicketStatusResult>;
  canUpload(ticketId: string, bearerToken: string): Promise<CanUploadResult>;
  attachImages(
    ticketId: string,
    images: { before_image?: string; after_image?: string },
  ): Promise<void>;
}

export interface LaravelClientOptions {
  baseUrl: string;
  serviceKey: string;
  timeoutMs: number;
  fetchImpl?: typeof fetch;
}

export class LaravelClient implements LaravelApi {
  private readonly baseUrl: string;
  private readonly serviceKey: string;
  private readonly timeoutMs: number;
  private readonly fetchImpl: typeof fetch;

  constructor(options: LaravelClientOptions) {
    this.baseUrl = options.baseUrl.replace(/\/$/, '');
    this.serviceKey = options.serviceKey;
    this.timeoutMs = options.timeoutMs;
    this.fetchImpl = options.fetchImpl ?? fetch;
  }

  async findResidentByPhone(phone: string): Promise<ResidentLookup | null> {
    const url = `${this.baseUrl}/api/internal/residents/by-phone?phone=${encodeURIComponent(phone)}`;
    try {
      return await this.request<ResidentLookup>(url, { method: 'GET' });
    } catch (error) {
      if (error instanceof LaravelApiError && error.statusCode === 404) {
        return null;
      }
      throw error;
    }
  }

  listFaultTypes(): Promise<FaultType[]> {
    return this.request<FaultType[]>(`${this.baseUrl}/api/internal/fault-types`, { method: 'GET' });
  }

  createTicket(input: CreateTicketInput): Promise<CreatedTicket> {
    return this.request<CreatedTicket>(`${this.baseUrl}/api/internal/tickets`, {
      method: 'POST',
      body: JSON.stringify(input),
    });
  }

  getTicketByNumber(ticketNumber: string, residentId: number): Promise<TicketStatusResult> {
    const url = `${this.baseUrl}/api/internal/tickets/${encodeURIComponent(ticketNumber)}?resident_id=${residentId}`;
    return this.request<TicketStatusResult>(url, { method: 'GET' });
  }

  canUpload(ticketId: string, bearerToken: string): Promise<CanUploadResult> {
    return this.request<CanUploadResult>(
      `${this.baseUrl}/api/internal/tickets/${encodeURIComponent(ticketId)}/can-upload`,
      {
        method: 'GET',
        headers: { Authorization: `Bearer ${bearerToken}` },
      },
    );
  }

  attachImages(
    ticketId: string,
    images: { before_image?: string; after_image?: string },
  ): Promise<void> {
    return this.request<void>(
      `${this.baseUrl}/api/internal/tickets/${encodeURIComponent(ticketId)}/images`,
      {
        method: 'PATCH',
        body: JSON.stringify(images),
      },
    );
  }

  private async request<T>(url: string, init: RequestInit): Promise<T> {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), this.timeoutMs);

    try {
      const response = await this.fetchImpl(url, {
        ...init,
        signal: controller.signal,
        headers: {
          Accept: 'application/json',
          'Content-Type': 'application/json',
          'X-Service-Key': this.serviceKey,
          ...init.headers,
        },
      });

      const body = await readJson(response);

      if (!response.ok) {
        throw mapLaravelError(response.status, body);
      }

      return body as T;
    } catch (error) {
      if (error instanceof LaravelApiError) {
        throw error;
      }
      if (error instanceof Error && error.name === 'AbortError') {
        throw new LaravelApiError(504, 'timeout', 'Laravel request timed out');
      }
      const message = error instanceof Error ? error.message : 'Unknown Laravel client error';
      throw new LaravelApiError(502, 'network_error', message);
    } finally {
      clearTimeout(timer);
    }
  }
}

async function readJson(response: Response): Promise<unknown> {
  const text = await response.text();
  if (!text) {
    return null;
  }
  try {
    return JSON.parse(text) as unknown;
  } catch {
    return { message: text };
  }
}
