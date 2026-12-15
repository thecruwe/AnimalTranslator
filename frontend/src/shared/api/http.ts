import { ref } from 'vue';

/** Ошибка запроса к API с HTTP-статусом (0, если сервер недоступен). */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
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

const UNAVAILABLE = 'Сервер недоступен. Проверьте, что бэкенд запущен.';

/** GET-запрос к API; ошибки сети и HTTP приводятся к ApiError с понятным текстом. */
export async function getJson<T>(path: string): Promise<T> {
  let slow = false;
  const slowTimer = setTimeout(() => {
    slow = true;
    slowRequests.value++;
  }, SLOW_MS);

  let res: Response;
  try {
    res = await fetch(`${API_BASE}/api${path}`, { signal: AbortSignal.timeout(TIMEOUT_MS) });
  } catch (e) {
    if (e instanceof DOMException && e.name === 'TimeoutError') {
      throw new ApiError(
        `Сервер не ответил за ${TIMEOUT_MS / 1000} секунд. Попробуйте ещё раз чуть позже.`,
        0,
      );
    }
    throw new ApiError(UNAVAILABLE, 0);
  } finally {
    clearTimeout(slowTimer);
    if (slow) slowRequests.value--;
  }

  // 502/504 отдаёт прокси (Vite или хостинг), когда бэкенд не запущен
  if (res.status === 502 || res.status === 504) {
    throw new ApiError(UNAVAILABLE, 0);
  }
  if (!res.ok) {
    throw new ApiError(`Сервер ответил ошибкой ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}
