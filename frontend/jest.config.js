/**
 * Jest + React Testing Library. Tests cover pure logic and components rendered with props (root CLAUDE.md →
 * "Testing policy"): no MSW, no jest.mock of axios/http, no fake API data.
 * @type {import('jest').Config}
 */
export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: {
    // import.meta.env doesn't exist under Jest's CommonJS transform: read the same value from process.env.
    '^@/lib/env$': '<rootDir>/jest.env.ts',
    '^@/(.*)$': '<rootDir>/src/$1',
  },
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }] },
};
