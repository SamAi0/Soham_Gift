import { useState, useEffect, useRef } from 'react';
import { X } from 'lucide-react';

const SORT_OPTIONS = [
  { label: 'Featured', value: '' },
  { label: 'Price low to high', value: 'price' },
  { label: 'Price high to low', value: '-price' },
  { label: 'Newest', value: '-created_at' },
];

const FilterSheet = ({
  isOpen,
  onClose,
  returnFocusRef,
  initialSort = '',
  initialMinPrice = '',
  initialMaxPrice = '',
  onApply,
  onClearAll,
}) => {
  const [sort, setSort] = useState(initialSort);
  const [minPrice, setMinPrice] = useState(initialMinPrice);
  const [maxPrice, setMaxPrice] = useState(initialMaxPrice);
  const closeBtnRef = useRef(null);

  useEffect(() => {
    if (isOpen) {
      setSort(initialSort);
      setMinPrice(initialMinPrice);
      setMaxPrice(initialMaxPrice);
    }
  }, [isOpen, initialSort, initialMinPrice, initialMaxPrice]);

  useEffect(() => {
    if (!isOpen) return;
    const prevOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';
    closeBtnRef.current?.focus();

    const handleKeyDown = (e) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => {
      document.body.style.overflow = prevOverflow;
      window.removeEventListener('keydown', handleKeyDown);
      returnFocusRef?.current?.focus?.();
    };
  }, [isOpen, onClose, returnFocusRef]);

  if (!isOpen) return null;

  const minNum = minPrice !== '' ? Number(minPrice) : null;
  const maxNum = maxPrice !== '' ? Number(maxPrice) : null;
  const isInvalidRange = minNum !== null && maxNum !== null && minNum > maxNum;

  return (
    <div
      className="fixed inset-0 z-[999] flex items-end justify-center bg-black/50 backdrop-blur-xs md:hidden"
      onClick={(e) => {
        if (e.target === e.currentTarget) onClose();
      }}
    >
      <div
        role="dialog"
        aria-modal="true"
        aria-label="Filter and sort products"
        className="w-full max-h-[85vh] bg-white rounded-t-3xl flex flex-col shadow-2xl animate-in slide-in-from-bottom duration-200"
      >
        {/* Header */}
        <div className="flex items-center justify-between px-5 py-4 border-b border-slate-200 shrink-0">
          <h2 className="text-lg font-bold text-[#14183a]">Filters &amp; Sort</h2>
          <button
            ref={closeBtnRef}
            type="button"
            onClick={onClose}
            aria-label="Close filters"
            className="w-11 h-11 rounded-full flex items-center justify-center text-slate-600 hover:bg-slate-100"
          >
            <X size={20} />
          </button>
        </div>

        {/* Scrollable Content */}
        <div className="p-5 space-y-6 overflow-y-auto flex-1">
          {/* Sort */}
          <div>
            <h3 className="text-sm font-semibold text-[#14183a] mb-3">Sort by</h3>
            <div className="space-y-2">
              {SORT_OPTIONS.map((opt) => (
                <label
                  key={opt.label}
                  className={`flex items-center justify-between p-3 rounded-xl border cursor-pointer min-h-[44px] ${
                    sort === opt.value ? 'border-[#14183a] bg-slate-50 font-semibold' : 'border-slate-200'
                  }`}
                >
                  <span className="text-sm text-[#14183a]">{opt.label}</span>
                  <input
                    type="radio"
                    name="mobile-sort"
                    value={opt.value}
                    checked={sort === opt.value}
                    onChange={() => setSort(opt.value)}
                    className="accent-[#d81b5a] w-4 h-4"
                  />
                </label>
              ))}
            </div>
          </div>

          {/* Price Range */}
          <div>
            <h3 className="text-sm font-semibold text-[#14183a] mb-3">Price range</h3>
            <div className="grid grid-cols-2 gap-3">
              <div>
                <label htmlFor="filter-min-price" className="block text-xs font-medium text-slate-600 mb-1">
                  Min price
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-slate-500 text-base">₹</span>
                  <input
                    id="filter-min-price"
                    type="text"
                    inputMode="numeric"
                    value={minPrice}
                    onChange={(e) => setMinPrice(e.target.value.replace(/\D/g, ''))}
                    placeholder="0"
                    className="w-full min-h-[44px] pl-7 pr-3 py-2 rounded-xl border border-slate-200 text-base text-[#14183a] focus:border-[#d81b5a] outline-none"
                  />
                </div>
              </div>
              <div>
                <label htmlFor="filter-max-price" className="block text-xs font-medium text-slate-600 mb-1">
                  Max price
                </label>
                <div className="relative flex items-center">
                  <span className="absolute left-3 text-slate-500 text-base">₹</span>
                  <input
                    id="filter-max-price"
                    type="text"
                    inputMode="numeric"
                    value={maxPrice}
                    onChange={(e) => setMaxPrice(e.target.value.replace(/\D/g, ''))}
                    placeholder="Any"
                    className="w-full min-h-[44px] pl-7 pr-3 py-2 rounded-xl border border-slate-200 text-base text-[#14183a] focus:border-[#d81b5a] outline-none"
                  />
                </div>
              </div>
            </div>
            {isInvalidRange && (
              <p className="mt-2 text-xs font-medium text-red-600">
                Minimum price cannot be greater than maximum price.
              </p>
            )}
          </div>
        </div>

        {/* Sticky Bottom Bar */}
        <div className="px-5 pt-3 pb-[calc(1rem+env(safe-area-inset-bottom))] border-t border-slate-200 bg-white flex items-center justify-between gap-3 shrink-0">
          <button
            type="button"
            onClick={() => {
              setSort('');
              setMinPrice('');
              setMaxPrice('');
              onClearAll();
            }}
            className="min-h-[44px] px-4 text-sm font-semibold text-slate-700 hover:text-[#14183a]"
          >
            Clear all
          </button>
          <button
            type="button"
            disabled={isInvalidRange}
            onClick={() => {
              onApply({ sort, minPrice, maxPrice });
              onClose();
            }}
            className="min-h-[48px] flex-1 rounded-xl bg-[#d81b5a] text-white font-semibold text-base hover:bg-[#a61345] disabled:opacity-50"
          >
            Apply
          </button>
        </div>
      </div>
    </div>
  );
};

export default FilterSheet;
