import { Link } from 'react-router-dom';

export default function NotFoundPage() {
  return (
    <>
      <h1 className="text-3xl font-semibold tracking-tight">Page not found</h1>
      <Link to="/" className="mt-5 inline-block font-medium text-indigo-700 hover:underline">
        Back to overview
      </Link>
    </>
  );
}
