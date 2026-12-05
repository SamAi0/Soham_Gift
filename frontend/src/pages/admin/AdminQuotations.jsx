import { useState, useEffect, useCallback } from 'react';
import { FileText, Download, Check, X } from 'lucide-react';
import api from '../../api';

const AdminQuotations = () => {
  const [quotations, setQuotations] = useState([]);
  const [loading, setLoading] = useState(true);
  const [filter, setFilter] = useState('ALL');
  const [editing, setEditing] = useState(null);
  const [saving, setSaving] = useState(false);

  const loadQuotations = useCallback(async () => {
    try {
      const res = await api.get('/admin/quotations/');
      setQuotations(res.data?.results || res.data || []);
    } catch (err) {
      console.error('Error loading admin quotations', err);
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    loadQuotations();
  }, [loadQuotations]);

  const handleSave = async (e) => {
    e.preventDefault();
    if (!editing) return;
    setSaving(true);
    try {
      const res = await api.patch(`/admin/quotations/${editing.id}/`, {
        status: editing.status,
        discount_amount: editing.discount_amount,
        total_amount: editing.total_amount,
        admin_notes: editing.admin_notes,
        terms_and_conditions: editing.terms_and_conditions,
      });
      setQuotations((prev) => prev.map((q) => (q.id === editing.id ? res.data : q)));
      setEditing(null);
    } catch (err) {
      console.error('Failed to update quotation', err);
    } finally {
      setSaving(false);
    }
  };

  const filtered = quotations.filter((q) => filter === 'ALL' || q.status === filter);

  if (loading) {
    return (
      <div className="py-20 flex justify-center">
        <div className="w-10 h-10 border-4 border-[#D71656] border-t-transparent rounded-full animate-spin" />
      </div>
    );
  }

  return (
    <div className="space-y-6 text-[#0E172D]">
      <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-4">
        <div>
          <h1 className="text-2xl font-bold">Quotation Management</h1>
          <p className="text-xs text-slate-500">Review corporate enquiries, revise pricing, and approve quotes.</p>
        </div>
        <div className="flex flex-wrap gap-2">
          {['ALL', 'PENDING', 'REVISED', 'APPROVED', 'REJECTED', 'CONVERTED'].map((st) => (
            <button
              key={st}
              type="button"
              onClick={() => setFilter(st)}
              className={`px-3 py-1.5 rounded-lg text-xs font-bold border ${
                filter === st ? 'bg-[#0E172D] text-white border-[#0E172D]' : 'bg-white text-slate-600 border-slate-200'
              }`}
            >
              {st}
            </button>
          ))}
        </div>
      </div>

      <div className="bg-white rounded-2xl border border-slate-200 overflow-x-auto">
        <table className="w-full text-left text-sm">
          <thead className="bg-[#F7F8FC] text-xs uppercase text-slate-500 border-b border-slate-200">
            <tr>
              <th className="p-4">Quote #</th>
              <th className="p-4">Company</th>
              <th className="p-4">Items</th>
              <th className="p-4">Total</th>
              <th className="p-4">Status</th>
              <th className="p-4 text-right">Actions</th>
            </tr>
          </thead>
          <tbody className="divide-y divide-slate-100">
            {filtered.map((q) => (
              <tr key={q.id} className="hover:bg-[#F7F8FC]">
                <td className="p-4 font-bold">{q.quote_number}</td>
                <td className="p-4">
                  <p className="font-semibold">{q.company_name}</p>
                  <p className="text-xs text-slate-500">{q.contact_name} • {q.email}</p>
                </td>
                <td className="p-4 text-xs">{(q.items || []).length} products</td>
                <td className="p-4 font-bold">₹{parseFloat(q.total_amount || 0).toLocaleString('en-IN')}</td>
                <td className="p-4">
                  <span className="px-2.5 py-1 rounded-full text-[10px] font-bold uppercase bg-[#D71656]/10 text-[#D71656]">
                    {q.status}
                  </span>
                </td>
                <td className="p-4 text-right space-x-2">
                  <button
                    type="button"
                    onClick={() => setEditing({ ...q })}
                    className="px-3 py-1.5 rounded-lg bg-[#0E172D] text-white text-xs font-bold hover:bg-[#D71656]"
                  >
                    Revise
                  </button>
                </td>
              </tr>
            ))}
            {filtered.length === 0 && (
              <tr>
                <td colSpan="6" className="p-8 text-center text-slate-500">
                  <FileText size={28} className="mx-auto mb-2 text-slate-300" />
                  No quotations in this status.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {editing && (
        <div className="fixed inset-0 z-50 bg-[#0E172D]/60 flex items-center justify-center p-4">
          <form onSubmit={handleSave} className="bg-white rounded-2xl max-w-lg w-full p-6 space-y-4 shadow-2xl">
            <div className="flex items-center justify-between border-b border-slate-100 pb-3">
              <h2 className="text-lg font-bold">Revise {editing.quote_number}</h2>
              <button type="button" onClick={() => setEditing(null)} className="text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Status</label>
                <select
                  value={editing.status}
                  onChange={(e) => setEditing({ ...editing, status: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                >
                  <option value="PENDING">PENDING</option>
                  <option value="REVISED">REVISED</option>
                  <option value="APPROVED">APPROVED</option>
                  <option value="REJECTED">REJECTED</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-bold text-slate-600 mb-1">Discount (₹)</label>
                <input
                  type="number"
                  step="0.01"
                  value={editing.discount_amount}
                  onChange={(e) => setEditing({ ...editing, discount_amount: e.target.value })}
                  className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
                />
              </div>
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Final Total (₹)</label>
              <input
                type="number"
                step="0.01"
                value={editing.total_amount}
                onChange={(e) => setEditing({ ...editing, total_amount: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm font-bold"
              />
            </div>
            <div>
              <label className="block text-xs font-bold text-slate-600 mb-1">Admin Notes</label>
              <textarea
                rows="2"
                value={editing.admin_notes || ''}
                onChange={(e) => setEditing({ ...editing, admin_notes: e.target.value })}
                className="w-full px-3 py-2 rounded-lg border border-slate-200 text-sm"
              />
            </div>
            <div className="flex justify-end gap-2 pt-2">
              <button type="button" onClick={() => setEditing(null)} className="px-4 py-2 rounded-lg border border-slate-200 text-xs font-bold">
                Cancel
              </button>
              <button type="submit" disabled={saving} className="px-5 py-2 rounded-lg bg-[#D71656] text-white text-xs font-bold flex items-center gap-1.5">
                <Check size={14} /> {saving ? 'Saving...' : 'Save Revision'}
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};

export default AdminQuotations;
