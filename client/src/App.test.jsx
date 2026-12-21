import { render, screen } from '@testing-library/react';
import { describe, expect, it, vi } from 'vitest';
import App from './App';

vi.mock('./api', () => ({
  apiConfiguration: {
    baseURL: undefined,
    error: 'API configuration error: set VITE_API_URL to the deployed API URL.',
  },
}));

describe('production API configuration notice', () => {
  it('displays the missing API URL error instead of rendering application routes', () => {
    render(<App />);

    expect(screen.getByRole('alert').textContent).toMatch(/set VITE_API_URL/i);
    expect(screen.queryByText('Dashboard')).toBeNull();
  });
});
