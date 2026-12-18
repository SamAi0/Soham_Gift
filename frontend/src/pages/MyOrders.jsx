import { useState, useEffect, useCallback, useMemo } from 'react';
import {
  Package,
  ShoppingBag,
  MapPin,
  Clock,
  Wand2,
  Search,
  Download,
  Copy,
  Check,
  RotateCcw,
  MessageCircle,
  CheckCircle2,
  XCircle,
  ChevronRight,
  ChevronDown,
  ChevronUp,
} from 'lucide-react';
import api, { getImageUrl, downloadInvoice } from '../api';
import { useCart } from '../context/CartContext';
import { motion } from 'framer-motion';
import { Link, useNavigate } from 'react-router-dom';

const TIMELINE_STEPS = [
  { key: 'RECEIVED', num: '01', label: 'Order Received', desc: 'Order placed & confirmed' },
  { key: 'PRODUCTION', num: '02', label: 'In Production', desc: 'Customization & packing' },
  { key: 'DISPATCHED', num: '03', label: 'Dispatched', desc: 'Handed over to courier' },
  { key: 'DELIVERED', num: '04', label: 'Delivered', desc: 'Delivered to recipient' },
];

const getStepIndex = (status) => {
  switch ((status || '').toUpperCase()) {
    case 'PENDING':
    case 'CONFIRMED':
    case 'PLACED':
    case 'PAID':
      return 0;
    case 'PROCESSING':
    case 'CUSTOMIZED':
    case 'PACKED':
      return 1;
    case 'SHIPPED':
    case 'OUT_FOR_DELIVERY':
      return 2;
    case 'DELIVERED':
      return 3;
    default:
      return 0;
  }
};

