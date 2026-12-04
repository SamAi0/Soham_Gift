import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import { User, Mail, Package, Heart, ShoppingBag, LogOut, CheckCircle2, Lock } from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { supabase } from '../lib/supabase';

const Profile = () => {
  const { user, logout } = useAuth();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
  });
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
      });
    }
  }, [user]);

  const handleSave = async (e) => {
    e.preventDefault();
    setSaving(true);
    setMessage('');
    setError('');
    try {
      await api.patch('auth/profile/', formData);
      setMessage('Profile updated successfully.');
    } catch (err) {
      setError(err.response?.data?.detail || 'Failed to update profile.');
    } finally {
      setSaving(false);
    }
  };

  const handlePasswordReset = async () => {
    setMessage('');
    setError('');
    if (!supabase || !user?.email) {
      setError('Password reset is available for accounts with a registered email.');
      return;
    }
    const { error: resetErr } = await supabase.auth.resetPasswordForEmail(user.email, {
      redirectTo: `${window.location.origin}/reset-password`,
    });
    if (resetErr) {
      setError(resetErr.message);
    } else {
      setMessage('Password reset link sent to your email.');
    }
  };

  const initials = `${(user?.first_name || user?.username || 'U')[0]}${(user?.last_name || '')[0] || ''}`.toUpperCase();

  return (
    <div className="min-h-[80vh] bg-slate-50 py-10 sm:py-14">
      <div className="container-custom max-w-4xl">
        {/* Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-6">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center text-xl font-bold shrink-0">
              {initials}
            </div>
            <div>
              <h1 className="text-2xl font-bold text-slate-900">
                {user?.first_name || user?.last_name ? `${user.first_name} ${user.last_name}`.trim() : user?.username}
              </h1>
              <p className="text-sm text-slate-500">@{user?.username} &bull; {user?.email}</p>
            </div>
          </div>
          <button
            type="button"
            onClick={logout}
            className="inline-flex items-center gap-2 px-4 py-2.5 rounded-xl border border-slate-200 text-slate-700 hover:bg-red-50 hover:text-red-600 hover:border-red-200 text-sm font-semibold transition-colors cursor-pointer self-start sm:self-auto"
          >
            <LogOut size={16} /> Logout
          </button>
        </div>

        {/* Quick Links */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4 mb-6">
          <Link to="/orders" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3">
            <Package className="text-primary" size={22} />
            <div>
              <div className="font-semibold text-slate-900 text-sm">My Orders</div>
              <div className="text-xs text-slate-500">Track &amp; view order history</div>
            </div>
          </Link>
          <Link to="/wishlist" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3">
            <Heart className="text-primary" size={22} />
            <div>
              <div className="font-semibold text-slate-900 text-sm">Wishlist</div>
              <div className="text-xs text-slate-500">Saved corporate gifts</div>
            </div>
          </Link>
          <Link to="/cart" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3">
            <ShoppingBag className="text-primary" size={22} />
            <div>
              <div className="font-semibold text-slate-900 text-sm">Cart</div>
              <div className="text-xs text-slate-500">Review items &amp; checkout</div>
            </div>
          </Link>
        </div>

        {/* Personal Details Form */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
          <h2 className="text-lg font-bold text-slate-900 mb-5">Account Details</h2>

          {message && (
            <div className="mb-4 p-4 rounded-xl bg-emerald-50 border border-emerald-200 text-emerald-700 text-sm font-semibold flex items-center gap-2">
              <CheckCircle2 size={18} /> {message}
            </div>
          )}
          {error && (
            <div className="mb-4 p-4 rounded-xl bg-red-50 border border-red-200 text-red-600 text-sm font-semibold">
              {error}
            </div>
          )}

          <form onSubmit={handleSave} className="space-y-5">
            <div className="grid sm:grid-cols-2 gap-4">
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">First Name</label>
                <div className="relative">
                  <User size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    type="text"
                    value={formData.first_name}
                    onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                    className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:border-primary outline-none"
                  />
                </div>
              </div>
              <div>
                <label className="block text-xs font-semibold text-slate-600 mb-1.5">Last Name</label>
                <input
                  type="text"
                  value={formData.last_name}
                  onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                  className="w-full px-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:border-primary outline-none"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-600 mb-1.5">Email Address</label>
              <div className="relative">
                <Mail size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                <input
                  type="email"
                  value={formData.email}
                  onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                  className="w-full pl-10 pr-4 py-2.5 bg-slate-50 border border-slate-200 rounded-xl text-sm font-medium focus:bg-white focus:border-primary outline-none"
                />
              </div>
            </div>

            <div className="flex flex-wrap items-center justify-between gap-4 pt-2">
              <button
                type="submit"
                disabled={saving}
                className="btn-primary py-2.5 px-6 text-sm disabled:opacity-60"
              >
                {saving ? 'Saving...' : 'Save Changes'}
              </button>
              <button
                type="button"
                onClick={handlePasswordReset}
                className="inline-flex items-center gap-2 text-sm font-semibold text-slate-600 hover:text-primary transition-colors cursor-pointer"
              >
                <Lock size={15} /> Send Password Reset Link
              </button>
            </div>
          </form>
        </div>
      </div>
    </div>
  );
};

export default Profile;
