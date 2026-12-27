import { Link, useNavigate } from 'react-router-dom';
import { api } from '../api/client';
import IncidentForm from '../components/IncidentForm';

export default function NewIncidentPage() {
  const navigate = useNavigate();

  async function handleSubmit(values) {
    const res = await api.createIncident(values);
    navigate(`/incidents/${res.data._id}`);
  }

  return (
    <div className="page page-narrow">
      <Link to="/incidents" className="back-link">
        ← All incidents
      </Link>
      <div className="page-header">
        <div>
          <h1>Report an incident</h1>
          <p className="muted">Give the team enough to start: what's broken, where, and how bad.</p>
        </div>
      </div>
      <div className="card">
        <IncidentForm submitLabel="Report incident" onSubmit={handleSubmit} onCancel={() => navigate(-1)} />
      </div>
    </div>
  );
}
