import { useAuth } from '../../context/AuthContext';
import DistributorSidebar from './DistributorSidebar';
import PosSidebar from './PosSidebar';
import ManagementSidebar from './ManagementSidebar';

export default function DashboardLayout({ children }) {
  const { user } = useAuth();
  
  const isDistributor = user?.role === 'DISTRIBUTOR';
  const isPOS = user?.role === 'POS';
  const isManagement = user?.role === 'MANAGEMENT';
  
  if (isDistributor || isPOS || isManagement) {
    let SidebarComponent;
    if (isDistributor) SidebarComponent = DistributorSidebar;
    else if (isPOS) SidebarComponent = PosSidebar;
    else SidebarComponent = ManagementSidebar;

    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
        <SidebarComponent />
        <div className="flex-1 ml-64">
          {children}
        </div>
      </div>
    );
  }

  // للمستخدمين الآخرين
  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
      {children}
    </div>
  );
}