const MyOrders = () => {
  const [orders, setOrders] = useState([]);
  const [loading, setLoading] = useState(true);
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState('ALL');
  const [dateFilter, setDateFilter] = useState('ALL');
  const [expandedOrderId, setExpandedOrderId] = useState(null);
  const [copiedId, setCopiedId] = useState(null);
  const [reorderingId, setReorderingId] = useState(null);
  const { addToCart } = useCart();
  const navigate = useNavigate();

  const fetchOrders = useCallback(async () => {
    try {
      const res = await api.get('/orders/mine/');
      setOrders(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Error fetching orders', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    fetchOrders();
    window.scrollTo(0, 0);
  }, [fetchOrders]);

  const stats = useMemo(() => {
    const total = orders.length;
    const processing = orders.filter((o) =>
      ['PENDING', 'CONFIRMED', 'PLACED', 'PAID', 'PROCESSING', 'CUSTOMIZED', 'PACKED', 'SHIPPED', 'OUT_FOR_DELIVERY'].includes(
        (o.status || '').toUpperCase()
      )
    ).length;
    const delivered = orders.filter((o) => (o.status || '').toUpperCase() === 'DELIVERED').length;
    return { total, processing, delivered };
  }, [orders]);

  const [now] = useState(() => Date.now());
  const filteredOrders = useMemo(() => {
    return orders.filter((order) => {
      const matchesStatus =
        statusFilter === 'ALL' || (order.status || '').toUpperCase() === statusFilter;
      let matchesDate = true;
      if (dateFilter !== 'ALL' && order.created_at) {
        const days = dateFilter === '30D' ? 30 : dateFilter === '90D' ? 90 : 365;
        matchesDate = now - new Date(order.created_at).getTime() <= days * 86400000;
      }
      const q = searchQuery.trim().toLowerCase();
      if (!q) return matchesStatus && matchesDate;
      const idMatch = String(order.id).includes(q);
      const itemMatch = (order.items || []).some((it) =>
        (it.product_details?.name || it.product_name || '').toLowerCase().includes(q)
      );
      return matchesStatus && matchesDate && (idMatch || itemMatch);
    });
  }, [orders, searchQuery, statusFilter, dateFilter]);

  const getStatusColor = (status) => {
    switch ((status || '').toUpperCase()) {
      case 'PAID':
      case 'CONFIRMED':
        return 'bg-emerald-100 text-emerald-700 border-emerald-200';
      case 'PLACED':
        return 'bg-blue-100 text-blue-700 border-blue-200';
      case 'PROCESSING':
      case 'CUSTOMIZED':
      case 'PACKED':
        return 'bg-purple-100 text-purple-700 border-purple-200';
      case 'PENDING':
        return 'bg-amber-100 text-amber-700 border-amber-200';
      case 'SHIPPED':
      case 'OUT_FOR_DELIVERY':
        return 'bg-indigo-100 text-indigo-700 border-indigo-200';
      case 'DELIVERED':
        return 'bg-green-100 text-green-700 border-green-200';
      case 'CANCELLED':
        return 'bg-rose-100 text-rose-700 border-rose-200';
      default:
        return 'bg-slate-100 text-slate-600 border-slate-200';
    }
  };

  const handleCopyAddress = async (order) => {
    const addr = order.address_details;
    if (!addr) return;
    const text = `${addr.full_name || ''}, ${addr.street_address || ''}, ${addr.city || ''}, ${addr.state || ''} - ${addr.postal_code || ''}${addr.phone ? `, Phone: ${addr.phone}` : ''}`;
    try {
      await navigator.clipboard.writeText(text);
      setCopiedId(order.id);
      setTimeout(() => setCopiedId(null), 2000);
    } catch {
      // ignore
    }
  };

  const handleDownloadInvoice = async (orderId) => {
    try {
      const res = await downloadInvoice(orderId);
      const blob = new Blob([res.data], { type: 'application/pdf' });
      const url = window.URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `soham-gifting-invoice-${orderId}.pdf`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Invoice download failed', err);
    }
  };

  const handleReorder = async (order) => {
    if (!order.items?.length) return;
    setReorderingId(order.id);
    try {
      for (const item of order.items) {
        const prodId = item.product || item.product_details?.id;
        if (prodId) {
          await addToCart(prodId, item.quantity || 1);
        }
      }
      navigate('/cart');
    } finally {
      setReorderingId(null);
    }
  };

  if (loading) {
    return (
      <div className="pt-40 pb-40 text-center bg-[#F9FAFB] min-h-screen flex flex-col items-center justify-center">
        <div className="w-16 h-16 border-4 border-[#D71656] border-t-transparent rounded-full animate-spin mb-6" />
        <h2 className="text-2xl font-bold text-[#0E172D]">Loading Your History...</h2>
      </div>
    );
  }

  return (
    <div className="pt-8 md:pt-12 pb-16 bg-[#F7F8FC] min-h-screen text-[#0E172D]">
      <div className="container-custom px-4 sm:px-6 lg:px-8">
        {/* Breadcrumb */}
        <nav aria-label="Breadcrumb" className="flex items-center gap-1.5 text-xs text-slate-500 mb-5">
          <Link to="/" className="hover:text-[#D71656] transition-colors">Home</Link>
          <ChevronRight size={13} />
          <span className="font-semibold text-[#0E172D]">My Orders</span>
        </nav>

        {/* Header + KPI Summary */}
        <div className="flex flex-col lg:flex-row lg:items-end justify-between mb-8 gap-6">
          <div>
            <span className="text-[#D71656] font-bold uppercase tracking-widest text-xs mb-2 inline-block">
              Order History &amp; Tracking
            </span>
            <h1 className="text-3xl md:text-5xl font-bold text-[#0E172D] tracking-tight">
              My <span className="text-[#D71656]">Orders</span>
            </h1>
            <p className="text-slate-600 text-sm mt-2 max-w-lg">
              Track your corporate gifts, download invoices, and reorder past selections.
            </p>
          </div>
          <div className="grid grid-cols-3 gap-3 sm:gap-4">
            <div className="bg-white px-4 py-3 rounded-2xl border border-[#E9ECF2] shadow-sm text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Total</p>
              <p className="text-xl sm:text-2xl font-black text-[#0E172D]">{stats.total}</p>
            </div>
            <div className="bg-white px-4 py-3 rounded-2xl border border-[#E9ECF2] shadow-sm text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Active</p>
              <p className="text-xl sm:text-2xl font-black text-[#D71656]">{stats.processing}</p>
            </div>
            <div className="bg-white px-4 py-3 rounded-2xl border border-[#E9ECF2] shadow-sm text-center">
              <p className="text-[10px] font-bold uppercase tracking-wider text-slate-500">Delivered</p>
              <p className="text-xl sm:text-2xl font-black text-emerald-600">{stats.delivered}</p>
            </div>
          </div>
        </div>

        {/* Search, Status & Date Filters */}
        {orders.length > 0 && (
          <div className="bg-white p-4 rounded-2xl border border-[#E9ECF2] shadow-sm mb-8 flex flex-col sm:flex-row gap-3 items-stretch sm:items-center justify-between">
            <div className="relative flex-grow max-w-md">
              <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
              <input
                type="text"
                value={searchQuery}
                onChange={(e) => setSearchQuery(e.target.value)}
                placeholder="Search by Order ID or product name..."
                aria-label="Search orders"
                className="w-full pl-10 pr-4 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-slate-900 placeholder:text-slate-400 text-xs sm:text-sm focus:outline-none focus:border-[#D71656]"
              />
            </div>
            <div className="flex flex-wrap gap-2.5">
              <select
                value={statusFilter}
                onChange={(e) => setStatusFilter(e.target.value)}
                aria-label="Filter by order status"
                className="px-4 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-xs sm:text-sm font-semibold text-[#0E172D] focus:outline-none focus:border-[#D71656]"
              >
                <option value="ALL">All Statuses</option>
                <option value="PENDING">Pending</option>
                <option value="CONFIRMED">Confirmed</option>
                <option value="PROCESSING">Processing</option>
                <option value="SHIPPED">Shipped</option>
                <option value="DELIVERED">Delivered</option>
                <option value="CANCELLED">Cancelled</option>
              </select>
              <select
                value={dateFilter}
                onChange={(e) => setDateFilter(e.target.value)}
                aria-label="Filter by date range"
                className="px-4 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-xs sm:text-sm font-semibold text-[#0E172D] focus:outline-none focus:border-[#D71656]"
              >
                <option value="ALL">All Time</option>
                <option value="30D">Last 30 Days</option>
                <option value="90D">Last 90 Days</option>
                <option value="1Y">Last Year</option>
              </select>
            </div>
          </div>
        )}

        {filteredOrders.length === 0 ? (
          <div className="bg-white rounded-3xl p-12 md:p-20 text-center border border-slate-100 shadow-sm max-w-2xl mx-auto">
            <div className="w-20 h-20 bg-[#F9FAFB] text-slate-300 rounded-full flex items-center justify-center mx-auto mb-6">
              <ShoppingBag size={36} />
            </div>
            <h2 className="text-2xl font-bold text-[#0E172D] mb-3">
              {orders.length === 0 ? 'No Orders Placed Yet' : 'No Matching Orders Found'}
            </h2>
            <p className="text-slate-500 text-sm mb-8">
              {orders.length === 0
                ? 'Explore our curated corporate gifting catalog to place your first order.'
                : 'Try clearing your search or status filter.'}
            </p>
            <Link
              to="/products"
              className="inline-flex items-center gap-2 px-7 py-3.5 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-sm transition-colors"
            >
              Explore Gifts
            </Link>
          </div>
        ) : (
          <div className="space-y-8">
            {filteredOrders.map((order) => {
              const isCancelled = (order.status || '').toUpperCase() === 'CANCELLED';
              const activeStep = getStepIndex(order.status);

              return (
                <motion.div
                  key={order.id}
                  initial={{ opacity: 0, y: 16 }}
                  animate={{ opacity: 1, y: 0 }}
                  className="bg-white rounded-3xl p-5 sm:p-8 border border-slate-100 shadow-sm overflow-hidden"
                >
                  {/* Order Summary Header */}
                  <div className="flex flex-wrap justify-between items-start gap-4 pb-6 border-b border-slate-100">
                    <div className="flex items-center gap-4">
                      <div className="w-12 h-12 rounded-2xl bg-[#D71656]/10 text-[#D71656] flex items-center justify-center shrink-0">
                        <Package size={24} />
                      </div>
                      <div>
                        <div className="flex items-center gap-2.5 flex-wrap">
                          <span className="font-bold text-lg sm:text-xl text-[#0E172D]">
                            Order #{order.id}
                          </span>
                          <span
                            className={`px-3 py-0.5 rounded-full text-[10px] font-black uppercase tracking-widest border ${getStatusColor(
                              order.status
                            )}`}
                          >
                            {order.status}
                          </span>
                        </div>
                        <div className="flex items-center gap-1.5 text-xs text-slate-500 font-medium mt-1">
                          <Clock size={12} />
                          {new Date(order.created_at).toLocaleDateString('en-IN', {
                            day: 'numeric',
                            month: 'short',
                            year: 'numeric',
                          })}
                        </div>
                      </div>
                    </div>

                    <div className="flex items-center gap-4 ml-auto">
                      <div className="text-right">
                        <p className="text-[10px] text-slate-400 font-bold uppercase tracking-widest">
                          Total Amount
                        </p>
                        <p className="text-2xl font-black text-[#0E172D]">
                          ₹{parseFloat(order.total_amount || 0).toLocaleString('en-IN')}
                        </p>
                      </div>
                    </div>
                  </div>

                  {/* Order Tracking Timeline */}
                  <div className="py-6 border-b border-slate-100">
                    {isCancelled ? (
                      <div className="flex items-center gap-3 p-4 rounded-2xl bg-rose-50 border border-rose-200 text-rose-700 text-sm font-semibold">
                        <XCircle size={20} className="shrink-0" />
                        <span>This order was cancelled.</span>
                      </div>
                    ) : (
                      <div className="grid grid-cols-1 lg:grid-cols-4 gap-4 border-l-2 border-slate-200 pl-4 lg:border-l-0 lg:pl-0">
                        {TIMELINE_STEPS.map((step, idx) => {
                          const isCompleted = idx < activeStep || (idx === 3 && activeStep === 3);
                          const isCurrent = idx === activeStep && !isCompleted;
                          return (
                            <div key={step.key} className="flex lg:flex-col items-start gap-3">
                              <div className="flex items-center gap-2 w-full">
                                <span
                                  className={`w-8 h-8 rounded-full flex items-center justify-center text-xs font-black shrink-0 ${
                                    isCompleted
                                      ? 'bg-emerald-600 text-white'
                                      : isCurrent
                                      ? 'bg-[#D71656] text-white ring-4 ring-[#D71656]/20'
                                      : 'bg-slate-100 text-slate-400'
                                  }`}
                                >
                                  {isCompleted ? <CheckCircle2 size={16} /> : step.num}
                                </span>
                                {idx < TIMELINE_STEPS.length - 1 && (
                                  <div
                                    className={`hidden lg:block h-0.5 flex-grow ${
                                      idx < activeStep ? 'bg-emerald-500' : 'bg-slate-200'
                                    }`}
                                  />
                                )}
                              </div>
                              <div>
                                <p
                                  className={`text-xs sm:text-sm font-bold ${
                                    isCompleted || isCurrent ? 'text-[#0E172D]' : 'text-slate-400'
                                  }`}
                                >
                                  {step.label}
                                </p>
                                <p className="text-[11px] text-slate-500">{step.desc}</p>
                              </div>
                            </div>
                          );
                        })}
                      </div>
                    )}
                  </div>

                  {/* Product Manifest */}
                  <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4 py-6">
                    {(order.items || []).map((item) => (
                      <div
                        key={item.id}
                        className="flex gap-3.5 p-3.5 rounded-2xl bg-[#F9FAFB] border border-slate-100 items-center"
                      >
                        <div className="w-16 h-16 rounded-xl bg-white p-1.5 shrink-0 border border-slate-100 flex items-center justify-center">
                          <img
                            src={
                              getImageUrl(item.product_details?.image) ||
                              'https://images.unsplash.com/photo-1513201099705-a9746e1e201f?auto=format&fit=crop&w=400&q=80'
                            }
                            alt={item.product_details?.name || 'Product'}
                            className="w-full h-full object-contain"
                          />
                        </div>
                        <div className="min-w-0 flex-grow">
                          <h4 className="font-bold text-xs sm:text-sm text-[#0E172D] truncate">
                            {item.product_details?.name || item.product_name}
                          </h4>
                          <p className="text-xs text-slate-500 mt-0.5">
                            Qty: {item.quantity} × ₹{item.price}
                          </p>
                          {item.customization_text && (
                            <div className="mt-1 flex items-center gap-1 text-[10px] font-bold text-[#D71656] truncate">
                              <Wand2 size={10} />
                              <span className="truncate">"{item.customization_text}"</span>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>

                  {/* Delivery Info & Actions */}
                  <div className="pt-5 border-t border-slate-100 flex flex-col lg:flex-row lg:items-center justify-between gap-4">
                    {order.address_details ? (
                      <div className="flex items-start gap-2.5 text-xs text-slate-600">
                        <MapPin size={15} className="text-[#D71656] shrink-0 mt-0.5" />
                        <div>
                          <span className="font-bold text-[#0E172D]">
                            {order.address_details.full_name}
                          </span>{' '}
                          — {order.address_details.street_address}, {order.address_details.city},{' '}
                          {order.address_details.state} - {order.address_details.postal_code}
                          <button
                            type="button"
                            onClick={() => handleCopyAddress(order)}
                            className="ml-2 inline-flex items-center gap-1 text-[11px] font-bold text-[#D71656] hover:underline"
                          >
                            {copiedId === order.id ? <Check size={12} /> : <Copy size={12} />}
                            {copiedId === order.id ? 'Copied' : 'Copy'}
                          </button>
                        </div>
                      </div>
                    ) : (
                      <div />
                    )}

                    <div className="flex flex-wrap items-center gap-2.5">
                      <button
                        type="button"
                        onClick={() =>
                          setExpandedOrderId((prev) => (prev === order.id ? null : order.id))
                        }
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-xs font-bold text-[#0E172D] hover:border-[#D71656] hover:text-[#D71656] transition-colors"
                      >
                        {expandedOrderId === order.id ? (
                          <>
                            Hide Details <ChevronUp size={14} />
                          </>
                        ) : (
                          <>
                            View Details <ChevronDown size={14} />
                          </>
                        )}
                      </button>
                      {!['PENDING', 'CANCELLED'].includes((order.status || '').toUpperCase()) && (
                        <button
                          type="button"
                          onClick={() => handleDownloadInvoice(order.id)}
                          className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F9FAFB] border border-slate-200 text-xs font-bold text-[#0E172D] hover:border-[#D71656] hover:text-[#D71656] transition-colors"
                        >
                          <Download size={14} />
                          Invoice
                        </button>
                      )}
                      <button
                        type="button"
                        onClick={() => handleReorder(order)}
                        disabled={reorderingId === order.id}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#0E172D] text-white text-xs font-bold hover:bg-[#D71656] transition-colors disabled:opacity-50"
                      >
                        <RotateCcw size={14} />
                        {reorderingId === order.id ? 'Adding...' : 'Reorder'}
                      </button>
                      <a
                        href={`https://wa.me/918657631208?text=${encodeURIComponent(
                          `Hi, I need support regarding Order #${order.id}.`
                        )}`}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#D71656]/10 text-[#D71656] text-xs font-bold hover:bg-[#D71656] hover:text-white transition-colors"
                      >
                        <MessageCircle size={14} />
                        Support
                      </a>
                    </div>
                  </div>
                </motion.div>
              );
            })}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyOrders;
