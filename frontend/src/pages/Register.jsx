import { useState, useEffect } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { sendSignupOtp, verifySignupOtp } from '../api';
import {
  UserPlus,
  User,
  Mail,
  Lock,
  Phone,
  ArrowRight,
  ArrowLeft,
  ShieldCheck,
  Eye,
  EyeOff,
  CheckCircle2,
  RefreshCw,
  Clock,
} from 'lucide-react';
import { motion } from 'framer-motion';

const formatCountdown = (seconds) => {
  const s = Math.max(0, seconds);
  const mins = Math.floor(s / 60);
  const rem = s % 60;
  return `${String(mins).padStart(2, '0')}:${String(rem).padStart(2, '0')}`;
};

const extractApiError = (err, fallback) => {
  const data = err?.response?.data;
  if (data && typeof data === 'object') {
    if (typeof data.error === 'string') return data.error;
    if (typeof data.detail === 'string') return data.detail;
    const firstKey = Object.keys(data)[0];
    if (firstKey) {
      const firstVal = data[firstKey];
      const msg = Array.isArray(firstVal) ? firstVal[0] : typeof firstVal === 'string' ? firstVal : null;
      if (msg) {
        return `${firstKey !== 'non_field_errors' ? `${firstKey.replace('_', ' ')}: ` : ''}${msg}`;
      }
    }
  }
  return fallback;
};

