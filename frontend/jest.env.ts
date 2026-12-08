// Jest stand-in for src/lib/env.ts (see jest.config.js → moduleNameMapper). Same value as .env.example.
export const API_URL: string = process.env.VITE_API_URL ?? 'http://localhost:3000/api/v1';
