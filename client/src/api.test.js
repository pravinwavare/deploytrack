import { afterEach, beforeEach, describe, expect, it } from 'vitest';
import api, { resolveApiConfiguration } from './api';
import { clearStoredAuth } from './authStorage';

beforeEach(() => {
  localStorage.clear();
  clearStoredAuth();
});

afterEach(() => {
  localStorage.clear();
  clearStoredAuth();
});

describe('Axios authentication interceptors', () => {
  it('adds the stored Bearer token to requests', async () => {
    localStorage.setItem('token', 'valid-token');
    const response = await api.get('/private', {
      adapter: async (config) => ({
        data: {},
        status: 200,
        statusText: 'OK',
        headers: {},
        config,
      }),
    });

    expect(response.config.headers.Authorization).toBe('Bearer valid-token');
  });

  it('clears stored credentials when session verification returns 401', async () => {
    localStorage.setItem('token', 'expired-token');
    localStorage.setItem('user', JSON.stringify({ id: 'user-1' }));

    await expect(api.get('/auth/me', {
      adapter: async (config) => Promise.reject({
        config,
        response: { status: 401, config, data: { message: 'Expired' } },
      }),
    })).rejects.toMatchObject({ response: { status: 401 } });

    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });
});

describe('API URL configuration', () => {
  it('keeps localhost as the development default', () => {
    expect(resolveApiConfiguration({ PROD: false }).baseURL).toBe('http://localhost:5000/api');
    expect(resolveApiConfiguration({ PROD: false }).error).toBe('');
  });

  it('requires an explicit URL in production', () => {
    const config = resolveApiConfiguration({ PROD: true });

    expect(config.baseURL).toBeUndefined();
    expect(config.error).toMatch(/set VITE_API_URL/i);
  });

  it('uses the configured production API URL', () => {
    expect(resolveApiConfiguration({
      PROD: true,
      VITE_API_URL: 'https://api.example.test/api',
    })).toEqual({
      baseURL: 'https://api.example.test/api',
      error: '',
    });
  });
});