const Register = () => {
  const [formData, setFormData] = useState({
    username: '',
    email: '',
    phone: '',
    password: '',
    confirm_password: '',
    first_name: '',
    last_name: '',
  });
  const [step, setStep] = useState('form'); // 'form' | 'otp'
  const [otp, setOtp] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirmPassword, setShowConfirmPassword] = useState(false);
  const [loading, setLoading] = useState(false);
  const [resending, setResending] = useState(false);
  const [error, setError] = useState('');
  const [successMsg, setSuccessMsg] = useState('');
  const [expirySeconds, setExpirySeconds] = useState(0);
  const [resendSeconds, setResendSeconds] = useState(0);

  const { user, completeOtpAuth } = useAuth();
  const navigate = useNavigate();

  useEffect(() => {
    if (user) {
      navigate('/', { replace: true });
    }
  }, [user, navigate]);

  useEffect(() => {
    if (step !== 'otp') return undefined;
    const timer = setInterval(() => {
      setExpirySeconds((prev) => (prev > 0 ? prev - 1 : 0));
      setResendSeconds((prev) => (prev > 0 ? prev - 1 : 0));
    }, 1000);
    return () => clearInterval(timer);
  }, [step]);

  const validateSignupForm = () => {
    if (!formData.first_name.trim() || !formData.last_name.trim()) {
      return 'Please enter your first and last name.';
    }
    if (!formData.email.trim()) {
      return 'Please enter your email address.';
    }
    if (formData.password.length < 8) {
      return 'Password must be at least 8 characters long.';
    }
    if (formData.password !== formData.confirm_password) {
      return 'Passwords do not match.';
    }
    return '';
  };

  const handleSendOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const clientError = validateSignupForm();
    if (clientError) {
      setError(clientError);
      return;
    }

    setLoading(true);
    try {
      const payload = {
        ...formData,
        full_name: `${formData.first_name.trim()} ${formData.last_name.trim()}`.trim(),
        email: formData.email.trim().toLowerCase(),
      };
      const res = await sendSignupOtp(payload);
      setExpirySeconds(res.data?.expires_in_seconds || 300);
      setResendSeconds(res.data?.resend_after_seconds || 60);
      setOtp('');
      setStep('otp');
      setSuccessMsg(res.data?.message || 'Verification OTP sent to your email.');
    } catch (err) {
      setError(extractApiError(err, 'Could not send verification OTP. Please check your details and try again.'));
    } finally {
      setLoading(false);
    }
  };

  const handleResendOtp = async () => {
    if (resendSeconds > 0 || resending) return;
    setError('');
    setSuccessMsg('');
    setResending(true);
    try {
      const payload = {
        ...formData,
        full_name: `${formData.first_name.trim()} ${formData.last_name.trim()}`.trim(),
        email: formData.email.trim().toLowerCase(),
      };
      const res = await sendSignupOtp(payload);
      setExpirySeconds(res.data?.expires_in_seconds || 300);
      setResendSeconds(res.data?.resend_after_seconds || 60);
      setOtp('');
      setSuccessMsg('A new verification OTP has been sent to your email.');
    } catch (err) {
      const retryAfter = err?.response?.data?.retry_after;
      if (retryAfter) {
        setResendSeconds(retryAfter);
      }
      setError(extractApiError(err, 'Unable to resend OTP right now. Please try again shortly.'));
    } finally {
      setResending(false);
    }
  };

  const handleVerifyOtp = async (e) => {
    e.preventDefault();
    setError('');
    setSuccessMsg('');

    const cleanOtp = otp.trim();
    if (!/^\d{6}$/.test(cleanOtp)) {
      setError('Please enter the 6-digit verification code sent to your email.');
      return;
    }

    setLoading(true);
    try {
      const res = await verifySignupOtp({
        email: formData.email.trim().toLowerCase(),
        otp: cleanOtp,
      });
      await completeOtpAuth(res.data);
      navigate('/', { replace: true });
    } catch (err) {
      setError(extractApiError(err, 'OTP verification failed. Please check the code and try again.'));
    } finally {
      setLoading(false);
    }
  };

  return (
    <div className="min-h-[85vh] py-10 sm:py-16 flex items-center justify-center bg-slate-50">
      <motion.div
        initial={{ opacity: 0, y: 8 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ duration: 0.2 }}
        className="max-w-xl w-full mx-3 sm:mx-4"
      >
        <div className="bg-white rounded-2xl shadow-sm p-6 sm:p-10 border border-slate-200 relative overflow-hidden">
          <div className="absolute top-0 left-0 w-full h-2 bg-primary"></div>

          <div className="text-center mb-8 sm:mb-10">
            <div className="inline-flex items-center justify-center w-16 h-16 sm:w-20 sm:h-20 rounded-2xl sm:rounded-3xl bg-slate-50 text-primary mb-4 sm:mb-6 shadow-sm">
              {step === 'otp' ? <Mail size={28} /> : <UserPlus size={28} />}
            </div>
            <h2 className="text-2xl sm:text-4xl font-bold text-slate-900 tracking-tight">
              {step === 'otp' ? 'Verify Your Email' : 'Create Enterprise Account'}
            </h2>
            <p className="text-slate-400 text-sm sm:text-base mt-2 font-medium">
              {step === 'otp'
                ? `Enter the 6-digit OTP sent to ${formData.email}`
                : 'Join our ecosystem of premium corporate partners'}
            </p>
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

          {step === 'form' ? (
            <form onSubmit={handleSendOtp} className="space-y-5 sm:space-y-6">
              <div className="grid md:grid-cols-2 gap-5 sm:gap-6">
                <div className="space-y-2 group">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors">
                    First Name
                  </label>
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                    placeholder="John"
                    required
                  />
                </div>
                <div className="space-y-2 group">
                  <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors">
                    Last Name
                  </label>
                  <input
                    type="text"
                    value={formData.last_name}
                    onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                    className="w-full px-6 py-4 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                    placeholder="Doe"
                    required
                  />
                </div>
              </div>

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <User size={14} /> Desired Username
                </label>
                <input
                  type="text"
                  value={formData.username}
                  onChange={(e) => setFormData({ ...formData, username: e.target.value })}
                  className="w-full px-6 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                  placeholder="Choose a unique ID"
                  required
                />
              </div>

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <Mail size={14} /> Work Email Address
                </label>
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full px-6 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                  placeholder="name@company.com"
                  required
                />
              </div>

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <Phone size={14} /> Phone Number
                </label>
                <input
                  type="tel"
                  value={formData.phone}
                  onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                  className="w-full px-6 sm:px-8 py-4 sm:py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                  placeholder="+91 98765 43210"
                  required
                />
              </div>

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <Lock size={14} /> Password
                </label>
                <div className="relative">
                  <input
                    type={showPassword ? 'text' : 'password'}
                    value={formData.password}
                    onChange={(e) => setFormData({ ...formData, password: e.target.value })}
                    className="w-full px-6 sm:px-8 py-4 sm:py-5 pr-14 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                    placeholder="Minimum 8 characters"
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

              <div className="space-y-2 group">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 group-focus-within:text-primary transition-colors flex items-center gap-2">
                  <Lock size={14} /> Confirm Password
                </label>
                <div className="relative">
                  <input
                    type={showConfirmPassword ? 'text' : 'password'}
                    value={formData.confirm_password}
                    onChange={(e) => setFormData({ ...formData, confirm_password: e.target.value })}
                    className="w-full px-6 sm:px-8 py-4 sm:py-5 pr-14 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-700 font-bold"
                    placeholder="Re-enter password"
                    required
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPassword((prev) => !prev)}
                    aria-label={showConfirmPassword ? 'Hide confirm password' : 'Show confirm password'}
                    className="absolute right-4 top-1/2 -translate-y-1/2 text-slate-400 hover:text-slate-600 p-1"
                  >
                    {showConfirmPassword ? <EyeOff size={18} /> : <Eye size={18} />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                disabled={loading}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 group disabled:opacity-60"
              >
                {loading ? 'Sending Verification OTP...' : 'Sign Up & Send OTP'}
                <ArrowRight size={22} className="group-hover:translate-x-2 transition-transform" />
              </button>
            </form>
          ) : (
            <form onSubmit={handleVerifyOtp} className="space-y-6">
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
                    setStep('form');
                    setError('');
                    setSuccessMsg('');
                  }}
                  className="inline-flex items-center gap-1 text-primary font-bold hover:underline"
                >
                  <ArrowLeft size={13} /> Edit Details
                </button>
              </div>

              <div className="space-y-2">
                <label className="text-[10px] font-black text-slate-400 uppercase tracking-widest ml-4 block">
                  6-Digit Verification Code
                </label>
                <input
                  type="text"
                  inputMode="numeric"
                  autoComplete="one-time-code"
                  maxLength={6}
                  value={otp}
                  onChange={(e) => setOtp(e.target.value.replace(/\D/g, '').slice(0, 6))}
                  placeholder="••••••"
                  className="w-full px-6 py-4 bg-slate-50 border border-slate-200 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary transition-all outline-none text-slate-900 font-mono font-bold text-2xl text-center tracking-[0.5em]"
                  required
                />
              </div>

              <button
                type="submit"
                disabled={loading || otp.length !== 6}
                className="w-full btn-primary py-3.5 text-base flex items-center justify-center gap-2 disabled:opacity-60"
              >
                {loading ? 'Verifying Code...' : 'Verify OTP & Create Account'}
                <ArrowRight size={20} />
              </button>

              <div className="flex items-center justify-center">
                <button
                  type="button"
                  onClick={handleResendOtp}
                  disabled={resendSeconds > 0 || resending}
                  className="inline-flex items-center gap-2 text-xs font-bold uppercase tracking-wider text-slate-600 hover:text-primary disabled:text-slate-400 disabled:cursor-not-allowed transition-colors"
                >
                  <RefreshCw size={14} className={resending ? 'animate-spin' : ''} />
                  {resending
                    ? 'Sending OTP...'
                    : resendSeconds > 0
                    ? `Resend OTP in ${resendSeconds}s`
                    : 'Resend OTP'}
                </button>
              </div>
            </form>
          )}

          <div className="mt-10 text-center">
            <p className="text-slate-400 font-medium mb-4">Already part of our network?</p>
            <Link
              to="/login"
              className="inline-flex items-center gap-2 text-slate-900 font-black uppercase tracking-widest text-xs hover:text-primary transition-colors pb-1 border-b-2 border-slate-900 hover:border-primary"
            >
              Sign In to Dashboard
            </Link>
          </div>

          <div className="mt-10 flex items-center justify-center gap-6 pt-8 border-t border-slate-100">
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-300 uppercase tracking-widest">
              <ShieldCheck size={14} /> Encrypted
            </div>
            <div className="w-1 h-1 rounded-full bg-slate-200"></div>
            <div className="flex items-center gap-2 text-[10px] font-black text-slate-300 uppercase tracking-widest">
              OTP Verified
            </div>
          </div>
        </div>
      </motion.div>
    </div>
  );
};

export default Register;
