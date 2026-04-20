import { useState, useEffect } from 'react';
import { useRouter } from 'next/router';
import api from '../lib/api';
import { toast } from 'react-hot-toast';
import Link from 'next/link';

export default function PendingPage() {
  const router = useRouter();
  const [email, setEmail] = useState('');
  const [status, setStatus] = useState(null);
  const [rejectionReason, setRejectionReason] = useState('');
  const [loading, setLoading] = useState(true);
  const [timer, setTimer] = useState(5);
  const [redirectMessage, setRedirectMessage] = useState('');

  useEffect(() => {
    const storedEmail = localStorage.getItem('pendingEmail');
    if (!storedEmail) {
      router.push('/request-account');
      return;
    }
    setEmail(storedEmail);
    checkStatus(storedEmail);
    const interval = setInterval(() => checkStatus(storedEmail), 5000);
    return () => clearInterval(interval);
  }, []);

  const checkStatus = async (email) => {
    try {
      const res = await api.post('/auth/check-request-status', { email });
      if (res.data.exists) {
        const newStatus = res.data.status;
        setStatus(newStatus);
        if (newStatus === 'REJECTED') {
          setRejectionReason(res.data.rejectionReason || 'No reason provided');
          setRedirectMessage('Your request has been rejected. Redirecting to home page...');
          startRedirectTimer('/');
        } else if (newStatus === 'APPROVED') {
          setRedirectMessage('Your account has been approved! Redirecting to login page...');
          startRedirectTimer('/login');
        }
      } else {
        localStorage.removeItem('pendingEmail');
        router.push('/request-account');
      }
    } catch (err) {
      console.error(err);
    } finally {
      setLoading(false);
    }
  };

  const startRedirectTimer = (destination) => {
    let countdown = 5;
    const timerInterval = setInterval(() => {
      countdown--;
      setTimer(countdown);
      if (countdown <= 0) {
        clearInterval(timerInterval);
        localStorage.removeItem('pendingEmail');
        router.push(destination);
      }
    }, 1000);
  };

  if (loading) {
    return (
      <div className="min-h-screen flex items-center justify-center">
        <div className="animate-spin rounded-full h-12 w-12 border-b-2 border-gray-900"></div>
      </div>
    );
  }

  if (redirectMessage) {
    return (
      <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
        <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
          <div className={`w-20 h-20 rounded-full flex items-center justify-center mx-auto mb-4 ${
            status === 'APPROVED' ? 'bg-green-100' : 'bg-red-100'
          }`}>
            {status === 'APPROVED' ? (
              <svg className="w-10 h-10 text-green-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M5 13l4 4L19 7" />
              </svg>
            ) : (
              <svg className="w-10 h-10 text-red-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            )}
          </div>
          <h1 className="text-2xl font-bold mb-2">
            {status === 'APPROVED' ? 'Account Approved!' : 'Request Rejected'}
          </h1>
          <p className="text-gray-600 mb-4">{redirectMessage}</p>
          {status === 'REJECTED' && rejectionReason && (
            <div className="bg-red-50 p-3 rounded-lg mb-4 text-sm text-red-700">
              Reason: {rejectionReason}
            </div>
          )}
          <p className="text-sm text-gray-500">Redirecting in <strong>{timer}</strong> seconds...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-gradient-to-br from-gray-50 to-gray-100 flex items-center justify-center p-4">
      <div className="max-w-md w-full bg-white rounded-2xl shadow-xl p-8 text-center">
        <div className="w-20 h-20 bg-yellow-100 rounded-full flex items-center justify-center mx-auto mb-4">
          <svg className="w-10 h-10 text-yellow-600" fill="none" stroke="currentColor" viewBox="0 0 24 24">
            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
          </svg>
        </div>
        <h1 className="text-2xl font-bold mb-2">Request Pending</h1>
        <p className="text-gray-600 mb-4">
          Your account request for <strong>{email}</strong> is pending approval.
          You will be notified here once a decision is made.
        </p>
        <div className="bg-gray-50 p-4 rounded-lg mb-4">
          <p className="text-sm text-gray-500">Status: <span className="font-semibold text-yellow-600">Pending Approval</span></p>
          <p className="text-xs text-gray-400 mt-2">This page will automatically refresh. You can close it and return later.</p>
        </div>
        <button onClick={() => checkStatus(email)} className="mt-2 bg-gray-900 text-white px-4 py-2 rounded-lg hover:bg-gray-800 transition">
          Refresh Status
        </button>
      </div>
    </div>
  );
}