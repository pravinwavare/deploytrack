import { useEffect, useState, useCallback } from 'react';
import api, { errMsg } from '../api';

const empty = { service: '', version: '', status: 'success', notes: '' };

export default function Deployments() {
  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(empty);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState('');

  useEffect(() => {
    api
      .get('/services', { params: { limit: 50 } })
      .then((res) => setServices(res.data.data))
      .catch((err) => setError(errMsg(err)));
  }, []);

  const load = useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const { data } = await api.get('/deployments', {
        params: { status: statusFilter, page, limit: 5 },
      });
      setItems(data.data);
      setPages(data.pages);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setLoading(false);
    }
  }, [statusFilter, page]);

  useEffect(() => {
    // eslint-disable-next-line react-hooks/set-state-in-effect
    load();
  }, [load]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/deployments', form);
      setForm(empty);
      setPage(1);
      await load();
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (!window.confirm('Delete this deployment record?')) return;
    try {
      await api.delete(`/deployments/${id}`);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else load();
    } catch (err) {
      setError(errMsg(err));
    }
  };

  return (
    <div>
      <h2>Deployments</h2>
      {error && <p className="error">{error}</p>}

      {services.length === 0 ? (
        <p className="muted">Add a service first, then you can log deployments.</p>
      ) : (
        <form className="row" onSubmit={submit}>
          <select
            value={form.service}
            onChange={(e) => setForm({ ...form, service: e.target.value })}
            required
          >
            <option value="">Select service</option>
            {services.map((s) => (
              <option key={s._id} value={s._id}>
                {s.name} ({s.environment})
              </option>
            ))}
          </select>
          <input
            placeholder="Version (e.g. v1.2.0)"
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            required
          />
          <select
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="success">success</option>
            <option value="failed">failed</option>
            <option value="rolled-back">rolled-back</option>
          </select>
          <input
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button className="btn" disabled={saving}>Log deployment</button>
        </form>
      )}

      <div className="row">
        <select
          value={statusFilter}
          onChange={(e) => { setStatusFilter(e.target.value); setPage(1); }}
        >
          <option value="">All statuses</option>
          <option value="success">success</option>
          <option value="failed">failed</option>
          <option value="rolled-back">rolled-back</option>
        </select>
      </div>

      {loading ? (
        <p>Loading deployments...</p>
      ) : items.length === 0 ? (
        <p className="muted">No deployments found.</p>
      ) : (
        <div className="table-wrap"><table>
          <thead>
            <tr><th>Service</th><th>Version</th><th>Status</th><th>Notes</th><th>Date</th><th></th></tr>
          </thead>
          <tbody>
            {items.map((d) => (
              <tr key={d._id}>
                <td>{d.service ? `${d.service.name} (${d.service.environment})` : 'Deleted service'}</td>
                <td>{d.version}</td>
                <td><span className={`badge ${d.status}`}>{d.status}</span></td>
                <td>{d.notes || '-'}</td>
                <td>{new Date(d.createdAt).toLocaleString()}</td>
                <td><button className="btn small red" onClick={() => remove(d._id)}>Delete</button></td>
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