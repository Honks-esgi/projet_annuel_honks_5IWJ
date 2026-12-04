import { jest } from '@jest/globals';

// Make jest global available in ESM test modules
Object.assign(globalThis, { jest });
