import ProtectedRoute from '../../components/auth/ProtectedRoute';
import DistributorSidebar from '../../components/layout/DistributorSidebar';

export default function DistributorSettings() {
  return (
    <ProtectedRoute allowedRoles={['DISTRIBUTOR']}>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <DistributorSidebar />
        <div className="flex-1 ml-64">
          <div className="max-w-7xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
            <h1 className="text-3xl font-bold text-gray-900 mb-4">Settings</h1>
            <div className="bg-white rounded-2xl shadow-sm p-6 border border-gray-100">
              <p className="text-gray-500">Settings page is under construction.</p>
              <p className="text-gray-400 text-sm mt-2">Here you can configure distributor preferences, notifications, etc.</p>
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}