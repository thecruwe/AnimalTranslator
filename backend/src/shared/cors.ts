/**
 * Разрешённые адреса фронта для CORS из CORS_ORIGIN (через запятую).
 * Без значения локально разрешены все, а в проде (NODE_ENV=production) приложение не стартует:
 * лучше упасть при деплое, чем молча открыть API для любого сайта.
 */
export function resolveCorsOrigin(env: NodeJS.ProcessEnv): string[] | true {
  const origins = (env.CORS_ORIGIN ?? '')
    .split(',')
    .map((o) => o.trim())
    .filter(Boolean);
  if (origins.length > 0) return origins;
  if (env.NODE_ENV === 'production') {
    throw new Error('CORS_ORIGIN is not set. In production it must list the frontend origin(s).');
  }
  return true;
}
