import { useState, useEffect, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { FileText, Download, CheckCircle2, XCircle, Plus } from 'lucide-react';
import api, { getImageUrl } from '../api';

const MyQuotations = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');

  const loadQuotations = useCallback(async () => {
    try {
      const res = await api.get('/quotations/');
      setQuotations(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Error loading quotations', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  const handleRespond = async (id, action) => {
    try {
      const res = await api.post(`/quotations/${id}/respond/`, { action });
      setQuotations((prev) => prev.map((q) => (q.id === id ? res.data : q)));
    } catch (err) {
      console.error('Error updating quotation', err);
    }
  };

  const handleDownload = async (q) => {
    try {
      const res = await api.get(`/quotations/${q.id}/pdf/`, { responseType: 'blob' });
      const url = window.URL.createObjectURL(new Blob([res.data]));
      const a = document.createElement('a');
      a.href = url;
      a.download = `${q.quote_number}.txt`;
      a.click();
      window.URL.revokeObjectURL(url);
    } catch (err) {
      console.error('Download failed', err);
    }
  };

  const filtered = quotations.filter((q) => filter === 'ALL' || q.status === filter);

  if (loading) {
    return (
      <div className="min-h-screen bg-[#F7F8FC] flex items-center justify-center">
        <div className="w-12 h-12 border-4 border-[#D71656] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="min-h-screen bg-[#F7F8FC] pt-10 pb-20 text-[#0E172D]">
      <div className="container-custom px-4 sm:px-6 lg:px-8">
        <div className="flex flex-col sm:flex-row sm:items-end justify-between gap-4 mb-8">
          <div>
            <span className="text-xs font-bold uppercase tracking-widest text-[#D71656]">
              B2B Portal
            </span>
            <h1 className="text-3xl sm:text-4xl font-bold mt-1">
              My <span className="text-[#D71656]">Quotations</span>
            </h1>
          </div>
          <Link
            to="/quotations/new"
            className="inline-flex items-center gap-2 px-5 py-3 rounded-xl bg-[#D71656] text-white font-bold text-xs sm:text-sm hover:bg-[#A00E3E] transition-colors"
          >
            <Plus size={16} /> New Quotation
          </Link>
        </div>

        <div className="flex flex-wrap gap-2 mb-6">
          {['ALL', 'PENDING', 'REVISED', 'APPROVED', 'REJECTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-4 py-2 rounded-xl text-xs font-bold border transition-colors ${
                filter === st
                  ? 'bg-[#0E172D] text-white border-[#0E172D]'
                  : 'bg-white text-slate-600 border-[#E9ECF2] hover:border-[#D71656]'
              }`}
            >
              {st}
            </button>
          ))}
        </div>

        {filtered.length === 0 ? (
          <div className="bg-white rounded-2xl p-12 text-center border border-[#E9ECF2]">
            <FileText size={36} className="mx-auto text-slate-300 mb-3" />
            <h2 className="text-xl font-bold mb-2">No Quotations Found</h2>
            <p className="text-sm text-slate-500 mb-6">Create a multi-product corporate quotation to get started.</p>
            <Link
              to="/quotations/new"
              className="inline-flex items-center gap-2 px-6 py-3 rounded-xl bg-[#D71656] text-white font-bold text-sm"
            >
              Build Quotation
            </Link>
          </div>
        ) : (
          <div className="space-y-5">
            {filtered.map((q) => (
              <div key={q.id} className="bg-white rounded-2xl p-6 border border-[#E9ECF2] shadow-sm">
                <div className="flex flex-wrap justify-between items-start gap-4 pb-4 border-b border-slate-100">
                  <div>
                    <div className="flex items-center gap-2.5">
                      <span className="font-bold text-lg">{q.quote_number}</span>
                      <span className="px-2.5 py-0.5 rounded-full text-[10px] font-bold uppercase bg-[#D71656]/10 text-[#D71656]">
                        {q.status}
                      </span>
                    </div>
                    <p className="text-xs text-slate-500 mt-1">
                      {q.company_name} • {new Date(q.created_at).toLocaleDateString('en-IN')}
                    </p>
                  </div>
                  <div className="text-right">
                    <p className="text-[10px] font-bold uppercase text-slate-400">Estimated Total</p>
                    <p className="text-xl font-black">₹{parseFloat(q.total_amount || 0).toLocaleString('en-IN')}</p>
                  </div>
                </div>

                <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-3 py-4">
                  {(q.items || []).map((it) => (
                    <div key={it.id} className="flex items-center gap-3 p-3 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2]">
                      <img
                        src={getImageUrl(it.product_image)}
                        alt={it.product_name}
                        className="w-12 h-12 object-contain rounded-lg bg-white p-1 border border-slate-100 shrink-0"
                      />
                      <div className="min-w-0">
                        <p className="text-xs font-bold truncate">{it.product_name}</p>
                        <p className="text-[11px] text-slate-500">Qty: {it.quantity} × ₹{it.unit_price}</p>
                      </div>
                    </div>
                  ))}
                </div>

                <div className="pt-4 border-t border-slate-100 flex flex-wrap gap-2.5 justify-end">
                  <button
                    type="button"
                    onClick={() => handleDownload(q)}
                    className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-[#F7F8FC] border border-[#E9ECF2] text-xs font-bold hover:border-[#D71656]"
                  >
                    <Download size={14} /> Download Quote
                  </button>
                  {(q.status === 'PENDING' || q.status === 'REVISED') && (
                    <>
                      <button
                        type="button"
                        onClick={() => handleRespond(q.id, 'APPROVE')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-emerald-600 text-white text-xs font-bold"
                      >
                        <CheckCircle2 size={14} /> Accept
                      </button>
                      <button
                        type="button"
                        onClick={() => handleRespond(q.id, 'REJECT')}
                        className="inline-flex items-center gap-1.5 px-4 py-2 rounded-xl bg-rose-600 text-white text-xs font-bold"
                      >
                        <XCircle size={14} /> Reject
                      </button>
                    </>
                  )}
                </div>
              </div>
            ))}
          </div>
        )}
      </div>
    </div>
  );
};

export default MyQuotations;
