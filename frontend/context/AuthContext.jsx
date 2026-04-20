// frontend/context/AuthContext.jsx
import { createContext, useContext, useState, useEffect } from 'react';
import { toast } from 'react-hot-toast';
import api from '../lib/api';

const AuthContext = createContext({});

export const useAuth = () => useContext(AuthContext);

export const AuthProvider = ({ children }) => {
  const [user, setUser] = useState(null);
  const [loading, setLoading] = useState(true);

  // Load user on mount
  useEffect(() => {
    const loadUser = async () => {
      try {
        const token = localStorage.getItem('token');
        const userData = localStorage.getItem('user');
        
        if (token && userData) {
          const parsedUser = JSON.parse(userData);
          setUser(parsedUser);
          api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
          console.log('✅ User loaded from storage:', parsedUser.email);
          
          // ✅ جلب أحدث بيانات المستخدم من الخادم (بما فيها phone)
          try {
            const response = await api.get('/users/me');
            const freshUser = response.data;
            // دمج البيانات الجديدة مع القديمة (تحديث phone ونفس الباقي)
            const updatedUser = { ...parsedUser, ...freshUser };
            setUser(updatedUser);
            localStorage.setItem('user', JSON.stringify(updatedUser));
            console.log('🔄 User data refreshed from server:', updatedUser.email, 'Phone:', updatedUser.phone);
          } catch (refreshErr) {
            console.warn('Could not refresh user data:', refreshErr);
          }
        }
      } catch (error) {
        console.error('Failed to load user:', error);
      } finally {
        setLoading(false);
      }
    };
    
    loadUser();
  }, []);

  // Update user data (after profile edit)
  const updateUser = (updatedData) => {
    const newUser = { ...user, ...updatedData };
    setUser(newUser);
    localStorage.setItem('user', JSON.stringify(newUser));
    console.log('🔄 User updated:', newUser.email);
  };

  // Login function
  const login = async (email, password) => {
    console.log('🔐 Attempting login for:', email);
    
    try {
      const response = await api.post('/auth/login', { email, password });
      const { token, user: userData } = response.data;
      
      if (!token || !userData) {
        throw new Error('Invalid server response');
      }
      
      console.log('✅ Login successful for:', userData.email, 'Role:', userData.role);
      
      localStorage.setItem('token', token);
      localStorage.setItem('user', JSON.stringify(userData));
      
      api.defaults.headers.common['Authorization'] = `Bearer ${token}`;
      setUser(userData);
      
      toast.success(`Welcome back, ${userData.name}!`);
      
      // Redirect based on role
      const role = userData.role;
      switch (role) {
        case 'MANAGEMENT':
          window.location.href = '/dashboard';
          break;
        case 'DISTRIBUTOR':
          window.location.href = '/distributor';
          break;
        case 'FACTORY':
          window.location.href = '/factory';
          break;
        case 'POS':
          window.location.href = '/pos';
          break;
        default:
          window.location.href = '/';
      }
      
      return userData;
    } catch (error) {
      console.error('❌ Login error:', error.response?.data || error.message);
      const errorMsg = error.response?.data?.error || error.response?.data?.message || 'Login failed. Please check your credentials.';
      toast.error(errorMsg);
      throw error;
    }
  };

  // Register function
  const register = async (userData) => {
    console.log('📝 Attempting registration for:', userData.email);
    
    try {
      const response = await api.post('/auth/register', userData);
      
      if (response.data.success) {
        console.log('✅ Registration successful for:', userData.email);
        toast.success('Account created successfully! Please login.');
        
        setTimeout(() => {
          window.location.href = '/login';
        }, 1500);
      }
      
      return response.data;
    } catch (error) {
      console.error('❌ Registration error:', error.response?.data || error.message);
      const errorMsg = error.response?.data?.error || error.response?.data?.message || 'Registration failed';
      toast.error(errorMsg);
      throw error;
    }
  };

  // Logout function
  const logout = () => {
    console.log('🔓 Logging out user:', user?.email);
    localStorage.removeItem('token');
    localStorage.removeItem('user');
    delete api.defaults.headers.common['Authorization'];
    setUser(null);
    window.location.href = '/login';
    toast.success('Logged out successfully');
  };

  return (
    <AuthContext.Provider value={{ user, loading, login, register, logout, setUser, updateUser }}>
      {children}
    </AuthContext.Provider>
  );
};