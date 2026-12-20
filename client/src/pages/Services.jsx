import { useEffect, useState, useCallback } from 'react';
import api, { errMsg } from '../api';

const empty = { name: '', environment: 'dev', repoUrl: '', status: 'healthy' };

export default function Services() {
  const [items, setItems] = useState([]);
  const [form, setForm] = useState(empty);
  const [editId, setEditId] = useState(null);
  const [filters, setFilters] = useState({ environment: '', status: '', search: '' });
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/services', {
        params: { ...filters, page, limit: 5 },
      });
      setItems(data.data);
      setPages(data.pages);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [filters, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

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
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const startEdit = (s) => {
    setEditId(s._id);
    setForm({
      name: s.name,
      environment: s.environment,
      repoUrl: s.repoUrl || '',
      status: s.status,
    });
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this service and all its deployments?')) return;
    try {
      await api.delete(`/services/${id}`);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  const changeFilter = (key, value) => {
    setFilters({ ...filters, [key]: value });
    setPage(1);
  };

  return (
    <div>
      <h2>Services</h2>
      {error && <p className="error">{error}</p>}

      <form className="row" onSubmit={submit}>
        <input
          placeholder="Service name"
          value={form.name}
          onChange={(e) => setForm({ ...form, name: e.target.value })}
          required
        />
        <select
          value={form.environment}
          onChange={(e) => setForm({ ...form, environment: e.target.value })}
        >
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="prod">prod</option>
        </select>
        <input
          placeholder="Repo URL (optional)"
          value={form.repoUrl}
          onChange={(e) => setForm({ ...form, repoUrl: e.target.value })}
        />
        <select
          value={form.status}
          onChange={(e) => setForm({ ...form, status: e.target.value })}
        >
          <option value="healthy">healthy</option>
          <option value="degraded">degraded</option>
          <option value="down">down</option>
        </select>
        <button className="btn" disabled={saving}>
          {editId ? 'Update' : 'Add service'}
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
          placeholder="Search by name"
          value={filters.search}
          onChange={(e) => changeFilter('search', e.target.value)}
        />
        <select value={filters.environment} onChange={(e) => changeFilter('environment', e.target.value)}>
          <option value="">All environments</option>
          <option value="dev">dev</option>
          <option value="staging">staging</option>
          <option value="prod">prod</option>
        </select>
        <select value={filters.status} onChange={(e) => changeFilter('status', e.target.value)}>
          <option value="">All statuses</option>
          <option value="healthy">healthy</option>
          <option value="degraded">degraded</option>
          <option value="down">down</option>
        </select>
      </div>

      {loading ? (
        <p>Loading services...</p>
      ) : items.length === 0 ? (
        <p className="muted">No services found. Add your first service above.</p>
      ) : (
        <div className="table-wrap"><table>
          <thead>
            <tr><th>Name</th><th>Environment</th><th>Status</th><th>Repo</th><th>Actions</th></tr>
          </thead>
          <tbody>
            {items.map((s) => (
              <tr key={s._id}>
                <td>{s.name}</td>
                <td>{s.environment}</td>
                <td><span className={`badge ${s.status}`}>{s.status}</span></td>
                <td>{s.repoUrl ? <a href={s.repoUrl} target="_blank" rel="noreferrer">link</a> : '-'}</td>
                <td>
                  <button className="btn small" onClick={() => startEdit(s)}>Edit</button>{' '}
                  <button className="btn small red" onClick={() => remove(s._id)}>Delete</button>
                </td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}

      <div className="pager">
        <button className="btn small" disabled={page <= 1} onClick={() => setPage(page - 1)}>Prev</button>
        <span>Page {page} of {pages || 1}</span>
        <button className="btn small" disabled={page >= pages} onClick={() => setPage(page + 1)}>Next</button>
      </div>
    </div>
  );
}