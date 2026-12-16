import { ref } from 'vue';

/** Ошибка запроса к API с HTTP-статусом (0, если сервер недоступен). */
export class ApiError extends Error {
  readonly status: number;
  /** Проблемы ввода вида «source.doi: ...». Пусто, если ошибка не про ввод */
  readonly details: string[];

  constructor(message: string, status: number, details: string[] = []) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

// В проде фронт (Netlify) и API (Render) на разных доменах: адрес API задаёт VITE_API_URL при сборке.
// Локально переменная не нужна: /api проксирует Vite (vite.config.ts).
const API_BASE = (import.meta.env.VITE_API_URL ?? '').replace(/\/+$/, '');

// Бесплатный Render засыпает без запросов и просыпается около 50 секунд.
// Если ответа нет дольше SLOW_MS, интерфейс показывает, что сервер просыпается; после TIMEOUT_MS сдаёмся.
const SLOW_MS = 3_000;
const TIMEOUT_MS = 90_000;

/** Сколько запросов сейчас ждут ответа дольше обычного. Больше нуля — показываем «сервер просыпается». */
export const slowRequests = ref(0);

/** Сколько запросов идёт сейчас: скринридеру нужно сказать, что данные загружаются. */
export const pendingRequests = ref(0);

const UNAVAILABLE = 'Сервер не отвечает. Проверьте подключение к сети и попробуйте ещё раз.';

/** Запрос к API; ошибки сети и HTTP приводятся к ApiError с понятным текстом. */
async function request<T>(path: string, init?: RequestInit): Promise<T> {
  pendingRequests.value++;
  let slow = false;
  const slowTimer = setTimeout(() => {
    slow = true;
    slowRequests.value++;
  }, SLOW_MS);

  try {
    const res = await fetch(`${API_BASE}/api${path}`, {
      ...init,
      signal: AbortSignal.timeout(TIMEOUT_MS),
    });
    if (!res.ok) throw await toApiError(res);
    return (await res.json()) as T;
  } catch (e) {
    if (e instanceof ApiError) throw e;
    if (e instanceof DOMException && e.name === 'TimeoutError') {
      throw new ApiError(
        `Сервер не ответил за ${TIMEOUT_MS / 1000} секунд. Попробуйте ещё раз чуть позже.`,
        0,
      );
    }
    throw new ApiError(UNAVAILABLE, 0);
  } finally {
    pendingRequests.value--;
    clearTimeout(slowTimer);
    if (slow) slowRequests.value--;
  }
}

/** Наше API всегда отвечает { statusCode, message, details }. Другое тело — это прокси: бэкенд не запущен. */
async function toApiError(res: Response): Promise<ApiError> {
  const body = await res.json().catch(() => null);
  if (typeof body?.message !== 'string') return new ApiError(UNAVAILABLE, 0);
  return new ApiError(body.message, res.status, body.details);
}

export const getJson = <T>(path: string) => request<T>(path);

export const postJson = <T>(path: string, body: object = {}) =>
  request<T>(path, {
    method: 'POST',
    headers: { 'Content-Type': 'application/json' },
    body: JSON.stringify(body),
  });
