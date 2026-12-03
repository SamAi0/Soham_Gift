import { useState, useEffect, useRef, useMemo } from 'react';
import { useNavigate, Link } from 'react-router-dom';
import api from '../api';
import { useCart } from '../context/CartContext';
import { useAuth } from '../context/AuthContext';
import { MapPin, CreditCard, ShieldCheck, ArrowRight, CheckCircle2, ChevronLeft, Plus, Globe, Lock } from 'lucide-react';
import { motion, AnimatePresence } from 'framer-motion';

const Checkout = () => {
  const { cart, fetchCart } = useCart();
  const { user } = useAuth();
  const [addresses, setAddresses] = useState([]);
  const [selectedAddress, setSelectedAddress] = useState(null);
  const [isProcessing, setIsProcessing] = useState(false);
  const [orderComplete, setOrderComplete] = useState(false);

  const [couponCode, setCouponCode] = useState("");
  const [appliedCoupon, setAppliedCoupon] = useState(null);
  const [couponError, setCouponError] = useState("");

  const navigate = useNavigate();
  const initialized = useRef(false);

  const [newAddress, setNewAddress] = useState({
    street_address: '',
    city: '',
    state: '',
    pincode: ''
  });
  const [pincodeError, setPincodeError] = useState("");
  const [isValidatingPincode, setIsValidatingPincode] = useState(false);
  const [checkoutError, setCheckoutError] = useState("");

  async function fetchAddresses() {
    try {
      const { data } = await api.get('orders/addresses/');
      setAddresses(data);
      if (data.length > 0) setSelectedAddress(data[0].id);
    } catch {
      console.error("Error fetching addresses");
    }
  }

  useEffect(() => {
    if (!initialized.current) {
      initialized.current = true;
      fetchAddresses();
      window.scrollTo(0, 0);
    }
  }, []);

  const summary = useMemo(() => {
    if (!cart) return { subtotal: 0, tax: 0, shipping: 0, discount: 0, total: 0 };
    
    const subtotal = Number(cart.total_price) || 0;
    const shipping = subtotal > 5000 ? 0 : 250;
    const discount = appliedCoupon ? Number((subtotal * (appliedCoupon.discount_percent / 100)).toFixed(2)) : 0;
    const taxableSubtotal = subtotal - discount;
    const tax = Number((taxableSubtotal * 0.18).toFixed(2));
    
    return {
      subtotal,
      tax,
      shipping,
      discount,
      total: taxableSubtotal + tax + shipping
    };
  }, [cart, appliedCoupon]);

  const handleApplyCoupon = async () => {
    if (!couponCode) return;
    try {
      const res = await api.get(`orders/coupons/validate/?code=${couponCode}`);
      setAppliedCoupon(res.data);
      setCouponError("");
    } catch {
      setCouponError("Invalid or expired coupon.");
      setAppliedCoupon(null);
    }
  };

  const validatePincode = async (code) => {
    if (code.length === 6) {
      setIsValidatingPincode(true);
      try {
        const res = await api.get(`orders/check-pincode/?pincode=${code}`);
        if (!res.data.is_serviceable) {
          setPincodeError("Delivery available only in Maharashtra.");
        } else {
          setPincodeError("");
        }
      } catch {
        setPincodeError("Error validating pincode.");
      } finally {
        setIsValidatingPincode(false);
      }
    } else if (code.length > 0 && code.length < 6) {
      setPincodeError("Pincode must be 6 digits.");
    } else {
      setPincodeError("");
    }
  };

  const handleAddAddress = async (e) => {
    e.preventDefault();
    if (pincodeError) return;
    
    try {
      const res = await api.post('orders/addresses/', newAddress);
      setAddresses([...addresses, res.data]);
      setSelectedAddress(res.data.id);
      setNewAddress({ street_address: '', city: '', state: '', pincode: '' });
      setPincodeError("");
    } catch (err) {
      console.error("Error adding address", err);
      if (err.response?.data?.pincode) {
        setPincodeError(err.response.data.pincode[0]);
      }
    }
  };

  const loadRazorpay = () => {
    return new Promise((resolve) => {
      const script = document.createElement('script');
      script.src = 'https://checkout.razorpay.com/v1/checkout.js';
      script.onload = () => resolve(true);
      script.onerror = () => resolve(false);
      document.body.appendChild(script);
    });
  };

  const [paymentMethod, setPaymentMethod] = useState('ONLINE');

  const handleCheckout = async () => {
    setCheckoutError("");
    if (!selectedAddress) {
      setCheckoutError("Please select or add a shipping address.");
      return;
    }

    const addr = addresses.find(a => a.id === selectedAddress);
    if (addr && addr.pincode) {
      setIsProcessing(true);
      try {
        const checkRes = await api.get(`orders/check-pincode/?pincode=${addr.pincode}`);
        if (!checkRes.data.is_serviceable) {
          setCheckoutError("The selected address is not serviceable yet. Please choose a different address.");
          setIsProcessing(false);
          return;
        }
      } catch (err) {
        console.error("Pincode check failed", err);
      } finally {
        setIsProcessing(false);
      }
    }

    setIsProcessing(true);
    try {
      if (paymentMethod === 'ONLINE') {
        const res = await loadRazorpay();
        if (!res) {
          setCheckoutError("Razorpay SDK failed to load. Please check your internet connection.");
          setIsProcessing(false);
          return;
        }

        const orderRes = await api.post('orders/create-order/', {
          address_id: selectedAddress,
          payment_method: 'ONLINE',
          coupon_code: couponCode
        });

        const { razorpay_order_id, amount, key, order_id } = orderRes.data;

        const options = {
          key: key,
          amount: amount * 100,
          currency: "INR",
          name: "Soham Gift",
          description: `Order #${order_id}`,
          image: `${window.location.origin}/logo.png`, 
          order_id: razorpay_order_id,
          handler: async function (response) {
            try {
              await api.post('orders/verify-payment/', {
                razorpay_order_id: response.razorpay_order_id,
                razorpay_payment_id: response.razorpay_payment_id,
                razorpay_signature: response.razorpay_signature,
              });
              setOrderComplete(true);
              fetchCart(); 
            } catch {
              setCheckoutError("Payment verification failed. Please contact support if amount was deducted.");
            }
          },
          prefill: {
            name: user?.username || "Valued Customer", 
            email: user?.email || "",
          },
          theme: {
            color: "#D91656",
          },
          modal: {
            ondismiss: () => {
              setIsProcessing(false);
            },
          },
        };

        const rzp1 = new window.Razorpay(options);
        rzp1.on('payment.failed', (response) => {
          setIsProcessing(false);
          setCheckoutError(response?.error?.description || "Payment failed. Please try again.");
        });
        rzp1.open();
      } else {
        // Cash on Delivery
        await api.post('orders/create-order/', {
          address_id: selectedAddress,
          payment_method: 'COD',
          coupon_code: couponCode
        });
        setOrderComplete(true);
        fetchCart();
      }
    } catch (err) {
      console.error("Checkout initiation failed", err);
      const errorMessage = err.response?.data?.error || "Error starting checkout process";
      setCheckoutError(errorMessage);
    } finally {
      setIsProcessing(false);
    }
  };

  if (orderComplete) {
    return (
      <div className="pt-40 pb-40 text-center bg-slate-50 min-h-screen flex flex-col items-center justify-center px-4">
        <motion.div 
          initial={{ opacity: 0, scale: 0.5 }}
          animate={{ opacity: 1, scale: 1 }}
          className="w-32 h-32 bg-green-100 text-green-600 rounded-full flex items-center justify-center mb-8 shadow-lg shadow-green-100/50"
        >
          <CheckCircle2 size={64} />
        </motion.div>
        <h2 className="text-4xl md:text-5xl font-bold text-slate-900 mb-4 tracking-tight">Order Confirmed!</h2>
        <p className="text-slate-500 text-lg mb-12 max-w-md mx-auto font-light leading-relaxed">
          Your transaction was successful. We've started preparing your premium gifts for dispatch. You'll receive a confirmation email shortly.
        </p>
        <div className="flex flex-col sm:flex-row gap-4">
           <button 
               onClick={() => navigate('/products')}
               className="btn-primary px-10 py-5 text-lg shadow-2xl shadow-primary/30"
           >
             Continue Gifting
           </button>
           <button 
               onClick={() => navigate('/orders')}
               className="btn-secondary px-10 py-5 text-lg"
           >
             View My Orders
           </button>
        </div>
      </div>
    );
  }

  return (
    <div className="pt-6 md:pt-10 pb-16 bg-slate-50 min-h-screen">
      <div className="container-wide px-3 sm:px-8 lg:px-12">
        <div className="flex flex-wrap items-center justify-between gap-3 mb-6 sm:mb-10">
          <h1 className="text-2xl sm:text-4xl md:text-5xl font-bold text-slate-900 tracking-tight">Secure <span className="text-primary">Checkout</span></h1>
          <Link to="/cart" className="text-slate-500 hover:text-primary font-bold text-xs sm:text-sm flex items-center gap-1.5 transition-colors">
            <ChevronLeft size={16} /> Return to Cart
          </Link>
        </div>

        <div className="grid lg:grid-cols-12 gap-6 lg:gap-12 items-start">
          <div className="lg:col-span-8 space-y-6 sm:space-y-10">
            {/* Address Selection */}
            <motion.section 
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               className="bg-white rounded-2xl md:rounded-[2.5rem] p-5 sm:p-8 md:p-12 shadow-premium border border-slate-100"
            >
              <div className="flex items-center gap-4 mb-10">
                <div className="w-12 h-12 rounded-2xl bg-primary/10 text-primary flex items-center justify-center">
                   <MapPin size={24} />
                </div>
                <div>
                   <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Delivery Logistics</h2>
                   <p className="text-xs text-slate-400 font-medium">Where should we dispatch your premium gifts?</p>
                </div>
              </div>

              <div className="grid md:grid-cols-2 gap-6 mb-12">
                <AnimatePresence>
                  {addresses.map((addr) => (
                    <motion.div 
                      key={addr.id}
                      layout
                      onClick={() => setSelectedAddress(addr.id)}
                      className={`p-8 rounded-[2rem] border-2 cursor-pointer transition-all duration-300 relative group overflow-hidden ${
                          selectedAddress === addr.id ? 'border-primary bg-primary/5' : 'border-slate-50 bg-slate-50 hover:border-slate-200'
                      }`}
                    >
                      {selectedAddress === addr.id && (
                        <div className="absolute top-4 right-4 text-primary">
                           <CheckCircle2 size={20} />
                        </div>
                      )}
                      <p className="font-bold text-slate-900 mb-2 leading-tight">{addr.street_address}</p>
                      <p className="text-xs text-slate-500 font-medium">{addr.city}, {addr.state} - {addr.pincode}</p>
                    </motion.div>
                  ))}
                </AnimatePresence>
                
                <button 
                  onClick={() => document.getElementById('new-address-form').scrollIntoView({ behavior: 'smooth' })}
                  className="p-8 rounded-[2rem] border-2 border-dashed border-slate-200 flex flex-col items-center justify-center gap-3 text-slate-400 hover:text-primary hover:border-primary transition-all group"
                >
                   <div className="w-10 h-10 rounded-full bg-slate-100 flex items-center justify-center group-hover:bg-primary group-hover:text-white transition-all">
                      <Plus size={20} />
                   </div>
                   <span className="text-sm font-bold uppercase tracking-widest">New Address</span>
                </button>
              </div>

              <form id="new-address-form" onSubmit={handleAddAddress} className="space-y-6 pt-10 border-t border-slate-100">
                <h3 className="text-lg font-bold text-slate-900 mb-6 flex items-center gap-2">
                   Add a New Delivery Point
                </h3>
                <div className="space-y-4">
                  <input 
                    type="text" 
                    placeholder="Full Street Address / Office Building / Unit No." 
                    className="w-full px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary focus:outline-none transition-all text-slate-700 font-medium"
                    value={newAddress.street_address}
                    onChange={(e) => setNewAddress({...newAddress, street_address: e.target.value})}
                    required
                  />
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
                      <input 
                          type="text" 
                          placeholder="City" 
                          className="px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary focus:outline-none transition-all text-slate-700 font-medium"
                          value={newAddress.city}
                          onChange={(e) => setNewAddress({...newAddress, city: e.target.value})}
                          required
                      />
                      <input 
                          type="text" 
                          placeholder="State" 
                          className="px-6 py-5 bg-slate-50 border border-slate-100 rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary focus:outline-none transition-all text-slate-700 font-medium"
                          value={newAddress.state}
                          onChange={(e) => setNewAddress({...newAddress, state: e.target.value})}
                          required
                      />
                      <div className="relative">
                        <input 
                            type="text" 
                            placeholder="Pincode" 
                            maxLength={6}
                            className={`w-full px-6 py-5 bg-slate-50 border rounded-2xl focus:bg-white focus:ring-4 focus:ring-primary/5 focus:border-primary focus:outline-none transition-all text-slate-700 font-medium ${
                              pincodeError ? 'border-red-500' : 'border-slate-100'
                            }`}
                            value={newAddress.pincode}
                            onChange={(e) => {
                              const val = e.target.value.replace(/\D/g, '');
                              setNewAddress({...newAddress, pincode: val});
                              validatePincode(val);
                            }}
                            required
                        />
                        {isValidatingPincode && (
                          <div className="absolute right-4 top-1/2 -translate-y-1/2">
                            <div className="w-4 h-4 border-2 border-primary/30 border-t-primary rounded-full animate-spin"></div>
                          </div>
                        )}
                        {pincodeError && (
                          <p className="text-red-500 text-[10px] font-bold mt-2 ml-2 uppercase tracking-tight">{pincodeError}</p>
                        )}
                      </div>
                  </div>
                </div>
                <button 
                  type="submit" 
                  disabled={!!pincodeError || isValidatingPincode}
                  className="btn-secondary px-8 py-4 text-sm disabled:opacity-50 disabled:cursor-not-allowed"
                >
                  {isValidatingPincode ? 'Validating...' : 'Save & Select Address'}
                </button>
              </form>
            </motion.section>


            {/* Payment Method Selection */}
            <motion.section 
               initial={{ opacity: 0, y: 20 }}
               animate={{ opacity: 1, y: 0 }}
               transition={{ delay: 0.1 }}
               className="bg-white rounded-[3rem] p-8 md:p-12 shadow-premium border border-slate-100"
            >
               <div className="flex items-center gap-4 mb-10">
                 <div className="w-12 h-12 rounded-2xl bg-blue-50 text-blue-600 flex items-center justify-center">
                    <CreditCard size={24} />
                 </div>
                 <div>
                    <h2 className="text-2xl font-bold text-slate-900 tracking-tight">Payment Method</h2>
                    <p className="text-xs text-slate-400 font-medium">Choose how you'd like to pay for your order.</p>
                 </div>
               </div>

               <div className="grid md:grid-cols-2 gap-6">
                  <div 
                    onClick={() => setPaymentMethod('ONLINE')}
                    className={`p-6 rounded-[2rem] border-2 cursor-pointer transition-all duration-300 flex items-center gap-4 ${
                      paymentMethod === 'ONLINE' ? 'border-primary bg-primary/5' : 'border-slate-50 bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${paymentMethod === 'ONLINE' ? 'border-primary' : 'border-slate-300'}`}>
                       {paymentMethod === 'ONLINE' && <div className="w-3 h-3 bg-primary rounded-full"></div>}
                    </div>
                    <div>
                       <p className="font-bold text-slate-900">Online Payment</p>
                       <p className="text-xs text-slate-500">Cards, UPI, Netbanking</p>
                    </div>
                  </div>

                  <div 
                    onClick={() => setPaymentMethod('COD')}
                    className={`p-6 rounded-[2rem] border-2 cursor-pointer transition-all duration-300 flex items-center gap-4 ${
                      paymentMethod === 'COD' ? 'border-primary bg-primary/5' : 'border-slate-50 bg-slate-50 hover:border-slate-200'
                    }`}
                  >
                    <div className={`w-6 h-6 rounded-full border-2 flex items-center justify-center ${paymentMethod === 'COD' ? 'border-primary' : 'border-slate-300'}`}>
                       {paymentMethod === 'COD' && <div className="w-3 h-3 bg-primary rounded-full"></div>}
                    </div>
                    <div>
                       <p className="font-bold text-slate-900">Cash on Delivery</p>
                       <p className="text-xs text-slate-500">Pay when you receive</p>
                    </div>
                  </div>
               </div>

               {paymentMethod === 'ONLINE' && (
                 <div className="mt-8 flex flex-col md:flex-row items-center gap-8 p-8 rounded-[2rem] bg-slate-50 border border-slate-100">
                    <div className="w-20 h-20 bg-white rounded-3xl flex items-center justify-center shadow-sm">
                       <img src="https://razorpay.com/assets/razorpay-glyph.svg" className="w-10 h-10" alt="Razorpay" />
                    </div>
                    <div className="text-center md:text-left flex-grow">
                      <p className="text-xl font-bold text-slate-900 mb-1">Razorpay Secure Integration</p>
                      <p className="text-sm text-slate-500 font-medium">Global encrypted gateway for secure transactions.</p>
                    </div>
                 </div>
               )}
            </motion.section>

          </div>

          {/* Right Sidebar: Summary */}
          <div className="lg:col-span-4 lg:sticky lg:top-32">
            <motion.div 
               initial={{ opacity: 0, x: 20 }}
               animate={{ opacity: 1, x: 0 }}
               className="bg-slate-900 rounded-[3rem] p-10 text-white shadow-3xl relative overflow-hidden"
            >
              <div className="absolute top-0 right-0 w-32 h-32 bg-primary/20 rounded-full blur-3xl"></div>
              
              <h2 className="text-2xl font-bold mb-10 tracking-tight">Final Summary</h2>
              
              <div className="space-y-6 mb-10">
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">Items Subtotal</span>
                  <span className="text-white font-bold">₹{summary.subtotal.toFixed(2)}</span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">Shipping Charges</span>
                  <span className={summary.shipping === 0 ? "text-green-400 font-bold tracking-widest text-[10px] uppercase" : "text-white font-bold"}>
                    {summary.shipping === 0 ? "Complimentary" : `₹${summary.shipping.toFixed(2)}`}
                  </span>
                </div>
                <div className="flex justify-between items-center text-slate-400">
                  <span className="text-sm font-medium">GST (18%)</span>
                  <span className="text-white font-bold">₹{summary.tax.toFixed(2)}</span>
                </div>
                {appliedCoupon && (
                   <div className="flex justify-between items-center text-green-400">
                      <span className="text-sm font-medium">Coupon Discount ({appliedCoupon.code})</span>
                      <span className="font-bold">− ₹{summary.discount.toFixed(2)}</span>
                   </div>
                )}
                
                {/* Coupon Input */}
                <div className="pt-6 border-t border-white/10">
                   <div className="flex gap-2">
                      <input 
                        type="text" 
                        placeholder="Coupon Code"
                        className="flex-grow bg-white/5 border border-white/10 rounded-xl px-4 py-2 text-xs focus:outline-none focus:border-primary uppercase font-black tracking-widest"
                        value={couponCode}
                        onChange={(e) => setCouponCode(e.target.value.toUpperCase())}
                      />
                      <button 
                        onClick={handleApplyCoupon}
                        className="bg-primary text-white px-4 py-2 rounded-xl text-[10px] font-black uppercase tracking-widest hover:bg-primary/80 transition-all"
                      >
                        Apply
                      </button>
                   </div>
                   {couponError && <p className="text-red-400 text-[9px] font-bold mt-2 ml-1">{couponError}</p>}
                </div>
                
                <div className="pt-6 border-t border-white/10 flex justify-between items-end">
                   <div>
                      <p className="text-[10px] font-black text-primary uppercase tracking-[0.3em] mb-1">Final Amount</p>
                      <span className="text-lg font-bold">Total Payable</span>
                   </div>
                   <span className="text-5xl font-black text-white tracking-tighter">₹{summary.total.toFixed(2)}</span>
                </div>
              </div>

              <div className="space-y-6">
                 <button 
                   onClick={handleCheckout}
                   disabled={isProcessing || !cart?.items?.length}
                   className={`btn-primary w-full py-6 text-2xl shadow-2xl shadow-primary/30 group flex items-center justify-center gap-3 ${isProcessing ? 'opacity-50 grayscale' : ''}`}
                 >
                   {isProcessing ? (
                     <>
                       <div className="w-6 h-6 border-3 border-white/30 border-t-white rounded-full animate-spin"></div>
                       Processing...
                     </>
                   ) : (
                     <>
                        {paymentMethod === 'COD' ? 'Confirm Order' : 'Pay Securely'} <ArrowRight size={24} className="group-hover:translate-x-2 transition-transform" />
                     </>
                   )}
                 </button>
                 
                 <div className="flex items-center justify-center gap-4 py-4 border-t border-white/5 mt-6">
                    <div className="flex flex-col items-center">
                       <ShieldCheck size={20} className="text-primary mb-1" />
                       <span className="text-[9px] font-black text-slate-500 uppercase">Verified</span>
                    </div>
                    <div className="w-px h-8 bg-white/5"></div>
                    <div className="flex flex-col items-center">
                       <Globe size={20} className="text-primary mb-1" />
                       <span className="text-[9px] font-black text-slate-500 uppercase">Secure</span>
                    </div>
                    <div className="w-px h-8 bg-white/5"></div>
                    <div className="flex flex-col items-center">
                       <Lock size={20} className="text-primary mb-1" />
                       <span className="text-[9px] font-black text-slate-500 uppercase">SSL 256-bit</span>
                    </div>
                 </div>
              </div>
            </motion.div>
            
            {/* Help Widget */}
            <div className="mt-8 p-8 bg-white rounded-[2.5rem] border border-slate-100 shadow-sm flex items-center gap-6">
               <div className="w-12 h-12 rounded-full bg-slate-50 flex items-center justify-center text-slate-400">
                  <ShieldCheck size={24} />
               </div>
               <div>
                  <p className="text-xs font-bold text-slate-900 mb-1">Need help with checkout?</p>
                  <p className="text-[10px] text-slate-400 font-medium">Contact our priority billing team at <span className="text-slate-900 font-bold">+91 81699 75287</span></p>
               </div>
            </div>
          </div>
        </div>
      </div>
    </div>
  );
};

export default Checkout;

