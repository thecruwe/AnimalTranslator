/** Ошибка запроса к API с HTTP-статусом (0, если сервер недоступен). */
export class ApiError extends Error {
  readonly status: number;

  constructor(message: string, status: number) {
    super(message);
    this.status = status;
  }
}

/** GET-запрос к API; ошибки сети и HTTP приводятся к ApiError с понятным текстом. */
export async function getJson<T>(path: string): Promise<T> {
  let res: Response;
  try {
    res = await fetch(`/api${path}`);
  } catch {
    throw new ApiError('Сервер недоступен. Проверьте, что бэкенд запущен.', 0);
  }
  // 502/504 отдаёт прокси (Vite или хостинг), когда бэкенд не запущен
  if (res.status === 502 || res.status === 504) {
    throw new ApiError('Сервер недоступен. Проверьте, что бэкенд запущен.', 0);
  }
  if (!res.ok) {
    throw new ApiError(`Сервер ответил ошибкой ${res.status}`, res.status);
  }
  return (await res.json()) as T;
}
