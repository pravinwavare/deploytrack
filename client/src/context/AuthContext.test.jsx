import { act, cleanup, fireEvent, render, screen } from '@testing-library/react';
import { StrictMode } from 'react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter, Route, Routes } from 'react-router-dom';
import api from '../api';
import { clearStoredAuth, getStoredToken } from '../authStorage';
import ProtectedRoute from '../components/ProtectedRoute';
import { AuthProvider, useAuth } from './AuthContext';

vi.mock('../api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
  },
}));

const verifiedUser = { id: 'user-1', name: 'Verified User', email: 'user@example.com' };

function renderProtectedApp() {
  return render(
    <StrictMode>
      <MemoryRouter initialEntries={['/private']}>
        <AuthProvider>
          <Routes>
            <Route path="/login" element={<p>Login page</p>} />
            <Route element={<ProtectedRoute />}>
              <Route path="/private" element={<p>Protected page</p>} />
            </Route>
          </Routes>
        </AuthProvider>
      </MemoryRouter>
    </StrictMode>
  );
}

beforeEach(() => {
  localStorage.clear();
  clearStoredAuth();
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  clearStoredAuth();
  localStorage.clear();
  vi.restoreAllMocks();
});

describe('authentication session initialization', () => {
  it('redirects with no stored session without calling the API', async () => {
    renderProtectedApp();

    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('waits for and uses the backend-verified cached session only once', async () => {
    localStorage.setItem('token', 'valid-token');
    localStorage.setItem('user', JSON.stringify({ ...verifiedUser, name: 'Cached Name' }));
    let resolveSession;
    api.get.mockImplementation(() => new Promise((resolve) => {
      resolveSession = resolve;
    }));

    renderProtectedApp();

    expect(screen.getByRole('status').textContent).toBe('Checking your session...');
    expect(screen.queryByText('Protected page')).toBeNull();
    expect(api.get).toHaveBeenCalledTimes(1);
    expect(api.get).toHaveBeenCalledWith('/auth/me');

    await act(async () => {
      resolveSession({ data: { data: verifiedUser } });
    });

    expect(await screen.findByText('Protected page')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('user'))).toEqual(verifiedUser);
  });

  it('clears an invalid or expired token and redirects to login', async () => {
    localStorage.setItem('token', 'expired-token');
    localStorage.setItem('user', JSON.stringify(verifiedUser));
    api.get.mockRejectedValue({ response: { status: 401 } });

    renderProtectedApp();

    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(localStorage.getItem('token')).toBeNull();
    expect(localStorage.getItem('user')).toBeNull();
  });

  it('recovers from malformed cached user JSON by verifying the token', async () => {
    localStorage.setItem('token', 'valid-token');
    localStorage.setItem('user', '{not-json');
    api.get.mockResolvedValue({ data: { data: verifiedUser } });

    renderProtectedApp();

    expect(await screen.findByText('Protected page')).toBeTruthy();
    expect(JSON.parse(localStorage.getItem('user'))).toEqual(verifiedUser);
  });

  it('does not crash when browser storage reads fail', async () => {
    vi.spyOn(Storage.prototype, 'getItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'SecurityError');
    });

    renderProtectedApp();

    expect(await screen.findByText('Login page')).toBeTruthy();
    expect(api.get).not.toHaveBeenCalled();
  });

  it('keeps a successful login usable in memory when storage writes fail', async () => {
    function LoginConsumer() {
      const { login, user } = useAuth();
      return (
        <>
          <button onClick={() => login('user@example.com', 'password')}>Login</button>
          {user && <p>{user.name}</p>}
        </>
      );
    }

    api.post.mockResolvedValue({
      data: { token: 'memory-token', user: verifiedUser },
    });
    vi.spyOn(Storage.prototype, 'setItem').mockImplementation(() => {
      throw new DOMException('Storage unavailable', 'QuotaExceededError');
    });

    render(
      <AuthProvider>
        <LoginConsumer />
      </AuthProvider>
    );
    fireEvent.click(screen.getByText('Login'));

    expect(await screen.findByText('Verified User')).toBeTruthy();
    expect(getStoredToken()).toBe('memory-token');
  });
});
