import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <main className="page">
      <div className="card">
        <h1>Page not found</h1>
        <p>That URL does not exist. Go back to the home page.</p>
        <Link className="btn" to="/">
          Home
        </Link>
      </div>
    </main>
  );
}
