import type { Response } from 'express';

interface SendResponseOptions<T> {
  statusCode?: number;
  success?: boolean;
  message?: string;
  data?: T;
  meta?: unknown;
}

export function sendResponse<T>(res: Response, options: SendResponseOptions<T>): void {
  const { statusCode = 200, success = true, message, data, meta } = options;

  const body: Record<string, unknown> = { success };
  if (message !== undefined) body.message = message;
  if (data !== undefined) body.data = data;
  if (meta !== undefined) body.meta = meta;

  res.status(statusCode).json(body);
}
