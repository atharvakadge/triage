import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <div className="auth-page">
      <div className="auth-card center">
        <p className="eyebrow mono">404</p>
        <h1>Page not found</h1>
        <p className="muted">The page you're looking for doesn't exist.</p>
        <Link to="/" className="btn btn-primary">
          Go to the dashboard
        </Link>
      </div>
    </div>
  );
}
