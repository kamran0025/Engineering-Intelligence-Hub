import { TextDecoder, TextEncoder } from 'node:util';
// Adds DOM matchers such as toBeInTheDocument() to expect().
import '@testing-library/jest-dom';

// React Router uses TextEncoder, which jsdom doesn't provide: borrow Node's.
Object.assign(globalThis, { TextEncoder, TextDecoder });
