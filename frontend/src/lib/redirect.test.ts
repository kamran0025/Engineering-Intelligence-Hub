import {
  consumePostLoginRedirect,
  DEFAULT_AUTHENTICATED_PATH,
  rememberPostLoginRedirect,
  safeRedirectPath,
} from './redirect';

describe('safeRedirectPath', () => {
  it('accepts in-app paths', () => {
    expect(safeRedirectPath('/settings')).toBe('/settings');
    expect(safeRedirectPath('/repos/acme/api?tab=people')).toBe('/repos/acme/api?tab=people');
  });

  it.each([
    null,
    '',
    'settings',
    'https://evil.test',
    '//evil.test',
    '/\\evil.test',
    '/login',
    '/auth/callback',
  ])('rejects %j', (value) => {
    expect(safeRedirectPath(value)).toBeNull();
  });
});

describe('post-login redirect', () => {
  beforeEach(() => sessionStorage.clear());

  it('returns the remembered path once', () => {
    rememberPostLoginRedirect('/settings?x=1');
    expect(consumePostLoginRedirect()).toBe('/settings?x=1');
    expect(consumePostLoginRedirect()).toBe(DEFAULT_AUTHENTICATED_PATH);
  });

  it('never remembers an unsafe path', () => {
    rememberPostLoginRedirect('https://evil.test');
    expect(consumePostLoginRedirect()).toBe(DEFAULT_AUTHENTICATED_PATH);
  });
});
