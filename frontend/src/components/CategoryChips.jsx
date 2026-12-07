import { useEffect, useRef } from 'react';

const CategoryChips = ({ categories = [], loading = false, selectedCategory = '', onSelectCategory }) => {
  const activeRef = useRef(null);

  useEffect(() => {
    if (activeRef.current && typeof activeRef.current.scrollIntoView === 'function') {
      activeRef.current.scrollIntoView({ behavior: 'smooth', inline: 'center', block: 'nearest' });
    }
  }, [selectedCategory, categories.length]);

  if (loading && categories.length === 0) {
    return (
      <div className="flex gap-2 overflow-x-auto pb-2 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden" aria-label="Loading categories">
        {[1, 2, 3, 4, 5].map((n) => (
          <div key={n} className="h-10 w-24 rounded-full bg-slate-200 animate-pulse shrink-0" />
        ))}
      </div>
    );
  }

  if (!categories || categories.length === 0) {
    return null;
  }

  return (
    <div
      role="navigation"
      aria-label="Product categories"
      className="flex gap-2 overflow-x-auto snap-x snap-mandatory [scrollbar-width:none] [&::-webkit-scrollbar]:hidden md:flex-wrap md:overflow-visible pb-2"
    >
      <button
        type="button"
        ref={!selectedCategory ? activeRef : null}
        onClick={() => onSelectCategory('')}
        className={`min-h-[40px] px-4 rounded-full text-sm font-semibold whitespace-nowrap snap-start shrink-0 transition-colors ${
          !selectedCategory
            ? 'bg-[#14183a] text-white'
            : 'bg-white text-[#14183a] border border-slate-200 hover:border-[#14183a]'
        }`}
      >
        All
      </button>
      {categories
        .filter((cat) => cat.product_count === undefined || cat.product_count > 0)
        .map((cat) => {
        const val = String(cat.id);
        const isActive = String(selectedCategory) === val;
        return (
          <button
            key={cat.id}
            type="button"
            ref={isActive ? activeRef : null}
            onClick={() => onSelectCategory(val)}
            className={`min-h-[40px] px-4 rounded-full text-sm font-semibold whitespace-nowrap snap-start shrink-0 transition-colors ${
              isActive
                ? 'bg-[#14183a] text-white'
                : 'bg-white text-[#14183a] border border-slate-200 hover:border-[#14183a]'
            }`}
          >
            {cat.name}
          </button>
        );
      })}
    </div>
  );
};

export default CategoryChips;
