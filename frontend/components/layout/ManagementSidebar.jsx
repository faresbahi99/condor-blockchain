import { useState } from 'react';
import Link from 'next/link';
import { useRouter } from 'next/router';
import { useAuth } from '../../context/AuthContext';

export default function ManagementSidebar() {
  const router = useRouter();
  const { logout } = useAuth();
  const [sidebarCollapsed, setSidebarCollapsed] = useState(false);

  const menuItems = [
    { name: 'Orders', path: '/management/orders', icon: '📦' },
    { name: 'Inventory', path: '/management/inventory', icon: '📦' },
    { name: 'Users', path: '/management/users', icon: '👥' },
    { name: 'Invoices', path: '/management/invoices', icon: '💰' },
    { name: 'Analytics', path: '/management/analytics', icon: '📈' },
    { name: 'Recalls', path: '/recall', icon: '⚠️' },
    { name: 'Settings', path: '/management/settings', icon: '⚙️' },
    { name: 'Profile', path: '/profile', icon: '👤' },
    { name: 'Home', path: '/', icon: '🏠' },
  ];

  return (
    <div className={`fixed left-0 top-0 h-full bg-white shadow-xl z-30 transition-all duration-300 ${sidebarCollapsed ? 'w-20' : 'w-64'}`}>
      <div className="flex flex-col h-full">
        <div className={`p-5 border-b border-gray-100 flex ${sidebarCollapsed ? 'justify-center' : 'justify-between'} items-center`}>
          {!sidebarCollapsed && <span className="font-bold text-gray-800 text-lg">Management Menu</span>}
          <button onClick={() => setSidebarCollapsed(!sidebarCollapsed)} className="p-2 rounded-lg hover:bg-gray-100 transition">
            <svg className={`w-5 h-5 text-gray-500 transition-transform ${sidebarCollapsed ? 'rotate-180' : ''}`} fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 19l-7-7 7-7m8 14l-7-7 7-7" />
            </svg>
          </button>
        </div>
        <nav className="flex-1 p-4 space-y-2">
          {menuItems.map((item) => (
            <Link
              key={item.path}
              href={item.path}
              className={`flex items-center gap-3 px-4 py-3 rounded-lg transition-colors ${
                router.pathname === item.path ? 'bg-blue-50 text-blue-700' : 'text-gray-600 hover:bg-gray-50 hover:text-gray-900'
              }`}
            >
              <span className="text-xl">{item.icon}</span>
              {!sidebarCollapsed && <span className="font-medium">{item.name}</span>}
            </Link>
            
          ))}
          <Link href="/management/blockchain" className="flex items-center gap-3 px-4 py-2 text-gray-700 hover:bg-blue-50 rounded-lg transition">
            <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M20 7l-8-4-8 4m16 0l-8 4m8-4v10l-8 4m0-10L4 7m8 4v10M4 7v10l8 4" />
            </svg>
            <span>Blockchain Explorer</span>
          </Link>
        </nav>
        <div className="p-4 border-t border-gray-100">
          <button
            onClick={() => logout()}
            className={`flex items-center gap-3 w-full px-4 py-3 rounded-lg text-red-600 hover:bg-red-50 transition ${sidebarCollapsed ? 'justify-center' : ''}`}
          >
            <span className="text-xl">🚪</span>
            {!sidebarCollapsed && <span className="font-medium">Logout</span>}
          </button>
        </div>
      </div>
    </div>
  );
}