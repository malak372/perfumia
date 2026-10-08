import { Link } from 'react-router-dom';
import { Button } from '../components/ui/Button';

export function NotFoundPage() {
  return <div className="not-found"><span>404</span><h1>Page not found</h1><p>The admin page you requested does not exist.</p><Link to="/admin"><Button>Back to dashboard</Button></Link></div>;
}
