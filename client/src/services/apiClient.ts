export class ApiError extends Error {
  constructor(
    public readonly status: number,
    message: string,
    public readonly code = 'API_ERROR'
  ) {
    super(message);
  }
}

let tokenGetter: () => Promise<string | null> = async () => null;

export function setAuthTokenGetter(getter: () => Promise<string | null>): void {
  tokenGetter = getter;
}

export async function apiFetch<T>(path: string, options: RequestInit = {}): Promise<T> {
  const token = await tokenGetter();
  const headers = new Headers(options.headers);
  if (!headers.has('Content-Type') && options.body) {
    headers.set('Content-Type', 'application/json');
  }
  if (token) {
    headers.set('Authorization', `Bearer ${token}`);
  }

  const response = await fetch(path, {
    ...options,
    headers
  });

  const text = await response.text();
  let json: Record<string, unknown> = {};
  try {
    json = text ? (JSON.parse(text) as Record<string, unknown>) : {};
  } catch {
    json = {};
  }

  if (!response.ok) {
    throw new ApiError(
      response.status,
      String(json.error || response.statusText || 'Request failed'),
      String(json.code || 'API_ERROR')
    );
  }

  return json as T;
}
