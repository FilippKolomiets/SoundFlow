import '@testing-library/jest-dom/vitest';
import {afterEach} from 'vitest';
import {cleanup} from '@testing-library/react';
import {mockDb} from '@/src/mocks/mockRouter';

afterEach(() => {
  cleanup();
  mockDb.reset();
});
