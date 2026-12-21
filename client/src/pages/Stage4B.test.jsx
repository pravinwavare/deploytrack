import { act, cleanup, fireEvent, render, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { MemoryRouter } from 'react-router-dom';
import api from '../api';
import Login from './Login';
import Register from './Register';
import Services from './Services';
import Deployments from './Deployments';
import Dashboard from './Dashboard';

vi.mock('../api', () => ({
  default: {
    get: vi.fn(),
    post: vi.fn(),
    put: vi.fn(),
    delete: vi.fn(),
  },
  errMsg: () => 'Request failed',
}));

vi.mock('../context/AuthContext', () => ({
  useAuth: () => ({ register: vi.fn(), login: vi.fn() }),
}));

const service = (id, name, extra = {}) => ({
  _id: id,
  name,
  environment: 'prod',
  status: 'healthy',
  repoUrl: '',
  ...extra,
});

const listResponse = (items, pages = 1) => ({
  data: { data: items, pages },
});

beforeEach(() => {
  vi.clearAllMocks();
});

afterEach(() => {
  cleanup();
  vi.restoreAllMocks();
});

describe('remaining frontend reliability improvements', () => {
  it('sets the registration password length constraints and accessible hint', () => {
    render(
      <MemoryRouter>
        <Register />
      </MemoryRouter>
    );

    const password = screen.getByLabelText('Password');
    expect(password.minLength).toBe(8);
    expect(password.maxLength).toBe(72);
    expect(password.getAttribute('aria-describedby')).toBe('register-password-hint');
    expect(screen.getByText('Use 8 to 72 characters.')).toBeTruthy();
  });

  it('associates labels with the login form inputs', () => {
    render(
      <MemoryRouter>
        <Login />
      </MemoryRouter>
    );

    expect(screen.getByLabelText('Email').type).toBe('email');
    expect(screen.getByLabelText('Password').type).toBe('password');
  });

  it('loads deployment service options across all available pages', async () => {
    api.get.mockImplementation((url, config) => {
      if (url === '/services' && config.params.page === 1) {
        return Promise.resolve(listResponse([service('first', 'First')], 2));
      }
      if (url === '/services') {
        return Promise.resolve(listResponse([service('second', 'Second')], 2));
      }
      return Promise.resolve(listResponse([]));
    });

    render(<Deployments />);

    const selector = await screen.findByRole('combobox', { name: 'Deployment service' });
    expect(selector.options).toHaveLength(3);
    expect(screen.getByRole('option', { name: 'Second (prod)' }).value).toBe('second');
    expect(api.get).toHaveBeenCalledWith('/services', expect.objectContaining({
      params: { page: 2, limit: 50 },
    }));
  });

  it('ignores a stale service search response after a newer search completes', async () => {
    const pending = [];
    api.get.mockImplementation((_url, config) => new Promise((resolve) => {
      pending.push({ search: config.params.search, resolve });
    }));

    render(<Services />);
    await waitFor(() => expect(pending).toHaveLength(1));
    fireEvent.change(screen.getByRole('textbox', { name: 'Search services by name' }), {
      target: { value: 'new' },
    });
    await waitFor(() => expect(pending).toHaveLength(2));

    await act(async () => {
      pending[1].resolve(listResponse([service('new', 'New result')]));
    });
    await act(async () => {
      pending[0].resolve(listResponse([service('old', 'Stale result')]));
    });

    expect(await screen.findByText('New result')).toBeTruthy();
    expect(screen.queryByText('Stale result')).toBeNull();
  });

  it('sends only one service deletion while the request is pending', async () => {
    api.get
      .mockResolvedValueOnce(listResponse([service('service-id', 'Payments')]))
      .mockResolvedValueOnce(listResponse([]));
    let resolveDelete;
    api.delete.mockImplementation(() => new Promise((resolve) => {
      resolveDelete = resolve;
    }));
    vi.spyOn(window, 'confirm').mockReturnValue(true);

    render(<Services />);
    const deleteButton = await screen.findByRole('button', { name: 'Delete Payments' });
    fireEvent.click(deleteButton);
    fireEvent.click(deleteButton);

    expect(api.delete).toHaveBeenCalledTimes(1);
    expect((await screen.findByRole('button', { name: 'Delete Payments' })).disabled).toBe(true);

    await act(async () => {
      resolveDelete({});
    });
    expect(await screen.findByText('No services found. Add your first service above.')).toBeTruthy();
  });

  it('offers dashboard retry after a request error', async () => {
    api.get
      .mockRejectedValueOnce(new Error('offline'))
      .mockResolvedValueOnce({
        data: {
          data: {
            totalServices: 7,
            totalDeployments: 4,
            successRate: 75,
            failedDeployments: 1,
            servicesByStatus: { healthy: 5, degraded: 1, down: 1 },
            recentDeployments: [],
          },
        },
      });

    render(<Dashboard />);
    expect(await screen.findByRole('alert')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Retry' }));

    expect(await screen.findByText('7')).toBeTruthy();
    expect(api.get).toHaveBeenCalledTimes(2);
  });

  it('renders only HTTP and HTTPS repository URLs as links', async () => {
    api.get.mockResolvedValue(listResponse([
      service('unsafe', 'Unsafe', { repoUrl: 'javascript:alert(1)' }),
      service('safe', 'Safe', { repoUrl: 'https://example.test/repo' }),
    ]));

    render(<Services />);

    const link = await screen.findByRole('link', { name: 'link' });
    expect(link.href).toBe('https://example.test/repo');
    expect(screen.queryByRole('link', { name: 'Unsafe' })).toBeNull();
    expect(screen.getByText('javascript:alert(1)')).toBeTruthy();
  });
});
