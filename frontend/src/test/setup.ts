import '@testing-library/jest-dom/vitest';
import React from 'react';
import { vi } from 'vitest';

// Provide a clean ResponsiveContainer mock in jsdom so Recharts renders without 0x0 stderr warnings
vi.mock('recharts', async (importOriginal) => {
  const actual = await importOriginal<typeof import('recharts')>();
  return {
    ...actual,
    ResponsiveContainer: ({ children }: { children: React.ReactNode }) =>
      React.createElement('div', { 'data-testid': 'recharts-responsive', style: { width: 600, height: 300 } }, children),
  };
});
