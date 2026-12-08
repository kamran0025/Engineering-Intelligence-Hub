import { passesCsrfCheck } from './csrf.guard.js';

const FRONTEND = 'http://localhost:5173';
const XHR = { 'x-requested-with': 'XMLHttpRequest' };

describe('passesCsrfCheck', () => {
  it('lets safe methods through without the header', () => {
    expect(passesCsrfCheck('GET', {}, FRONTEND)).toBe(true);
    expect(passesCsrfCheck('HEAD', {}, FRONTEND)).toBe(true);
    expect(passesCsrfCheck('OPTIONS', {}, FRONTEND)).toBe(true);
  });

  it.each(['POST', 'PUT', 'PATCH', 'DELETE'])('requires X-Requested-With on %s', (method) => {
    expect(passesCsrfCheck(method, {}, FRONTEND)).toBe(false);
    expect(passesCsrfCheck(method, { 'x-requested-with': 'fetch' }, FRONTEND)).toBe(false);
    expect(passesCsrfCheck(method, XHR, FRONTEND)).toBe(true);
  });

  it('accepts the frontend origin and rejects any other', () => {
    expect(passesCsrfCheck('POST', { ...XHR, origin: FRONTEND }, FRONTEND)).toBe(true);
    expect(passesCsrfCheck('POST', { ...XHR, origin: 'http://evil.test' }, FRONTEND)).toBe(false);
    expect(passesCsrfCheck('POST', { ...XHR, origin: 'http://localhost:5174' }, FRONTEND)).toBe(false);
  });

  it('compares origins, so a trailing slash in FRONTEND_URL is fine', () => {
    expect(passesCsrfCheck('POST', { ...XHR, origin: FRONTEND }, `${FRONTEND}/`)).toBe(true);
  });
});
