/**
 * Build-time configuration. The only file that reads `import.meta.env`
 * (Jest maps it to `jest.env.ts`, because `import.meta` doesn't exist in Jest's CommonJS transform).
 */
export const API_URL: string = import.meta.env.VITE_API_URL;
