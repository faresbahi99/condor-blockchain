// frontend/pages/unauthorized.jsx
import Link from 'next/link';

export default function Unauthorized() {
  return (
    <div className="min-h-screen flex items-center justify-center bg-gray-50">
      <div className="text-center">
        <h1 className="text-6xl font-bold text-red-600">403</h1>
        <p className="text-xl mt-4">Access Denied</p>
        <p className="text-gray-500 mt-2">You don't have permission to view this page.</p>
        <Link href="/" className="mt-6 inline-block bg-gray-900 text-white px-6 py-2 rounded-lg">Go Home</Link>
      </div>
    </div>
  );
}