/**
 * Jest + React Testing Library. Tests cover pure logic and components rendered with props (root CLAUDE.md →
 * "Testing policy"): no MSW, no jest.mock of axios/http, no fake API data.
 * @type {import('jest').Config}
 */
export default {
  testEnvironment: 'jsdom',
  roots: ['<rootDir>/src'],
  setupFilesAfterEnv: ['<rootDir>/jest.setup.ts'],
  moduleNameMapper: { '^@/(.*)$': '<rootDir>/src/$1' },
  transform: { '^.+\\.tsx?$': ['ts-jest', { tsconfig: 'tsconfig.jest.json' }] },
};
