import { useEffect, useState } from 'react';
import api, { errMsg } from '../api';

export default function Dashboard() {
  const [data, setData] = useState(null);
  const [error, setError] = useState('');
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    api
      .get('/dashboard/summary')
      .then((res) => setData(res.data.data))
      .catch((err) => setError(errMsg(err)))
      .finally(() => setLoading(false));
  }, []);

  if (loading) return <p>Loading dashboard...</p>;
  if (error) return <p className="error">{error}</p>;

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
        <div className="table-wrap"><table>
          <thead>
            <tr><th>Service</th><th>Version</th><th>Status</th><th>Date</th></tr>
          </thead>
          <tbody>
            {data.recentDeployments.map((d) => (
              <tr key={d._id}>
                <td>{d.service ? `${d.service.name} (${d.service.environment})` : 'Deleted service'}</td>
                <td>{d.version}</td>
                <td><span className={`badge ${d.status}`}>{d.status}</span></td>
                <td>{new Date(d.createdAt).toLocaleString()}</td>
              </tr>
            ))}
          </tbody>
        </table></div>
      )}
    </div>
  );
}