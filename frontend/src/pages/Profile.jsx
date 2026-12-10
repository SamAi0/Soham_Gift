import { useState, useEffect } from 'react';
import { Link } from 'react-router-dom';
import {
  User,
  Mail,
  Package,
  Heart,
  ShoppingBag,
  MapPin,
  LogOut,
  CheckCircle2,
  Lock,
  ArrowRight,
  Phone,
} from 'lucide-react';
import { useAuth } from '../context/AuthContext';
import api from '../api';
import { supabase } from '../lib/supabase';

const Profile = () => {
  const { user, logout } = useAuth();
  const [formData, setFormData] = useState({
    first_name: '',
    last_name: '',
    email: '',
    phone: '',
  });
  const [recentOrders, setRecentOrders] = useState([]);
  const [ordersLoading, setOrdersLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState('');
  const [error, setError] = useState('');

  useEffect(() => {
    if (user) {
      setFormData({
        first_name: user.first_name || '',
        last_name: user.last_name || '',
        email: user.email || '',
        phone: user.phone || '',
      });
    }
  }, [user]);

  useEffect(() => {
    const loadOrders = async () => {
      try {
        const res = await api.get('orders/mine/');
        const list = Array.isArray(res.data) ? res.data : res.data?.results || [];
        setRecentOrders(list.slice(0, 3));
      } catch {
        setRecentOrders([]);
      } finally {
        setOrdersLoading(false);
      }
    };
    if (user) loadOrders();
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
    <div className="min-h-[85vh] bg-slate-50 py-8 sm:py-12">
      <div className="container-custom max-w-5xl space-y-6">
        {/* Profile Header Card */}
        <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8 flex flex-col sm:flex-row sm:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-16 h-16 rounded-2xl bg-primary text-white flex items-center justify-center text-xl font-bold shrink-0">
              {initials}
            </div>
            <div>
              <p className="text-xs font-semibold text-primary uppercase tracking-wider mb-0.5">
                Welcome back, {user?.first_name || user?.username}
              </p>
              <h1 className="text-2xl font-bold text-slate-900">
                {user?.first_name || user?.last_name
                  ? `${user.first_name} ${user.last_name}`.trim()
                  : user?.username}
              </h1>
              <p className="text-sm text-slate-500">
                @{user?.username} &bull; {user?.email}
              </p>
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

        {/* Quick Access (4 Cards) */}
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          <Link to="/orders" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Package size={20} />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm">My Orders</div>
              <div className="text-xs text-slate-500">Track &amp; view history</div>
            </div>
          </Link>
          <Link to="/wishlist" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <Heart size={20} />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm">Wishlist</div>
              <div className="text-xs text-slate-500">Saved corporate gifts</div>
            </div>
          </Link>
          <Link to="/cart" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <ShoppingBag size={20} />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm">Cart</div>
              <div className="text-xs text-slate-500">Review &amp; checkout</div>
            </div>
          </Link>
          <Link to="/checkout" className="bg-white rounded-2xl border border-slate-200 p-5 hover:border-primary transition-colors flex items-center gap-3.5">
            <div className="w-10 h-10 rounded-xl bg-primary/10 text-primary flex items-center justify-center shrink-0">
              <MapPin size={20} />
            </div>
            <div>
              <div className="font-semibold text-slate-900 text-sm">Addresses</div>
              <div className="text-xs text-slate-500">Shipping &amp; billing</div>
            </div>
          </Link>
        </div>

        <div className="grid lg:grid-cols-3 gap-6">
          {/* Account Details Form */}
          <div className="lg:col-span-2 bg-white rounded-2xl border border-slate-200 shadow-sm p-6 sm:p-8">
            <h2 className="text-lg font-bold text-slate-900 mb-5">Account Details</h2>

            {!user?.phone && (
              <div className="mb-4 p-4 rounded-xl bg-amber-50 border border-amber-200 text-amber-800 text-sm font-medium flex items-center gap-2.5">
                <Phone size={18} className="shrink-0 text-amber-600" />
                <span>Please add your phone number below for faster order updates and checkout.</span>
              </div>
            )}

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
                  <label htmlFor="profile-first-name" className="block text-xs font-semibold text-slate-600 mb-1.5">
                    First Name
                  </label>
                  <div className="relative">
                    <User size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                    <input
                      id="profile-first-name"
                      type="text"
                      value={formData.first_name}
                      onChange={(e) => setFormData({ ...formData, first_name: e.target.value })}
                      className="input-standard pl-10"
                    />
                  </div>
                </div>
                <div>
                  <label htmlFor="profile-last-name" className="block text-xs font-semibold text-slate-600 mb-1.5">
                    Last Name
                  </label>
                    <input
                      id="profile-last-name"
                      type="text"
                      value={formData.last_name}
                      onChange={(e) => setFormData({ ...formData, last_name: e.target.value })}
                      className="input-standard"
                    />
                  </div>
                </div>
              <div>
                <label htmlFor="profile-phone" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Phone Number
                </label>
                <div className="relative">
                  <Phone size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    id="profile-phone"
                    type="tel"
                    placeholder="+91 98765 43210"
                    value={formData.phone}
                    onChange={(e) => setFormData({ ...formData, phone: e.target.value })}
                    className="input-standard pl-10"
                  />
                </div>
              </div>

              <div>
                <label htmlFor="profile-email" className="block text-xs font-semibold text-slate-600 mb-1.5">
                  Email Address
                </label>
                <div className="relative">
                  <Mail size={16} className="absolute left-3.5 top-3.5 text-slate-400" />
                  <input
                    id="profile-email"
                    type="email"
                    value={formData.email}
                    onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                    className="input-standard pl-10"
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

          {/* Recent Orders & Help */}
          <div className="space-y-6">
            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
            <div className="flex items-center justify-between mb-4">
              <h2 className="text-lg font-bold text-slate-900">Recent Orders</h2>
              <Link to="/orders" className="text-xs font-semibold text-primary hover:underline inline-flex items-center gap-1">
                View All <ArrowRight size={13} />
              </Link>
            </div>

            {ordersLoading ? (
              <p className="text-sm text-slate-500">Loading orders...</p>
            ) : recentOrders.length === 0 ? (
              <div className="text-center py-6">
                <p className="text-sm text-slate-500 mb-3">No orders placed yet.</p>
                <Link to="/products" className="text-sm font-semibold text-primary hover:underline">
                  Explore Corporate Gifts
                </Link>
              </div>
            ) : (
              <div className="space-y-3">
                {recentOrders.map((order) => (
                  <div key={order.id} className="p-3.5 rounded-xl border border-slate-200 bg-slate-50/70">
                    <div className="flex items-center justify-between mb-1">
                      <span className="font-bold text-sm text-slate-900">Order #{order.id}</span>
                      <span className="text-xs font-semibold px-2 py-0.5 rounded-full bg-primary/10 text-primary">
                        {order.status}
                      </span>
                    </div>
                    <div className="flex items-center justify-between text-xs text-slate-500">
                      <span>{order.created_at ? new Date(order.created_at).toLocaleDateString() : ''}</span>
                      <span className="font-semibold text-slate-800">₹{order.total_amount}</span>
                    </div>
                  </div>
                ))}
              </div>
            )}
            </div>

            <div className="bg-white rounded-2xl border border-slate-200 shadow-sm p-6">
              <h2 className="text-base font-bold text-slate-900 mb-2">Help &amp; Support</h2>
              <p className="text-xs text-slate-500 mb-4">Need assistance with bulk orders or delivery?</p>
              <div className="flex flex-col gap-2 text-sm font-semibold">
                <Link to="/contact" className="text-primary hover:underline">Contact Support &rarr;</Link>
                <Link to="/bulk-orders" className="text-slate-700 hover:text-primary">Request Bulk Quote &rarr;</Link>
              </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Profile;
