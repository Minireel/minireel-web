/// <reference types="vite/client" />

// Standalone private appearance preview; all real deployments default to API mode.
export const DEMO_MODE = import.meta.env.VITE_MINIREEL_DEMO === '1';
const API_PREFIX = '/api';

export class ApiError extends Error {
  constructor(public readonly status: number, message: string) {
    super(message);
    this.name = 'ApiError';
  }
}

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PUT' | 'DELETE' | 'PATCH';
  body?: object;
  signal?: AbortSignal;
  keepalive?: boolean;
};

export async function api<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, signal, keepalive } = options;
  const response = await fetch(API_PREFIX + path, {
    method,
    credentials: 'same-origin',
    cache: 'no-store',
    signal,
    keepalive,
    headers: body === undefined ? { Accept: 'application/json' } : {
      Accept: 'application/json',
      'Content-Type': 'application/json',
    },
    body: body === undefined ? undefined : JSON.stringify(body),
  });
  let result: {ok?: boolean; error?: string} | null = null;
  if (response.headers.get('content-type')?.includes('application/json')) {
    result = await response.json().catch(() => null);
  }
  if (!response.ok || result?.ok !== true) {
    const message = result?.error || (response.status === 401 ? '请先登录' :
      response.status === 403 ? '没有访问权限' :
      response.status === 429 ? '操作太频繁，请稍后再试' : '接口暂不可用，请稍后重试');
    throw new ApiError(response.status, message);
  }
  return result as T;
}

export function apiErrorMessage(error: unknown): string {
  return error instanceof ApiError ? error.message : '暂时连不上服务器，请稍后重试';
}
