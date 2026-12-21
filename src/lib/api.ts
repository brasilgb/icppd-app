import { config } from '@/lib/config';
import type {
  AdminSummary,
  AgendaFilters,
  Appointment,
  AppointmentInput,
  AppVersionInfo,
  InboxItem,
  LoginResponse,
  Lookups,
  MyAssignment,
  Paginated,
  Profile,
} from '@/lib/types';

/** Erro da API já com mensagem em português, pronta para a tela. status 0 = sem conexão. */
export class ApiError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly code?: string,
    readonly fieldErrors: Record<string, string[]> = {},
  ) {
    super(message);
    this.name = 'ApiError';
  }

  /** Primeira mensagem de validação de um campo. */
  field(name: string): string | undefined {
    return this.fieldErrors[name]?.[0];
  }
}

const DEFAULT_MESSAGES: Record<number, string> = {
  401: 'Sua sessão terminou. Entre novamente.',
  403: 'Você não tem permissão para acessar esta informação.',
  404: 'Informação não encontrada.',
  429: 'Muitas tentativas. Aguarde um minuto e tente de novo.',
};

type RequestOptions = {
  method?: 'GET' | 'POST' | 'PATCH' | 'DELETE';
  body?: unknown;
  token?: string | null;
  timeoutMs?: number;
};

type ErrorPayload = { message?: string; code?: string; errors?: Record<string, string[]> };

/** Chamado quando um token deixa de valer (sessão expirada ou usuário inativado). */
let onUnauthorized: ((error: ApiError) => void) | null = null;

export function setUnauthorizedHandler(handler: ((error: ApiError) => void) | null): void {
  onUnauthorized = handler;
}

export async function apiRequest<T>(path: string, options: RequestOptions = {}): Promise<T> {
  const { method = 'GET', body, token, timeoutMs = 15000 } = options;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), timeoutMs);

  let response: Response;
  try {
    response = await fetch(`${config.apiUrl}${path}`, {
      method,
      headers: {
        Accept: 'application/json',
        ...(body !== undefined ? { 'Content-Type': 'application/json' } : {}),
        ...(token ? { Authorization: `Bearer ${token}` } : {}),
      },
      body: body !== undefined ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    });
  } catch {
    throw new ApiError(
      controller.signal.aborted
        ? 'O servidor demorou para responder. Verifique a internet e tente de novo.'
        : 'Sem conexão com o servidor. Verifique a internet e tente de novo.',
      0,
      'network',
    );
  } finally {
    clearTimeout(timer);
  }

  if (response.status === 204) {
    return undefined as T;
  }

  let payload: unknown = null;
  try {
    payload = await response.json();
  } catch {
    payload = null;
  }

  if (!response.ok) {
    const data = (payload ?? {}) as ErrorPayload;
    // Mensagens em inglês do framework (401, 429, 5xx) são trocadas por textos do app.
    const useServerMessage = response.status === 422 || (response.status === 403 && data.code !== undefined);
    const message =
      (useServerMessage && data.message) ||
      DEFAULT_MESSAGES[response.status] ||
      (response.status >= 500 ? 'O servidor encontrou um problema. Tente novamente em instantes.' : 'Não foi possível concluir. Tente de novo.');
    const error = new ApiError(message, response.status, data.code, data.errors ?? {});

    if (token && (response.status === 401 || data.code === 'user_inactive')) {
      onUnauthorized?.(error);
    }

    throw error;
  }

  return payload as T;
}

export const api = {
  health: () => apiRequest<{ status: string }>('/health', { timeoutMs: 5000 }),
  login: (body: { email: string; password: string; device_name: string }) =>
    apiRequest<LoginResponse>('/auth/login', { method: 'POST', body }),
  logout: (token: string, pushToken?: string | null) =>
    apiRequest<void>('/auth/logout', { method: 'POST', token, timeoutMs: 5000, body: pushToken ? { push_token: pushToken } : undefined }),
  me: (token: string) => apiRequest<{ data: Profile }>('/me', { token }).then((r) => r.data),
  lookups: (token: string) => apiRequest<{ data: Lookups }>('/lookups', { token }).then((r) => r.data),
  userCount: (token: string, status: 'active' | 'inactive') =>
    apiRequest<Paginated<unknown>>(`/users?per_page=1&status=${status}`, { token }).then((r) => r.meta.total),

  // Agenda (spec §6) e compromissos pessoais.
  agenda: (token: string, filters: AgendaFilters) =>
    apiRequest<{ data: Appointment[] }>(`/agenda?${query(filters)}`, { token }).then((r) => r.data),
  appointment: (token: string, id: number) =>
    apiRequest<{ data: Appointment }>(`/appointments/${id}`, { token }).then((r) => r.data),
  createAppointment: (token: string, body: AppointmentInput) =>
    apiRequest<{ data: Appointment[] }>('/appointments', { method: 'POST', token, body }).then((r) => r.data[0]),
  updateAppointment: (token: string, id: number, body: Partial<AppointmentInput>) =>
    apiRequest<{ data: Appointment }>(`/appointments/${id}`, { method: 'PATCH', token, body }).then((r) => r.data),
  cancelAppointment: (token: string, id: number) =>
    apiRequest<{ data: Appointment }>(`/appointments/${id}/cancel`, { method: 'POST', token }).then((r) => r.data),
  deleteAppointment: (token: string, id: number) => apiRequest<void>(`/appointments/${id}`, { method: 'DELETE', token }),

  // Minha Escala (spec §8).
  mySchedule: (token: string, when: 'upcoming' | 'past') =>
    apiRequest<{ data: MyAssignment[] }>(`/my-schedule?when=${when}`, { token }).then((r) => r.data),
  respond: (token: string, participantId: number, status: 'confirmed' | 'unavailable', note?: string) =>
    apiRequest<{ data: MyAssignment }>(`/assignments/${participantId}/respond`, { method: 'POST', token, body: { status, note: note || null } }).then((r) => r.data),

  // Avisos (spec §10).
  notifications: (token: string, page = 1) =>
    apiRequest<{ data: InboxItem[]; meta: Paginated<InboxItem>['meta'] & { unread: number } }>(`/notifications?page=${page}`, { token }),
  unreadCount: (token: string) =>
    apiRequest<{ data: { unread: number } }>('/notifications/unread-count', { token, timeoutMs: 8000 }).then((r) => r.data.unread),
  markRead: (token: string, id: string) => apiRequest<void>(`/notifications/${id}/read`, { method: 'POST', token }),
  markAllRead: (token: string) => apiRequest<void>('/notifications/read-all', { method: 'POST', token }),
  registerDevice: (token: string, body: { token: string; platform: string; device_name: string; app_version: string }) =>
    apiRequest<void>('/devices', { method: 'POST', token, body }),

  // Painel do administrador (spec §11.2).
  adminSummary: (token: string, churchId?: number) =>
    apiRequest<{ data: AdminSummary }>(`/admin/summary${churchId ? `?church_id=${churchId}` : ''}`, { token }).then((r) => r.data),

  // Atualização do APK (spec §15).
  appVersion: (currentCode: number) =>
    apiRequest<{ data: AppVersionInfo }>(`/app/version?current_code=${currentCode}`, { timeoutMs: 8000 }).then((r) => r.data),
};

function query(params: Record<string, string | number | undefined>): string {
  return Object.entries(params)
    .filter(([, value]) => value !== undefined && value !== '')
    .map(([key, value]) => `${encodeURIComponent(key)}=${encodeURIComponent(String(value))}`)
    .join('&');
}
