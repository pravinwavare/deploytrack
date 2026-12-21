import { useEffect, useRef, useState } from 'react';
import api, { errMsg } from '../api';

const empty = { service: '', version: '', status: 'success', notes: '' };

export default function Deployments() {
  const [items, setItems] = useState([]);
  const [services, setServices] = useState([]);
  const [form, setForm] = useState(empty);
  const [statusFilter, setStatusFilter] = useState('');
  const [page, setPage] = useState(1);
  const [pages, setPages] = useState(1);
  const [reload, setReload] = useState(0);
  const [serviceReload, setServiceReload] = useState(0);
  const [loading, setLoading] = useState(true);
  const [servicesLoading, setServicesLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [deletingIds, setDeletingIds] = useState(() => new Set());
  const deletingRef = useRef(new Set());
  const [error, setError] = useState('');
  const [servicesError, setServicesError] = useState('');
  const [loadError, setLoadError] = useState('');

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setServicesLoading(true);
    setServicesError('');

    const loadServices = async () => {
      const firstPage = await api.get('/services', {
        params: { page: 1, limit: 50 },
        signal: controller.signal,
      });
      const allServices = firstPage.data.data;
      const totalPages = firstPage.data.pages || 1;
      for (let currentPage = 2; currentPage <= totalPages; currentPage += 1) {
        const { data } = await api.get('/services', {
          params: { page: currentPage, limit: 50 },
          signal: controller.signal,
        });
        allServices.push(...data.data);
      }
      if (active) setServices(allServices);
    };

    loadServices()
      .catch((err) => {
        if (active && err.code !== 'ERR_CANCELED') setServicesError(errMsg(err));
      })
      .finally(() => {
        if (active) setServicesLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [serviceReload]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setLoadError('');

    api.get('/deployments', {
      params: { status: statusFilter, page, limit: 5 },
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
  }, [statusFilter, page, reload]);

  const submit = async (e) => {
    e.preventDefault();
    setSaving(true);
    setError('');
    try {
      await api.post('/deployments', form);
      setForm(empty);
      setPage(1);
      setReload((count) => count + 1);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setSaving(false);
    }
  };

  const remove = async (id) => {
    if (deletingRef.current.has(id)) return;
    if (!window.confirm('Delete this deployment record?')) return;
    deletingRef.current.add(id);
    setDeletingIds(new Set(deletingRef.current));
    try {
      await api.delete(`/deployments/${id}`);
      if (items.length === 1 && page > 1) setPage(page - 1);
      else setReload((count) => count + 1);
    } catch (err) {
      setError(errMsg(err));
    } finally {
      deletingRef.current.delete(id);
      setDeletingIds(new Set(deletingRef.current));
    }
  };

  return (
    <div>
      <h2>Deployments</h2>
      {error && <p className="error" role="alert">{error}</p>}

      {servicesLoading ? (
        <p role="status">Loading services...</p>
      ) : servicesError ? (
        <div>
          <p className="error" role="alert">Could not load services: {servicesError}</p>
          <button className="btn" onClick={() => setServiceReload((count) => count + 1)}>
            Retry loading services
          </button>
        </div>
      ) : services.length === 0 ? (
        <p className="muted">Add a service first, then you can log deployments.</p>
      ) : (
        <form className="row" onSubmit={submit}>
          <select
            aria-label="Deployment service"
            value={form.service}
            onChange={(e) => setForm({ ...form, service: e.target.value })}
            required
          >
            <option value="">Select service</option>
            {services.map((service) => (
              <option key={service._id} value={service._id}>
                {service.name} ({service.environment})
              </option>
            ))}
          </select>
          <input
            aria-label="Deployment version"
            placeholder="Version (e.g. v1.2.0)"
            value={form.version}
            onChange={(e) => setForm({ ...form, version: e.target.value })}
            required
          />
          <select
            aria-label="Deployment status"
            value={form.status}
            onChange={(e) => setForm({ ...form, status: e.target.value })}
          >
            <option value="success">success</option>
            <option value="failed">failed</option>
            <option value="rolled-back">rolled-back</option>
          </select>
          <input
            aria-label="Deployment notes"
            placeholder="Notes (optional)"
            value={form.notes}
            onChange={(e) => setForm({ ...form, notes: e.target.value })}
          />
          <button className="btn" disabled={saving}>
            {saving ? 'Saving...' : 'Log deployment'}
          </button>
        </form>
      )}

      <div className="row">
        <select
          aria-label="Filter deployments by status"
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
        <p role="status">Loading deployments...</p>
      ) : loadError ? (
        <div>
          <p className="error" role="alert">Could not load deployments: {loadError}</p>
          <button className="btn" onClick={() => setReload((count) => count + 1)}>Retry</button>
        </div>
      ) : items.length === 0 ? (
        <p className="muted">No deployments found.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Deployment records and available actions</caption>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Version</th>
                <th scope="col">Status</th>
                <th scope="col">Notes</th>
                <th scope="col">Date</th>
                <th scope="col">Actions</th>
              </tr>
            </thead>
            <tbody>
              {items.map((deployment) => (
                <tr key={deployment._id}>
                  <td>
                    {deployment.service
                      ? `${deployment.service.name} (${deployment.service.environment})`
                      : 'Deleted service'}
                  </td>
                  <td>{deployment.version}</td>
                  <td><span className={`badge ${deployment.status}`}>{deployment.status}</span></td>
                  <td>{deployment.notes || '-'}</td>
                  <td>{new Date(deployment.createdAt).toLocaleString()}</td>
                  <td>
                    <button
                      className="btn small red"
                      onClick={() => remove(deployment._id)}
                      disabled={deletingIds.has(deployment._id)}
                      aria-label={`Delete deployment ${deployment.version}`}
                    >
                      {deletingIds.has(deployment._id) ? 'Deleting...' : 'Delete'}
                    </button>
                  </td>
                </tr>
              ))}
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
