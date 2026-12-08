import { toFieldErrors } from './validation.js';

describe('toFieldErrors', () => {
  it('flattens nested validation errors into field paths', () => {
    expect(
      toFieldErrors([
        { property: 'name', constraints: { isString: 'name must be a string' }, children: [] },
        {
          property: 'owner',
          children: [{ property: 'login', constraints: { maxLength: 'login is too long' }, children: [] }],
        },
      ]),
    ).toEqual([
      { field: 'name', errors: ['name must be a string'] },
      { field: 'owner.login', errors: ['login is too long'] },
    ]);
  });
});
