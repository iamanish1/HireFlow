import { FileQuestion, ShieldAlert } from 'lucide-react';
import { Link } from 'react-router-dom';
import { buttonClass, EmptyState } from '../components/ui.jsx';

export default function NotFoundPage() {
  return <div className="surface"><EmptyState title="Page not found" icon={FileQuestion}
    description="The address doesn’t match a page in this workspace."
    action={<Link className={buttonClass('primary')} to="/dashboard">Back to dashboard</Link>} /></div>;
}
export function UnauthorizedPage() {
  return <div className="surface"><EmptyState title="Access restricted" icon={ShieldAlert}
    description="This page requires a recruiter account."
    action={<Link className={buttonClass('primary')} to="/dashboard">Back to dashboard</Link>} /></div>;
}
