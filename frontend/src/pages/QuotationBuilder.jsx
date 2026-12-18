import { useState, useEffect } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { Search, Plus, Trash2, FileText, ArrowRight, CheckCircle2, Package } from 'lucide-react';
import api, { fetchProducts, getImageUrl } from '../api';

const QuotationBuilder = () => {
  const [searchQuery, setSearchQuery] = useState('');
  const [searchResults, setSearchResults] = useState([]);
  const [selectedItems, setSelectedItems] = useState([]);
  const [form, setForm] = useState({
    company_name: '',
    contact_name: '',
    email: '',
    phone: '',
    delivery_city: '',
    expected_delivery_date: '',
    customization_notes: '',
  });
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState('');
  const [createdQuote, setCreatedQuote] = useState(null);
  const navigate = useNavigate();

  useEffect(() => {
    const timer = setTimeout(async () => {
      if (searchQuery.trim().length < 2) {
        setSearchResults([]);
        return;
      }
      try {
        const res = await fetchProducts({ search: searchQuery.trim() });
        setSearchResults((res.data?.results || res.data || []).slice(0, 8));
      } catch {
        setSearchResults([]);
      }
    }, 300);
    return () => clearTimeout(timer);
  }, [searchQuery]);

  const addProduct = (product) => {
    setSelectedItems((prev) => {
      if (prev.some((i) => i.product.id === product.id)) return prev;
      return [...prev, { product, quantity: 25, notes: '' }];
    });
    setSearchQuery('');
    setSearchResults([]);
  };

  const updateItem = (productId, field, value) => {
    setSelectedItems((prev) =>
      prev.map((i) => (i.product.id === productId ? { ...i, [field]: value } : i))
    );
  };

  const removeItem = (productId) => {
    setSelectedItems((prev) => prev.filter((i) => i.product.id !== productId));
  };

  const handleSubmit = async (e) => {
    e.preventDefault();
    if (selectedItems.length === 0) {
      setError('Please add at least one product to your quotation.');
      return;
    }
    setSubmitting(true);
    setError('');
    try {
      const payload = {
        ...form,
        items: selectedItems.map((i) => ({
          product: i.product.id,
          quantity: Math.max(1, parseInt(i.quantity, 10) || 1),
          notes: i.notes,
        })),
      };
      const res = await api.post('/quotations/', payload);
      setCreatedQuote(res.data);
    } catch (err) {
      setError(err.response?.data?.error || 'Could not submit quotation. Please check all fields.');
    } finally {
      setSubmitting(false);
    }
  };

  if (createdQuote) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] pt-24 pb-20 px-4 flex items-center justify-center">
        <div className="bg-white rounded-3xl p-8 sm:p-12 max-w-lg w-full text-center border border-[#E9ECF2] shadow-sm">
          <div className="w-16 h-16 rounded-full bg-emerald-100 text-emerald-600 flex items-center justify-center mx-auto mb-5">
            <CheckCircle2 size={32} />
          </div>
          <span className="text-xs font-bold uppercase tracking-widest text-[#D71656]">
            Quotation Submitted
          </span>
          <h1 className="text-2xl sm:text-3xl font-bold text-[#0E172D] mt-2 mb-3">
            {createdQuote.quote_number}
          </h1>
          <p className="text-sm text-slate-600 mb-8">
            Your multi-product quotation request has been saved. Our corporate team will review and respond shortly.
          </p>
          <div className="flex flex-col sm:flex-row gap-3 justify-center">
            <button
              type="button"
              onClick={() => navigate('/my-quotations')}
              className="px-6 py-3 rounded-xl bg-[#0E172D] text-white font-bold text-sm hover:bg-[#D71656] transition-colors"
            >
              View My Quotations
            </button>
            <Link
              to="/products"
              className="px-6 py-3 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-[#0E172D] font-bold text-sm hover:border-[#D71656]"
            >
              Browse Catalog
            </Link>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] pt-10 pb-20 text-[#0E172D]">
      <div className="container-custom px-4 sm:px-6 lg:px-8">
        <div className="mb-8">
          <span className="text-xs font-bold uppercase tracking-widest text-[#D71656]">
            B2B Corporate Gifting
          </span>
          <h1 className="text-3xl sm:text-4xl font-bold mt-1">
            Multi-Product <span className="text-[#D71656]">Quotation Builder</span>
          </h1>
          <p className="text-sm text-slate-600 mt-2">
            Select multiple products, specify quantities and customization notes, and request a consolidated quote.
          </p>
        </div>

        <div className="grid lg:grid-cols-12 gap-8">
          {/* Left: Product Search & Selected Items */}
          <div className="lg:col-span-7 space-y-6">
            <div className="bg-white p-5 rounded-2xl border border-[#E9ECF2] shadow-sm relative">
              <label className="text-xs font-bold uppercase tracking-wider text-slate-500 block mb-2">
                Add Products to Quote
              </label>
              <div className="relative">
                <Search size={16} className="absolute left-3.5 top-1/2 -translate-y-1/2 text-slate-400" />
                <input
                  type="text"
                  value={searchQuery}
                  onChange={(e) => setSearchQuery(e.target.value)}
                  placeholder="Search products by name or SKU..."
                  className="w-full pl-10 pr-4 py-3 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-slate-900 placeholder:text-slate-400 text-sm focus:outline-none focus:border-[#D71656]"
                />
              </div>
              {searchResults.length > 0 && (
                <div className="mt-2 border border-[#E9ECF2] rounded-xl bg-white divide-y divide-slate-100 max-h-64 overflow-y-auto">
                  {searchResults.map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => addProduct(p)}
                      className="w-full p-3 flex items-center justify-between gap-3 hover:bg-[#F7F8FC] text-left"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getImageUrl(p.image)}
                          alt={p.name}
                          className="w-10 h-10 object-contain rounded-lg bg-white border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0E172D] truncate">{p.name}</p>
                          <p className="text-xs text-slate-500">
                            {parseFloat(p.discount_price || p.price || 0) <= 0
                              ? 'Price on Request'
                              : `₹${p.discount_price || p.price}`}
                          </p>
                        </div>
                      </div>
                      <Plus size={16} className="text-[#D71656] shrink-0" />
                    </button>
                  ))}
                </div>
              )}
            </div>

            <div className="bg-white p-5 rounded-2xl border border-[#E9ECF2] shadow-sm">
              <h2 className="text-lg font-bold mb-4 flex items-center gap-2">
                <FileText size={18} className="text-[#D71656]" />
                Selected Products ({selectedItems.length})
              </h2>
              {selectedItems.length === 0 ? (
                <div className="py-12 text-center text-slate-500 text-sm">
                  <Package size={32} className="mx-auto mb-2 text-slate-300" />
                  Search and add products above to build your quotation.
                </div>
              ) : (
                <div className="space-y-4">
                  {selectedItems.map(({ product, quantity, notes }) => (
                    <div
                      key={product.id}
                      className="p-4 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] flex flex-col sm:flex-row gap-4 items-start sm:items-center justify-between"
                    >
                      <div className="flex items-center gap-3 min-w-0">
                        <img
                          src={getImageUrl(product.image)}
                          alt={product.name}
                          className="w-14 h-14 object-contain rounded-xl bg-white p-1 border border-slate-100 shrink-0"
                        />
                        <div className="min-w-0">
                          <p className="text-sm font-bold text-[#0E172D] truncate">{product.name}</p>
                          <p className="text-xs text-slate-500">SKU: {product.sku || 'N/A'}</p>
                        </div>
                      </div>
                      <div className="flex items-center gap-2 w-full sm:w-auto">
                        <input
                          type="number"
                          min="1"
                          value={quantity}
                          onChange={(e) => updateItem(product.id, 'quantity', e.target.value)}
                          aria-label={`Quantity for ${product.name}`}
                          className="w-20 px-3 py-2 rounded-lg bg-white border border-[#E9ECF2] text-sm font-bold text-center"
                        />
                        <input
                          type="text"
                          value={notes}
                          onChange={(e) => updateItem(product.id, 'notes', e.target.value)}
                          placeholder="Branding note"
                          className="flex-grow sm:w-36 px-3 py-2 rounded-lg bg-white border border-[#E9ECF2] text-xs"
                        />
                        <button
                          type="button"
                          onClick={() => removeItem(product.id)}
                          aria-label={`Remove ${product.name}`}
                          className="p-2 text-slate-400 hover:text-red-500"
                        >
                          <Trash2 size={16} />
                        </button>
                      </div>
                    </div>
                  ))}
                </div>
              )}
            </div>
          </div>

          {/* Right: Company & Delivery Form */}
          <form onSubmit={handleSubmit} className="lg:col-span-5 bg-white p-6 rounded-2xl border border-[#E9ECF2] shadow-sm space-y-4 h-fit">
            <h2 className="text-lg font-bold mb-2">Company &amp; Delivery Details</h2>
            {[
              { name: 'company_name', label: 'Company Name *', type: 'text', required: true },
              { name: 'contact_name', label: 'Contact Person *', type: 'text', required: true },
              { name: 'email', label: 'Business Email *', type: 'email', required: true },
              { name: 'phone', label: 'Phone Number *', type: 'tel', required: true },
              { name: 'delivery_city', label: 'Delivery City / PIN', type: 'text', required: false },
              { name: 'expected_delivery_date', label: 'Expected Delivery Date', type: 'date', required: false },
            ].map((f) => (
              <div key={f.name}>
                <label className="block text-xs font-bold text-slate-600 mb-1">{f.label}</label>
                <input
                  type={f.type}
                  required={f.required}
                  value={form[f.name]}
                  onChange={(e) => setForm((prev) => ({ ...prev, [f.name]: e.target.value }))}
                  className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-sm focus:outline-none focus:border-[#D71656]"
                />
              </div>
            ))}
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Customization Requirements</label>
              <textarea
                rows="3"
                value={form.customization_notes}
                onChange={(e) => setForm((prev) => ({ ...prev, customization_notes: e.target.value }))}
                placeholder="Logo placement, packaging, or special instructions..."
                className="w-full px-3.5 py-2.5 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-sm focus:outline-none focus:border-[#D71656]"
              />
            </div>

            {error && (
              <div role="alert" className="p-3 rounded-xl bg-red-50 border border-red-200 text-red-700 text-xs font-medium">
                {error}
              </div>
            )}

            <button
              type="submit"
              disabled={submitting}
              className="w-full py-3.5 rounded-xl bg-[#D71656] hover:bg-[#A00E3E] text-white font-bold text-sm flex items-center justify-center gap-2 transition-colors disabled:opacity-50"
            >
              {submitting ? 'Submitting...' : 'Submit Quotation Request'}
              <ArrowRight size={16} />
            </button>
          </form>
        </div>
      </div>
    </div>
  );
};

export default QuotationBuilder;
