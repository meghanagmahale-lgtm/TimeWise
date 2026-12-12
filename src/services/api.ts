const API_BASE_STORAGE_KEY = 'timewise_api_base_url';

const DEFAULT_API_BASE_URL = '';

export class ApiError extends Error {
  status: number;
  data?: unknown;

  constructor(message: string, status: number, data?: unknown) {
    super(message);
    this.name = 'ApiError';
    this.status = status;
    this.data = data;
  }
}

export function getConfiguredApiBaseUrl(): string {
    return '';
  }


export function setConfiguredApiBaseUrl(url: string): void {
  try {
    const cleaned = url.trim().replace(/\/+$/, '');

    if (cleaned) {
      localStorage.setItem(API_BASE_STORAGE_KEY, cleaned);
    } else {
      localStorage.removeItem(API_BASE_STORAGE_KEY);
    }
  } catch {
    // Ignore storage unavailability
  }
}

export async function apiRequest<T>(
  endpoint: string,
  options: RequestInit = {}
): Promise<T> {
  const base = getConfiguredApiBaseUrl();
  const url = `${base}${endpoint}`;

  const headers: HeadersInit = {
    'Content-Type': 'application/json',
    ...(options.headers || {}),
  };

  let response: Response;

  try {
    response = await fetch(url, {
      ...options,
      headers,
    });
  } catch (error) {
    throw new ApiError(
      'Cannot connect to TimeWise backend. Check whether FastAPI is running on port 8001.',
      0,
      error
    );
  }

  const contentType = response.headers.get('content-type') || '';
  const isJson = contentType.includes('application/json');
  const payload = isJson ? await response.json() : await response.text();

  if (!response.ok) {
  const message =
    typeof payload === 'string'
      ? `Request failed: ${options.method || 'GET'} ${endpoint} - ${payload.slice(0, 250)}`
      : `Request failed: ${options.method || 'GET'} ${endpoint} - Status ${response.status}`;

  throw new ApiError(message, response.status, payload);
}

  return payload as T;
}

export async function checkBackendHealth(): Promise<{
  status: string;
  project?: string;
  backend?: string;
}> {
  return apiRequest('/api/health');
}