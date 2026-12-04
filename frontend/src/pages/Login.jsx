import { useState } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { LogIn, User, Lock, ArrowRight, ShieldCheck } from 'lucide-react';
import { motion } from 'framer-motion';
import GoogleAuthButton from '../components/GoogleAuthButton';
import { supabase } from '../lib/supabase';

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [resetMode, setResetMode] = useState(false);
  const [resetEmail, setResetEmail] = useState('');
  const [resetMessage, setResetMessage] = useState('');
  const { login } = useAuth();
  const navigate = useNavigate();

  const handleForgotPassword = async (e) => {
    e.preventDefault();
    setError('');
    setResetMessage('');
    if (!supabase) {
      setError('Supabase is not configured.');
      return;
    }
    const { error: resetError } = await supabase.auth.resetPasswordForEmail(resetEmail, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetError) {
      setError(resetError.message);
      return;
    }
    setResetMessage('Password reset link sent! Check your email inbox.');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'The credentials you entered do not match our records.');
    }
  };

  return (
    <div className="min-h-[85vh] py-10 sm:py-16 flex items-center justify-center bg-slate-50 relative overflow-hidden">
      {/* Background Decor */}
      <div className="hidden sm:block absolute top-0 right-0 w-[600px] h-[600px] bg-primary/5 rounded-full blur-[120px] -mr-60 -mt-60"></div>
      <div className="hidden sm:block absolute bottom-0 left-0 w-[400px] h-[400px] bg-primary/5 rounded-full blur-[100px] -ml-40 -mb-40"></div>
      
      <motion.div 
        initial={{ opacity: 0, scale: 0.95 }}
        animate={{ opacity: 1, scale: 1 }}
        className="max-w-xl w-full mx-3 sm:mx-4 z-10"
      >
        <div className="bg-white rounded-2xl sm:rounded-[3rem] shadow-premium p-6 sm:p-10 md:p-16 border border-slate-100 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>
          
          <div className="text-center mb-8 sm:mb-12">
            <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-slate-50 text-primary mb-4 sm:mb-6 shadow-sm">
              <LogIn size={28} />
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">Corporate Portal</h2>
            <p className="text-slate-400 text-sm sm:text-base mt-2 font-medium">Access your personalized gifting dashboard</p>
          </div>

          <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-8">
            {error && (
              <motion.div 
                initial={{ opacity: 0, y: -10 }}
                animate={{ opacity: 1, y: 0 }}
                className="bg-red-50 text-red-600 p-5 rounded-2xl text-sm font-bold border border-red-100 flex items-center gap-3"
              >
                <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse"></div>
                {error}
              </motion.div>
            )}
            
            <div className="space-y-2 group">
              <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                <User size={14} /> Identity / Username
              </label>
              <div className="relative">
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-5 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                  placeholder="e.g. corporate_admin"
                  required
                />
              </div>
            </div>

            <div className="space-y-2 group">
               <div className="flex justify-between items-center px-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-focus-within:text-primary transition-colors flex items-center gap-2">
                    <Lock size={14} /> Security Key
                  </label>
                  <button type="button" onClick={() => { setResetMode(!resetMode); setError(''); setResetMessage(''); }} className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline">Forgot Key?</button>
               </div>
              <div className="relative">
                <input
                  type="password"
                  value={password}
                  onChange={(e) => setPassword(e.target.value)}
                  className="w-full px-5 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                  placeholder="••••••••"
                  required
                />
              </div>
            </div>

            <button
              type="submit"
              className="w-full btn-primary py-4 sm:py-5 text-base sm:text-xl flex items-center justify-center gap-3 group shadow-2xl shadow-primary/30"
            >
              Authorize Access <ArrowRight size={22} className="group-hover:translate-x-2 transition-transform" />
            </button>
          </form>

          <div className="my-6 flex items-center gap-4">
            <div className="flex-1 h-px bg-slate-200"></div>
            <span className="text-[10px] font-black text-slate-400 uppercase tracking-widest">OR</span>
            <div className="flex-1 h-px bg-slate-200"></div>
          </div>

          <GoogleAuthButton label="Sign in with Google" onError={setError} />

          {resetMode && (
            <form onSubmit={handleForgotPassword} className="mt-6 p-5 bg-slate-50 rounded-2xl border border-slate-200 space-y-4">
              <p className="text-xs font-bold text-slate-600">Enter your email to receive a password reset link:</p>
              {resetMessage && (
                <div className="bg-emerald-50 text-emerald-700 p-3 rounded-xl text-xs font-bold border border-emerald-100">
                  {resetMessage}
                </div>
              )}
              <input
                type="email"
                value={resetEmail}
                onChange={(e) => setResetEmail(e.target.value)}
                placeholder="name@company.com"
                required
                className="w-full px-4 py-3 bg-white border border-slate-200 rounded-xl text-sm font-bold outline-none focus:border-primary"
              />
              <button type="submit" className="w-full btn-primary py-3 text-sm">
                Send Reset Link
              </button>
            </form>
          )}

          <div className="mt-12 text-center">
            <p className="text-slate-400 font-medium mb-4">New to Soham Gift?</p>
            <Link to="/register" className="inline-flex items-center gap-2 text-slate-900 font-black uppercase tracking-widest text-xs hover:text-primary transition-colors pb-1 border-b-2 border-slate-900 hover:border-primary">
              Create Enterprise Account
            </Link>
          </div>
          
          <div className="mt-12 flex items-center justify-center gap-6 pt-10 border-t border-slate-100">
             <div className="flex items-center gap-2 text-[10px] font-black text-slate-300 uppercase tracking-widest">
                <ShieldCheck size={14} /> 256-Bit SSL
             </div>
             <div className="w-1 h-1 rounded-full bg-slate-200"></div>
             <div className="flex items-center gap-2 text-[10px] font-black text-slate-300 uppercase tracking-widest">
                Protected by Soham Safe
             </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Login;

