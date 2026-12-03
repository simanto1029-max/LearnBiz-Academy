import React, { useMemo, useState } from 'react';
import { Search } from 'lucide-react';
import { useApp } from '../context/AppContext';
import { ProductType } from '../types';
import { Reveal, StaggerGrid, StaggerItem } from './MotionPrimitives';
import { ProductCard } from './ProductCard';

interface CatalogPageProps {
  title: string;
  highlight: string;
  subtitle: string;
  types?: ProductType[];
  initialQuery?: string;
  initialCat?: string;
}

export const CatalogPage: React.FC<CatalogPageProps> = ({
  title,
  highlight,
  subtitle,
  types,
  initialQuery = '',
  initialCat = '',
}) => {
  const { products } = useApp();
  const [query, setQuery] = useState(initialQuery);
  const [catFilter, setCatFilter] = useState(initialCat);

  const items = useMemo(() => {
    const q = query.trim().toLowerCase();
    return products.filter((p) => {
      if (!p.published) return false;
      if (types && types.length > 0 && !types.includes(p.type)) return false;
      if (catFilter && p.type !== catFilter) return false;
      if (q && !`${p.title} ${p.desc} ${p.who}`.toLowerCase().includes(q)) return false;
      return true;
    });
  }, [products, types, catFilter, query]);

  return (
    <div className="max-w-[1360px] mx-auto px-4 md:px-7 py-10 md:py-14">
      <Reveal>
        <div className="text-center mb-8">
          <h1 className="text-3xl md:text-5xl font-bold tracking-tight">
            {title} <span className="text-[var(--red)]">{highlight}</span>
          </h1>
          <p className="text-[var(--mute)] mt-2 text-base">{subtitle}</p>
        </div>
      </Reveal>

      <Reveal delay={0.05}>
        <div className="max-w-2xl mx-auto mb-10 flex flex-col sm:flex-row gap-3">
          <div className="relative flex-1">
            <Search className="w-4 h-4 text-[var(--mute)] absolute left-3.5 top-1/2 -translate-y-1/2 pointer-events-none" />
            <input
              type="text"
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              placeholder="শিরোনাম বা বিষয় লিখে খুঁজুন..."
              className="w-full pl-10 pr-4 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-sm focus:outline-none focus:border-[var(--red)] transition-colors"
            />
          </div>
          {!types && (
            <select
              value={catFilter}
              onChange={(e) => setCatFilter(e.target.value)}
              className="px-4 py-2.5 rounded-xl border border-[var(--line)] bg-[var(--card)] text-[var(--ink)] text-sm focus:outline-none focus:border-[var(--red)] transition-colors"
            >
              <option value="">সব ক্যাটাগরি</option>
              <option value="course">Courses</option>
              <option value="master">Masterclass</option>
              <option value="ebook">eBooks</option>
              <option value="template">Templates</option>
            </select>
          )}
        </div>
      </Reveal>

      {items.length === 0 ? (
        <div className="p-12 rounded-2xl border border-dashed border-[var(--line)] bg-[var(--card)] text-center text-[var(--mute)]">
          এই বিভাগে কোনো প্রোগ্রাম পাওয়া যায়নি।
        </div>
      ) : (
        <StaggerGrid className="flex flex-wrap justify-center gap-6">
          {items.map((item) => (
            <StaggerItem
              key={item.id}
              className="w-full sm:w-[calc(50%-12px)] lg:w-[calc(33.333%-16px)] max-w-[420px]"
            >
              <ProductCard product={item} />
            </StaggerItem>
          ))}
        </StaggerGrid>
      )}
    </div>
  );
};
