import { useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { supabase } from '../lib/supabase';

const AuthCallback = () => {
  const navigate = useNavigate();
  const { user } = useAuth();
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const errDesc = params.get('error_description') || params.get('error');
    if (errDesc) {
      setError(errDesc);
      const timer = setTimeout(() => navigate('/login', { replace: true }), 2500);
      return () => clearTimeout(timer);
    }

    if (!supabase) {
      navigate('/login', { replace: true });
      return;
    }

    const fallbackTimer = setTimeout(() => {
      navigate('/login', { replace: true });
    }, 8000);

    return () => clearTimeout(fallbackTimer);
  }, [navigate]);

  return (
    <div className="min-h-[70vh] flex items-center justify-center bg-slate-50 px-4">
      <div className="bg-white p-8 rounded-2xl shadow-sm border border-slate-100 text-center max-w-md w-full">
        {error ? (
          <p className="text-red-600 font-bold text-sm">{error}</p>
        ) : (
          <div className="flex flex-col items-center gap-4">
            <div className="animate-spin rounded-full h-10 w-10 border-t-2 border-b-2 border-primary"></div>
            <p className="text-slate-600 font-bold text-sm">Completing sign-in...</p>
          </div>
        )}
      </div>
    </div>
  );
};

export default AuthCallback;
