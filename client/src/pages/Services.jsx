import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api';

const empty = { name: '', environment: 'dev', repoUrl: '', status: 'healthy' };

const getSafeRepositoryUrl = (value) => {
  try {
    const url = new URL(value);
    return url.protocol === 'http:' || url.protocol === 'https:' ? url.href : null;
  } catch {
    return null;
  }
};

export default function Services() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [filters, setFilters] = useState({ environment: '', status: '', search: '' });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [reload, setReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const deletingRef = useRef(new Set());
  const [error, setError] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError('');

    api.get('/services', {
      params: { ...filters, page, limit: 5 },
      signal: controller.signal,
    })
      .then(({ data }) => {
        if (!active) return;
        setItems(data.data);
        setPages(data.pages);
      })
      .catch((err) => {
        if (active && err.code !== 'ERR_CANCELED') setLoadError(errMsg(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [filters, page, reload]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      if (editId) await api.put(`/services/${editId}`, form);
      else await api.post('/services', form);
      setForm(empty);
      setEditId(null);
      setPage(1);
      setReload((count) => count + 1);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (service) => {
    setEditId(service._id);
    setForm({
      name: service.name,
      environment: service.environment,
      repoUrl: service.repoUrl || '',
      status: service.status,
    });
  };

  const remove = async (id) => {
    if (deletingRef.current.has(id)) return;
    if (!window.confirm('Delete this service and all its deployments?')) return;
    deletingRef.current.add(id);
    setDeletingIds(new Set(deletingRef.current));
    try {
      await api.delete(`/services/${id}`);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else setReload((count) => count + 1);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      deletingRef.current.delete(id);
      setDeletingIds(new Set(deletingRef.current));
    }
  };

  const changeFilter = (key, value) => {
    setFilters((current) => ({ ...current, [key]: value }));
    setPage(1);
  };

  return (
    <div>
      <h2>Services</h2>
      {error && <p className="error" role="alert">{error}</p>}

      <form className="row" onSubmit={submit}>
        <input
          aria-label="Service name"
          placeholder="Service name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <select
          aria-label="Service environment"
          value={form.environment}
          onChange={(e) => setForm({ ...form, environment: e.target.value })}
        >
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="prod">prod</option>
        </select>
        <input
          aria-label="Repository URL"
          placeholder="Repo URL (optional)"
          value={form.repoUrl}
          onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
        />
        <select
          aria-label="Service health status"
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          <option value="healthy">healthy</option>
          <option value="degraded">degraded</option>
          <option value="down">down</option>
        </select>
        <button className="btn" disabled={saving}>
          {saving ? 'Saving...' : editId ? 'Update' : 'Add service'}
        </button>
        {editId && (
          <button
            type="button"
            className="btn gray"
            onClick={() => { setEditId(null); setForm(empty); }}
          >
            Cancel
          </button>
        )}
      </form>

      <div className="row">
        <input
          aria-label="Search services by name"
          placeholder="Search by name"
          value={filters.search}
          onChange={(e) => changeFilter('search', e.target.value)}
        />
        <select
          aria-label="Filter by environment"
          value={filters.environment}
          onChange={(e) => changeFilter('environment', e.target.value)}
        >
          <option value="">All environments</option>
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="prod">prod</option>
        </select>
        <select
          aria-label="Filter by health status"
          value={filters.status}
          onChange={(e) => changeFilter('status', e.target.value)}
        >
          <option value="">All statuses</option>
          <option value="healthy">healthy</option>
          <option value="degraded">degraded</option>
          <option value="down">down</option>
        </select>
      </div>

      {loading ? (
        <p role="status">Loading services...</p>
      ) : loadError ? (
        <div>
          <p className="error" role="alert">Could not load services: {loadError}</p>
          <button className="btn" onClick={() => setReload((count) => count + 1)}>Retry</button>
        </div>
      ) : items.length === 0 ? (
        <p className="muted">No services found. Add your first service above.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Services and available actions</caption>
            <thead>
              <tr>
                <th scope="col">Name</th>
                <th scope="col">Environment</th>
                <th scope="col">Status</th>
                <th scope="col">Repo</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((service) => {
                const repositoryUrl = service.repoUrl && getSafeRepositoryUrl(service.repoUrl);
                return (
                  <tr key={service._id}>
                    <td>{service.name}</td>
                    <td>{service.environment}</td>
                    <td><span className={`badge ${service.status}`}>{service.status}</span></td>
                    <td>
                      {repositoryUrl ? (
                        <a href={repositoryUrl} target="_blank" rel="noreferrer">link</a>
                      ) : service.repoUrl ? service.repoUrl : '-'}
                    </td>
                    <td>
                      <button
                        className="btn small"
                        onClick={() => startEdit(service)}
                        aria-label={`Edit ${service.name}`}
                      >
                        Edit
                      </button>{' '}
                      <button
                        className="btn small red"
                        onClick={() => remove(service._id)}
                        disabled={deletingIds.has(service._id)}
                        aria-label={`Delete ${service.name}`}
                      >
                        {deletingIds.has(service._id) ? 'Deleting...' : 'Delete'}
                      </button>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}

      <div className="pager">
        <button className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        <span aria-live="polite">Page {page} of {pages || 1}</span>
        <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}
