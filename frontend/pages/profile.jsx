import { useState, useEffect } from 'react';
import ProtectedRoute from '../components/auth/ProtectedRoute';
import { useAuth } from '../context/AuthContext';
import api from '../lib/api';
import { toast } from 'react-hot-toast';
import DistributorSidebar from '../components/layout/DistributorSidebar';
import PosSidebar from '../components/layout/PosSidebar';
import ManagementSidebar from '../components/layout/ManagementSidebar';

export default function Profile() {
  const { user, updateUser, logout } = useAuth();
  const [loading, setLoading] = useState(false);
  const [name, setName] = useState('');
  const [phone, setPhone] = useState('');
  const [email, setEmail] = useState('');
  const [oldPassword, setOldPassword] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [isEditing, setIsEditing] = useState(false);
  const [showPasswordForm, setShowPasswordForm] = useState(false);

  const isDistributor = user?.role === 'DISTRIBUTOR';
  const isPOS = user?.role === 'POS';
  const isManagement = user?.role === 'MANAGEMENT';

  useEffect(() => {
    if (user) {
      setName(user.name || '');
      setPhone(user.phone || '');
      setEmail(user.email || '');
    }
  }, [user]);

  const handleUpdateProfile = async (e) => {
    e.preventDefault();
    setLoading(true);
    try {
      await api.put('/users/profile', { name, phone });
      toast.success('Profile updated successfully');
      updateUser({ name, phone });
      setIsEditing(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Update failed');
    } finally {
      setLoading(false);
    }
  };

  const handleChangePassword = async (e) => {
    e.preventDefault();
    if (newPassword !== confirmPassword) {
      toast.error('New passwords do not match');
      return;
    }
    if (newPassword.length < 6) {
      toast.error('Password must be at least 6 characters');
      return;
    }
    setLoading(true);
    try {
      await api.put('/users/change-password', { oldPassword, newPassword });
      toast.success('Password changed successfully');
      setOldPassword('');
      setNewPassword('');
      setConfirmPassword('');
      setShowPasswordForm(false);
    } catch (err) {
      toast.error(err.response?.data?.error || 'Failed to change password');
    } finally {
      setLoading(false);
    }
  };

  const getRoleIcon = () => {
    switch (user?.role) {
      case 'MANAGEMENT': return '👑';
      case 'DISTRIBUTOR': return '🏪';
      case 'FACTORY': return '🏭';
      case 'POS': return '🛒';
      default: return '👤';
    }
  };

  const getRoleColor = () => {
    switch (user?.role) {
      case 'MANAGEMENT': return 'from-purple-600 to-indigo-600';
      case 'DISTRIBUTOR': return 'from-blue-600 to-cyan-600';
      case 'FACTORY': return 'from-orange-600 to-red-600';
      case 'POS': return 'from-green-600 to-teal-600';
      default: return 'from-gray-600 to-gray-800';
    }
  };

  // إذا كان المستخدم موزعاً أو POS أو إدارة، استخدم التخطيط مع القائمة الجانبية
  if (isDistributor || isPOS || isManagement) {
    let SidebarComponent;
    if (isDistributor) SidebarComponent = DistributorSidebar;
    else if (isPOS) SidebarComponent = PosSidebar;
    else SidebarComponent = ManagementSidebar;

    return (
      <ProtectedRoute>
        <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex">
          <SidebarComponent />
          <div className="flex-1 ml-64">
            <div className="max-w-4xl mx-auto px-4 py-8 sm:px-6 lg:px-8">
              {/* Profile Header Card */}
              <div className={`bg-gradient-to-r ${getRoleColor()} rounded-2xl shadow-xl overflow-hidden mb-8`}>
                <div className="px-6 py-8 sm:px-10">
                  <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                    <div className="w-24 h-24 bg-white rounded-2xl flex items-center justify-center shadow-lg">
                      <span className="text-5xl">{getRoleIcon()}</span>
                    </div>
                    <div className="flex-1 text-center sm:text-left">
                      <h1 className="text-3xl font-bold text-white">{user?.name}</h1>
                      <p className="text-white/80 mt-1">{user?.email}</p>
                      <div className="inline-flex items-center mt-2 px-3 py-1 bg-white/20 rounded-full text-sm text-white">
                        {user?.role}
                      </div>
                    </div>
                    <button onClick={logout} className="bg-white/20 hover:bg-white/30 text-white px-5 py-2 rounded-lg transition flex items-center gap-2">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                      </svg>
                      Logout
                    </button>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
                {/* Profile Information Card */}
                <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                    <h2 className="text-xl font-semibold text-gray-800">Profile Information</h2>
                    {!isEditing && (
                      <button onClick={() => setIsEditing(true)} className="text-blue-600 hover:text-blue-800 transition flex items-center gap-1">
                        <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                        </svg>
                        Edit
                      </button>
                    )}
                  </div>
                  <div className="p-6">
                    {isEditing ? (
                      <form onSubmit={handleUpdateProfile} className="space-y-5">
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                          <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                          <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" />
                        </div>
                        <div>
                          <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                          <input type="email" value={email} disabled className="w-full border border-gray-200 rounded-lg px-4 py-2 bg-gray-50 text-gray-500 cursor-not-allowed" />
                          <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
                        </div>
                        <div className="flex justify-end gap-3 pt-2">
                          <button type="button" onClick={() => setIsEditing(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
                          <button type="submit" disabled={loading} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">{loading ? 'Saving...' : 'Save Changes'}</button>
                        </div>
                      </form>
                    ) : (
                      <div className="space-y-4">
                        <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                          <span className="text-gray-500">Full Name</span>
                          <span className="font-medium text-gray-800">{user?.name}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                          <span className="text-gray-500">Phone Number</span>
                          <span className="font-medium text-gray-800">{user?.phone || 'Not provided'}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                          <span className="text-gray-500">Email Address</span>
                          <span className="font-medium text-gray-800">{user?.email}</span>
                        </div>
                        <div className="flex flex-col sm:flex-row sm:justify-between py-2">
                          <span className="text-gray-500">Role</span>
                          <span className="font-medium text-gray-800">{user?.role}</span>
                        </div>
                      </div>
                    )}
                  </div>
                </div>

                {/* Role-Specific Information Card */}
                <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                  <div className="px-6 py-5 border-b border-gray-100">
                    <h2 className="text-xl font-semibold text-gray-800">Role Details</h2>
                  </div>
                  <div className="p-6 space-y-4">
                    {user?.role === 'DISTRIBUTOR' && (
                      <>
                        <div>
                          <label className="text-sm text-gray-500">Distributor ID</label>
                          <p className="font-mono text-gray-800">{user.distributorId || 'N/A'}</p>
                        </div>
                        <div>
                          <label className="text-sm text-gray-500">Company Name</label>
                          <p className="text-gray-800">{user.companyName || 'Not provided'}</p>
                        </div>
                      </>
                    )}
                    {user?.role === 'POS' && (
                      <>
                        <div>
                          <label className="text-sm text-gray-500">POS ID</label>
                          <p className="font-mono text-gray-800">{user.posId || 'N/A'}</p>
                        </div>
                        <div>
                          <label className="text-sm text-gray-500">Assigned Distributor</label>
                          <p className="text-gray-800">{user.assignedDistributorId || 'Not assigned'}</p>
                        </div>
                        <div>
                          <label className="text-sm text-gray-500">Location</label>
                          <p className="text-gray-800">{user.location || 'Not provided'}</p>
                        </div>
                      </>
                    )}
                    {user?.role === 'FACTORY' && (
                      <div>
                        <label className="text-sm text-gray-500">Factory Line</label>
                        <p className="text-gray-800">{user.factoryLine || 'N/A'}</p>
                      </div>
                    )}
                    {user?.role === 'MANAGEMENT' && (
                      <div className="text-center py-4">
                        <p className="text-gray-500">Full administrative access</p>
                      </div>
                    )}
                  </div>
                </div>
              </div>

              {/* Change Password Card */}
              <div className="mt-8 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
                <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                  <h2 className="text-xl font-semibold text-gray-800">Security</h2>
                  {!showPasswordForm && (
                    <button onClick={() => setShowPasswordForm(true)} className="text-blue-600 hover:text-blue-800 transition flex items-center gap-1">
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                      </svg>
                      Change Password
                    </button>
                  )}
                </div>
                <div className="p-6">
                  {showPasswordForm ? (
                    <form onSubmit={handleChangePassword} className="space-y-5 max-w-md">
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                        <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                        <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2" required />
                      </div>
                      <div>
                        <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                        <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2" required />
                      </div>
                      <div className="flex justify-end gap-3 pt-2">
                        <button type="button" onClick={() => { setShowPasswordForm(false); setOldPassword(''); setNewPassword(''); setConfirmPassword(''); }} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
                        <button type="submit" disabled={loading} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">{loading ? 'Changing...' : 'Change Password'}</button>
                      </div>
                    </form>
                  ) : (
                    <p className="text-gray-500">Manage your password to keep your account secure.</p>
                  )}
                </div>
              </div>
            </div>
          </div>
        </div>
      </ProtectedRoute>
    );
  }
  // للمستخدمين الآخرين (غير الموزع وغير POS)، استخدم التخطيط الأصلي بدون القائمة الجانبية
  return (
    <ProtectedRoute>
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 py-12 px-4 sm:px-6 lg:px-8">
        <div className="max-w-4xl mx-auto">
          {/* Profile Header Card */}
          <div className={`bg-gradient-to-r ${getRoleColor()} rounded-2xl shadow-xl overflow-hidden mb-8`}>
            <div className="px-6 py-8 sm:px-10">
              <div className="flex flex-col sm:flex-row items-center sm:items-start gap-6">
                <div className="w-24 h-24 bg-white rounded-2xl flex items-center justify-center shadow-lg">
                  <span className="text-5xl">{getRoleIcon()}</span>
                </div>
                <div className="flex-1 text-center sm:text-left">
                  <h1 className="text-3xl font-bold text-white">{user?.name}</h1>
                  <p className="text-white/80 mt-1">{user?.email}</p>
                  <div className="inline-flex items-center mt-2 px-3 py-1 bg-white/20 rounded-full text-sm text-white">
                    {user?.role}
                  </div>
                </div>
                <button onClick={logout} className="bg-white/20 hover:bg-white/30 text-white px-5 py-2 rounded-lg transition flex items-center gap-2">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 16l4-4m0 0l-4-4m4 4H7m6 4v1a3 3 0 01-3 3H6a3 3 0 01-3-3V7a3 3 0 013-3h4a3 3 0 013 3v1" />
                  </svg>
                  Logout
                </button>
              </div>
            </div>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-3 gap-8">
            {/* Profile Information Card */}
            <div className="lg:col-span-2 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
                <h2 className="text-xl font-semibold text-gray-800">Profile Information</h2>
                {!isEditing && (
                  <button onClick={() => setIsEditing(true)} className="text-blue-600 hover:text-blue-800 transition flex items-center gap-1">
                    <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M11 5H6a2 2 0 00-2 2v11a2 2 0 002 2h11a2 2 0 002-2v-5m-1.414-9.414a2 2 0 112.828 2.828L11.828 15H9v-2.828l8.586-8.586z" />
                    </svg>
                    Edit
                  </button>
                )}
              </div>
              <div className="p-6">
                {isEditing ? (
                  <form onSubmit={handleUpdateProfile} className="space-y-5">
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Full Name</label>
                      <input type="text" value={name} onChange={(e) => setName(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Phone Number</label>
                      <input type="tel" value={phone} onChange={(e) => setPhone(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" />
                    </div>
                    <div>
                      <label className="block text-sm font-medium text-gray-700 mb-1">Email Address</label>
                      <input type="email" value={email} disabled className="w-full border border-gray-200 rounded-lg px-4 py-2 bg-gray-50 text-gray-500 cursor-not-allowed" />
                      <p className="text-xs text-gray-400 mt-1">Email cannot be changed</p>
                    </div>
                    <div className="flex justify-end gap-3 pt-2">
                      <button type="button" onClick={() => setIsEditing(false)} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
                      <button type="submit" disabled={loading} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">{loading ? 'Saving...' : 'Save Changes'}</button>
                    </div>
                  </form>
                ) : (
                  <div className="space-y-4">
                    <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                      <span className="text-gray-500">Full Name</span>
                      <span className="font-medium text-gray-800">{user?.name}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                      <span className="text-gray-500">Phone Number</span>
                      <span className="font-medium text-gray-800">{user?.phone || 'Not provided'}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between py-2 border-b border-gray-100">
                      <span className="text-gray-500">Email Address</span>
                      <span className="font-medium text-gray-800">{user?.email}</span>
                    </div>
                    <div className="flex flex-col sm:flex-row sm:justify-between py-2">
                      <span className="text-gray-500">Role</span>
                      <span className="font-medium text-gray-800">{user?.role}</span>
                    </div>
                  </div>
                )}
              </div>
            </div>

            {/* Role-Specific Information Card */}
            <div className="bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
              <div className="px-6 py-5 border-b border-gray-100">
                <h2 className="text-xl font-semibold text-gray-800">Role Details</h2>
              </div>
              <div className="p-6 space-y-4">
                {user?.role === 'DISTRIBUTOR' && (
                  <>
                    <div>
                      <label className="text-sm text-gray-500">Distributor ID</label>
                      <p className="font-mono text-gray-800">{user.distributorId || 'N/A'}</p>
                    </div>
                    <div>
                      <label className="text-sm text-gray-500">Company Name</label>
                      <p className="text-gray-800">{user.companyName || 'Not provided'}</p>
                    </div>
                  </>
                )}
                {user?.role === 'POS' && (
                  <>
                    <div>
                      <label className="text-sm text-gray-500">POS ID</label>
                      <p className="font-mono text-gray-800">{user.posId || 'N/A'}</p>
                    </div>
                    <div>
                      <label className="text-sm text-gray-500">Assigned Distributor</label>
                      <p className="text-gray-800">{user.assignedDistributorId || 'Not assigned'}</p>
                    </div>
                    <div>
                      <label className="text-sm text-gray-500">Location</label>
                      <p className="text-gray-800">{user.location || 'Not provided'}</p>
                    </div>
                  </>
                )}
                {user?.role === 'FACTORY' && (
                  <div>
                    <label className="text-sm text-gray-500">Factory Line</label>
                    <p className="text-gray-800">{user.factoryLine || 'N/A'}</p>
                  </div>
                )}
                {user?.role === 'MANAGEMENT' && (
                  <div className="text-center py-4">
                    <p className="text-gray-500">Full administrative access</p>
                  </div>
                )}
              </div>
            </div>
          </div>

          {/* Change Password Card */}
          <div className="mt-8 bg-white rounded-2xl shadow-sm border border-gray-100 overflow-hidden">
            <div className="px-6 py-5 border-b border-gray-100 flex justify-between items-center">
              <h2 className="text-xl font-semibold text-gray-800">Security</h2>
              {!showPasswordForm && (
                <button onClick={() => setShowPasswordForm(true)} className="text-blue-600 hover:text-blue-800 transition flex items-center gap-1">
                  <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 7a2 2 0 012 2m4 0a6 6 0 01-7.743 5.743L11 17H9v2H7v2H4a1 1 0 01-1-1v-2.586a1 1 0 01.293-.707l5.964-5.964A6 6 0 1121 9z" />
                  </svg>
                  Change Password
                </button>
              )}
            </div>
            <div className="p-6">
              {showPasswordForm ? (
                <form onSubmit={handleChangePassword} className="space-y-5 max-w-md">
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Current Password</label>
                    <input type="password" value={oldPassword} onChange={(e) => setOldPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2 focus:ring-2 focus:ring-blue-500" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">New Password</label>
                    <input type="password" value={newPassword} onChange={(e) => setNewPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2" required />
                  </div>
                  <div>
                    <label className="block text-sm font-medium text-gray-700 mb-1">Confirm New Password</label>
                    <input type="password" value={confirmPassword} onChange={(e) => setConfirmPassword(e.target.value)} className="w-full border border-gray-300 rounded-lg px-4 py-2" required />
                  </div>
                  <div className="flex justify-end gap-3 pt-2">
                    <button type="button" onClick={() => { setShowPasswordForm(false); setOldPassword(''); setNewPassword(''); setConfirmPassword(''); }} className="border border-gray-300 px-4 py-2 rounded-lg hover:bg-gray-50">Cancel</button>
                    <button type="submit" disabled={loading} className="bg-blue-600 text-white px-5 py-2 rounded-lg hover:bg-blue-700 disabled:opacity-50">{loading ? 'Changing...' : 'Change Password'}</button>
                  </div>
                </form>
              ) : (
                <p className="text-gray-500">Manage your password to keep your account secure.</p>
              )}
            </div>
          </div>
        </div>
      </div>
    </ProtectedRoute>
  );
}