import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;
    // eslint-disable-next-line react-hooks/set-state-in-effect
    setLoading(true);
    setError('');

    api.get('/dashboard/summary', { signal: controller.signal })
      .then((res) => {
        if (active) setData(res.data.data);
      })
      .catch((err) => {
        if (active && err.code !== 'ERR_CANCELED') setError(errMsg(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });

    return () => {
      active = false;
      controller.abort();
    };
  }, [reload]);

  if (loading) return <p role="status">Loading dashboard...</p>;
  if (error) {
    return (
      <div>
        <p className="error" role="alert">{error}</p>
        <button className="btn" onClick={() => setReload((count) => count + 1)}>
          Retry
        </button>
      </div>
    );
  }

  return (
    <div>
      <h2>Dashboard</h2>
      <div className="cards">
        <div className="card"><h3>{data.totalServices}</h3><p>Services</p></div>
        <div className="card"><h3>{data.totalDeployments}</h3><p>Deployments</p></div>
        <div className="card"><h3>{data.successRate}%</h3><p>Success rate</p></div>
        <div className="card"><h3>{data.failedDeployments}</h3><p>Failed deployments</p></div>
      </div>

      <h3>Services by status</h3>
      <div className="cards">
        <div className="card ok"><h3>{data.servicesByStatus.healthy}</h3><p>Healthy</p></div>
        <div className="card warn"><h3>{data.servicesByStatus.degraded}</h3><p>Degraded</p></div>
        <div className="card bad"><h3>{data.servicesByStatus.down}</h3><p>Down</p></div>
      </div>

      <h3>Recent deployments</h3>
      {data.recentDeployments.length === 0 ? (
        <p className="muted">No deployments yet. Add one from the Deployments page.</p>
      ) : (
        <div className="table-wrap">
          <table>
            <caption className="sr-only">Recent deployment records</caption>
            <thead>
              <tr>
                <th scope="col">Service</th>
                <th scope="col">Version</th>
                <th scope="col">Status</th>
                <th scope="col">Date</th>
              </tr>
            </thead>
            <tbody>
              {data.recentDeployments.map((deployment) => (
                <tr key={deployment._id}>
                  <td>
                    {deployment.service
                      ? `${deployment.service.name} (${deployment.service.environment})`
                      : 'Deleted service'}
                  </td>
                  <td>{deployment.version}</td>
                  <td><span className={`badge ${deployment.status}`}>{deployment.status}</span></td>
                  <td>{new Date(deployment.createdAt).toLocaleString()}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </div>
  );
}
