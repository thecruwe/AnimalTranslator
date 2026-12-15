import { resolveCorsOrigin } from './cors.js';

describe('resolveCorsOrigin', () => {
  it('splits the list and trims spaces', () => {
    expect(resolveCorsOrigin({ CORS_ORIGIN: 'https://a.app, https://b.app' })).toEqual([
      'https://a.app',
      'https://b.app',
    ]);
  });

  it('allows any origin outside production when not set', () => {
    expect(resolveCorsOrigin({})).toBe(true);
    expect(resolveCorsOrigin({ CORS_ORIGIN: ' ' })).toBe(true);
  });

  it('throws in production when not set', () => {
    expect(() => resolveCorsOrigin({ NODE_ENV: 'production' })).toThrow(/CORS_ORIGIN/);
    expect(() => resolveCorsOrigin({ NODE_ENV: 'production', CORS_ORIGIN: '' })).toThrow(/CORS_ORIGIN/);
  });

  it('uses the list in production', () => {
    expect(resolveCorsOrigin({ NODE_ENV: 'production', CORS_ORIGIN: 'https://a.app' })).toEqual([
      'https://a.app',
    ]);
  });
});
