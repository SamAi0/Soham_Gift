import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import {
  sendPasswordResetOtp,
  verifyPasswordResetOtp,
  confirmPasswordReset,
} from '../api';
import {
  LogIn,
  User,
  Lock,
  Mail,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  Clock,
  KeyRound,
} from 'lucide-react';
import { motion } from 'framer-motion';

const formatCountdown = (seconds) => {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const extractError = (err, fallback) => {
  const data = err?.response?.data;
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string') return data.error;
    if (typeof data.detail === 'string') return data.detail;
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const val = data[firstKey];
      return Array.isArray(val) ? val[0] : typeof val === 'string' ? val : fallback;
    }
  }
  return err?.message || fallback;
};

const Login = () => {
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [loginLoading, setLoginLoading] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');

  // Forgot password state: 'login' | 'forgot-email' | 'forgot-otp' | 'forgot-reset'
  const [viewMode, setViewMode] = useState('login');
  const [resetEmail, setResetEmail] = useState('');
  const [resetOtp, setResetOtp] = useState('');
  const [resetToken, setResetToken] = useState('');
  const [newPassword, setNewPassword] = useState('');
  const [confirmNewPassword, setConfirmNewPassword] = useState('');
  const [showNewPassword, setShowNewPassword] = useState(false);
  const [showConfirmNewPassword, setShowConfirmNewPassword] = useState(false);
  const [resetLoading, setResetLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);

  const { user, login } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (viewMode !== 'forgot-otp') return undefined;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [viewMode]);

  const openForgotPassword = () => {
    setError('');
    setSuccessMsg('');
    setResetOtp('');
    setResetToken('');
    setNewPassword('');
    setConfirmNewPassword('');
    setViewMode('forgot-email');
  };

  const backToLogin = () => {
    setError('');
    setViewMode('login');
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    setLoginLoading(true);
    try {
      await login(username, password);
      navigate('/');
    } catch (err) {
      setError(err.message || 'The credentials you entered do not match our records.');
    } finally {
      setLoginLoading(false);
    }
  };

  const handleSendResetOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanEmail = resetEmail.trim().toLowerCase();
    if (!cleanEmail) {
      setError('Please enter your registered email address.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await sendPasswordResetOtp(cleanEmail);
      setResetEmail(cleanEmail);
      setResetOtp('');
      setExpirySeconds(res.data?.expires_in_seconds || 300);
      setResendSeconds(res.data?.resend_after_seconds || 60);
      setSuccessMsg(res.data?.message || 'If an account exists, an OTP has been sent to your email.');
      setViewMode('forgot-otp');
    } catch (err) {
      const retryAfter = err?.response?.data?.retry_after;
      if (retryAfter) setResendSeconds(retryAfter);
      setError(extractError(err, 'Failed to send password reset OTP. Please try again.'));
    } finally {
      setResetLoading(false);
    }
  };

  const handleResendResetOtp = async () => {
    if (resendSeconds > 0 || resending) return;
    setError('');
    setSuccessMsg('');
    setResending(true);
    try {
      const res = await sendPasswordResetOtp(resetEmail.trim().toLowerCase());
      setResetOtp('');
      setExpirySeconds(res.data?.expires_in_seconds || 300);
      setResendSeconds(res.data?.resend_after_seconds || 60);
      setSuccessMsg('A new OTP has been sent if your account exists.');
    } catch (err) {
      const retryAfter = err?.response?.data?.retry_after;
      if (retryAfter) setResendSeconds(retryAfter);
      setError(extractError(err, 'Unable to resend OTP right now.'));
    } finally {
      setResending(false);
    }
  };

  const handleVerifyResetOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');
    const cleanOtp = resetOtp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit OTP.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await verifyPasswordResetOtp(resetEmail.trim().toLowerCase(), cleanOtp);
      setResetToken(res.data?.reset_token || '');
      setSuccessMsg('OTP verified. Please enter your new password.');
      setViewMode('forgot-reset');
    } catch (err) {
      setError(extractError(err, 'Invalid or expired OTP.'));
    } finally {
      setResetLoading(false);
    }
  };

  const handleConfirmPasswordReset = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    if (newPassword.length < 8) {
      setError('New password must be at least 8 characters long.');
      return;
    }
    if (newPassword !== confirmNewPassword) {
      setError('Passwords do not match.');
      return;
    }

    setResetLoading(true);
    try {
      const res = await confirmPasswordReset({
        email: resetEmail.trim().toLowerCase(),
        reset_token: resetToken,
        new_password: newPassword,
        confirm_password: confirmNewPassword,
      });
      setUsername(resetEmail.trim().toLowerCase());
      setPassword('');
      setResetToken('');
      setNewPassword('');
      setConfirmNewPassword('');
      setSuccessMsg(res.data?.message || 'Password updated successfully! Please sign in with your new password.');
      setViewMode('login');
    } catch (err) {
      setError(extractError(err, 'Could not reset password. Please request a new OTP and try again.'));
    } finally {
      setResetLoading(false);
    }
  };

  const headerMeta = {
    login: {
      icon: <LogIn size={28} />,
      title: 'Corporate Portal',
      subtitle: 'Access your personalized gifting dashboard',
    },
    'forgot-email': {
      icon: <Mail size={28} />,
      title: 'Forgot Password',
      subtitle: 'Enter your registered email to receive a 6-digit OTP',
    },
    'forgot-otp': {
      icon: <KeyRound size={28} />,
      title: 'Verify Reset OTP',
      subtitle: `Enter the 6-digit code sent to ${resetEmail}`,
    },
    'forgot-reset': {
      icon: <Lock size={28} />,
      title: 'Set New Password',
      subtitle: 'Create a strong password for your account',
    },
  }[viewMode];

  return (
    <div className="min-h-[85vh] py-10 sm:py-16 flex items-center justify-center bg-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="max-w-md w-full mx-3 sm:mx-4"
      >
        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-10 border border-slate-200 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>

          <div className="text-center mb-8 sm:mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-slate-50 text-primary mb-4 sm:mb-6 shadow-sm">
              {headerMeta.icon}
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">{headerMeta.title}</h2>
            <p className="text-slate-400 text-sm sm:text-base mt-2 font-medium">{headerMeta.subtitle}</p>
          </div>

          {error && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 bg-red-50 text-red-600 p-4 rounded-2xl text-sm font-bold border border-red-100 flex items-center gap-3"
            >
              <div className="w-2 h-2 rounded-full bg-red-600 animate-pulse shrink-0"></div>
              <span>{error}</span>
            </motion.div>
          )}

          {successMsg && (
            <motion.div
              initial={{ opacity: 0, y: -10 }}
              animate={{ opacity: 1, y: 0 }}
              className="mb-6 bg-emerald-50 text-emerald-700 p-4 rounded-2xl text-sm font-bold border border-emerald-100 flex items-center gap-3"
            >
              <CheckCircle2 size={18} className="shrink-0" />
              <span>{successMsg}</span>
            </motion.div>
          )}

          {viewMode === 'login' && (
            <form onSubmit={handleSubmit} className="space-y-5 sm:space-y-6">
              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <User size={14} /> Email or Username
                </label>
                <input
                  type="text"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  className="w-full px-5 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                  placeholder="name@company.com or username"
                  required
                />
              </div>

              <div className="space-y-2 group">
                <div className="flex justify-between items-center px-4">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest group-focus-within:text-primary transition-colors flex items-center gap-2">
                    <Lock size={14} /> Password
                  </label>
                  <button
                    type="button"
                    onClick={openForgotPassword}
                    className="text-[10px] font-black text-primary uppercase tracking-widest hover:underline"
                  >
                    Forgot Password?
                  </button>
                </div>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    className="w-full px-5 sm:px-8 py-4 sm:py-5 pr-14 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                    placeholder="••••••••"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowPassword((prev) => !prev)}
                    aria-label={showPassword ? 'Hide password' : 'Show password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loginLoading}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 group disabled:opacity-60"
              >
                {loginLoading ? 'Signing In...' : 'Authorize Access'}
                <ArrowRight size={22} className="group-hover:translate-x-2 transition-transform" />
              </button>
            </form>
          )}

          {viewMode === 'forgot-email' && (
            <form onSubmit={handleSendResetOtp} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 flex items-center gap-2">
                  <Mail size={14} /> Registered Email Address
                </label>
                <input
                  type="email"
                  value={resetEmail}
                  onChange={(e) => setResetEmail(e.target.value)}
                  placeholder="name@company.com"
                  required
                  className="w-full px-5 sm:px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                />
              </div>
              <button
                type="submit"
                disabled={resetLoading}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {resetLoading ? 'Sending OTP...' : 'Send Verification OTP'}
                <ArrowRight size={20} />
              </button>
              <div className="text-center">
                <button
                  type="button"
                  onClick={backToLogin}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary"
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </button>
              </div>
            </form>
          )}

          {viewMode === 'forgot-otp' && (
            <form onSubmit={handleVerifyResetOtp} className="space-y-5">
              <div className="flex flex-wrap items-center justify-between gap-2 px-4 py-3 rounded-xl bg-slate-50 border border-slate-200 text-xs font-semibold text-slate-600">
                <span className="flex items-center gap-1.5">
                  <Clock size={14} className="text-primary" />
                  {expirySeconds > 0
                    ? `Expires in ${formatCountdown(expirySeconds)}`
                    : 'OTP expired — please resend'}
                </span>
                <button
                  type="button"
                  onClick={() => {
                    setError('');
                    setSuccessMsg('');
                    setViewMode('forgot-email');
                  }}
                  className="text-primary font-bold hover:underline"
                >
                  Change Email
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 block">
                  6-Digit OTP Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={resetOtp}
                  onChange={(e) => setResetOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  required
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-900 font-mono font-bold text-2xl text-center tracking-[0.5em]"
                />
              </div>

              <button
                type="submit"
                disabled={resetLoading || resetOtp.length !== 6}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {resetLoading ? 'Verifying OTP...' : 'Verify OTP'}
                <ArrowRight size={20} />
              </button>

              <div className="flex items-center justify-between pt-1">
                <button
                  type="button"
                  onClick={backToLogin}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary"
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </button>
                <button
                  type="button"
                  onClick={handleResendResetOtp}
                  disabled={resendSeconds > 0 || resending}
                  className="inline-flex items-center gap-1.5 text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-primary disabled:text-slate-400 disabled:cursor-not-allowed"
                >
                  <RefreshCw size={13} className={resending ? 'animate-spin' : ''} />
                  {resending
                    ? 'Sending...'
                    : resendSeconds > 0
                    ? `Resend in ${resendSeconds}s`
                    : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          {viewMode === 'forgot-reset' && (
            <form onSubmit={handleConfirmPasswordReset} className="space-y-5">
              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 flex items-center gap-2">
                  <Lock size={14} /> New Password
                </label>
                <div className="relative">
                  <input
                    type={showNewPassword ? 'text' : 'password'}
                    value={newPassword}
                    onChange={(e) => setNewPassword(e.target.value)}
                    placeholder="Minimum 8 characters"
                    required
                    className="w-full px-5 sm:px-6 py-4 pr-14 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowNewPassword((prev) => !prev)}
                    aria-label={showNewPassword ? 'Hide new password' : 'Show new password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 flex items-center gap-2">
                  <Lock size={14} /> Confirm New Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmNewPassword ? 'text' : 'password'}
                    value={confirmNewPassword}
                    onChange={(e) => setConfirmNewPassword(e.target.value)}
                    placeholder="Re-enter new password"
                    required
                    className="w-full px-5 sm:px-6 py-4 pr-14 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold text-sm sm:text-base"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmNewPassword((prev) => !prev)}
                    aria-label={showConfirmNewPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showConfirmNewPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={resetLoading}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {resetLoading ? 'Updating Password...' : 'Reset Password'}
                <ArrowRight size={20} />
              </button>

              <div className="text-center">
                <button
                  type="button"
                  onClick={backToLogin}
                  className="inline-flex items-center gap-1.5 text-xs font-bold text-slate-500 hover:text-primary"
                >
                  <ArrowLeft size={14} /> Back to Sign In
                </button>
              </div>
            </form>
          )}

          <div className="mt-10 text-center">
            <p className="text-slate-400 font-medium mb-4">New to Soham Gift?</p>
            <Link
              to="/register"
              className="inline-flex items-center gap-2 text-slate-900 font-black uppercase tracking-widest text-xs hover:text-primary transition-colors pb-1 border-b-2 border-slate-900 hover:border-primary"
            >
              Create Enterprise Account
            </Link>
          </div>

          <div className="mt-10 flex items-center justify-center gap-6 pt-8 border-t border-slate-100">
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
