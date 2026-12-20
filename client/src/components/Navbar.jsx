import { NavLink, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';

export default function Navbar() {
  const { user, logout } = useAuth();
  const navigate = useNavigate();

  const handleLogout = () => {
    logout();
    navigate('/login');
  };

  return (
    <nav className="navbar">
      <strong>DeployTrack</strong>
      <div className="links">
        <NavLink to="/">Dashboard</NavLink>
        <NavLink to="/services">Services</NavLink>
        <NavLink to="/deployments">Deployments</NavLink>
      </div>
      <div>
        <span className="muted">{user?.name}</span>{' '}
        <button className="btn small" onClick={handleLogout}>Logout</button>
      </div>
    </nav>
  );
}