import { parseGithubCallbackQuery } from './github-callback-query.js';

describe('parseGithubCallbackQuery', () => {
  it("reads GitHub's success query, including iss", () => {
    expect(
      parseGithubCallbackQuery({
        code: '5e9dbf4e',
        iss: 'https://github.com/login/oauth',
        state: 'Cb5fkD8K',
      }),
    ).toEqual({ code: '5e9dbf4e', iss: 'https://github.com/login/oauth', state: 'Cb5fkD8K' });
  });

  it('ignores parameters it does not know', () => {
    expect(
      parseGithubCallbackQuery({
        error: 'access_denied',
        error_description: 'denied',
        error_uri: 'x',
        other: '1',
      }),
    ).toEqual({ error: 'access_denied' });
  });

  it('drops values that are repeated, empty or too long', () => {
    expect(
      parseGithubCallbackQuery({ code: ['a', 'b'], state: '', error: 'x'.repeat(101), iss: 'x'.repeat(201) }),
    ).toEqual({});
  });
});
