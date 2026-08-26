export class AppError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
  ) {
    super(message);
    this.name = 'AppError';
  }
}

export class LaravelApiError extends Error {
  constructor(
    public readonly statusCode: number,
    public readonly code: string,
    message: string,
    public readonly details?: unknown,
  ) {
    super(message);
    this.name = 'LaravelApiError';
  }
}

export function mapLaravelError(status: number, body: unknown): LaravelApiError {
  const parsed = asErrorBody(body);
  const code = parsed.code ?? defaultCodeForStatus(status);
  const message = parsed.message ?? `Laravel request failed with status ${status}`;
  return new LaravelApiError(status, code, message, body);
}

function defaultCodeForStatus(status: number): string {
  switch (status) {
    case 401:
    case 403:
      return 'unauthorized';
    case 404:
      return 'not_found';
    case 409:
      return 'conflict';
    case 422:
      return 'validation_error';
    default:
      return 'laravel_error';
  }
}

function asErrorBody(body: unknown): { code?: string; message?: string } {
  if (!body || typeof body !== 'object') {
    return {};
  }

  const record = body as Record<string, unknown>;
  return {
    code: typeof record.code === 'string' ? record.code : undefined,
    message: typeof record.message === 'string' ? record.message : undefined,
  };
}
