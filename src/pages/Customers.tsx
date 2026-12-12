import { useEffect, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Search, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Customer } from '@/lib/types';
import { PageHeader, Card, Badge, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { formatDate, formatCurrency } from '@/lib/format';

const SEGMENTS = ['new', 'active', 'at_risk', 'inactive', 'churned'] as const;

const segmentTone = (s: string): 'blue' | 'green' | 'amber' | 'red' | 'gray' =>
  s === 'active' ? 'green' : s === 'new' ? 'blue' : s === 'at_risk' ? 'amber' : s === 'churned' ? 'red' : 'gray';

export default function Customers() {
  const [customers, setCustomers] = useState<Customer[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [segment, setSegment] = useState('');
  const [page, setPage] = useState(0);
  const pageSize = 12;

  const load = useCallback(async () => {
    setError(null);
    let query = supabase.from('customers').select('*');
    if (segment) query = query.eq('segment', segment);
    if (search) query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,company.ilike.%${search}%`);
    query = query.order('created_at', { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
    const { data, error: err } = await query;
    if (err) setError(err.message);
    else setCustomers((data ?? []) as Customer[]);
  }, [search, segment, page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader title="Customers" subtitle="Converted and active customer accounts" />
      <Card className="mb-4 p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            placeholder="Search name, email, company…"
            className="w-full h-10 rounded-xl border border-neutral-200 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
          />
        </div>
        <select value={segment} onChange={(e) => { setSegment(e.target.value); setPage(0); }} className="h-10 rounded-xl border border-neutral-200 px-3 text-sm bg-white text-neutral-700" aria-label="Filter by segment">
          <option value="">All segments</option>
          {SEGMENTS.map((s) => <option key={s} value={s} className="capitalize">{s.replace('_', ' ')}</option>)}
        </select>
      </Card>

      {error && <ErrorState message={error} />}

      {customers === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : customers.length === 0 ? (
        <Card><EmptyState icon={<Search className="w-6 h-6" />} title="No customers found" description="Convert a lead or adjust your filters." /></Card>
      ) : (
        <>
          <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4">
            {customers.map((c) => (
              <Link key={c.id} to={`/customers/${c.id}`}>
                <Card className="p-5 h-full hover:shadow-[0_4px_16px_rgba(0,0,0,0.07)] transition-shadow">
                  <div className="flex items-start justify-between mb-3">
                    <div className="w-10 h-10 rounded-full bg-neutral-100 flex items-center justify-center font-medium text-neutral-600">
                      {c.first_name.slice(0, 1)}{c.last_name.slice(0, 1)}
                    </div>
                    <Badge tone={segmentTone(c.segment)}>{c.segment.replace('_', ' ')}</Badge>
                  </div>
                  <p className="font-medium text-neutral-900">{c.first_name} {c.last_name}</p>
                  <p className="text-sm text-neutral-400">{c.company || c.email}</p>
                  <div className="flex justify-between mt-4 text-sm">
                    <span className="text-neutral-500">LTV</span>
                    <span className="font-medium text-neutral-900">{formatCurrency(c.lifetime_value)}</span>
                  </div>
                  <div className="flex justify-between text-sm mt-1">
                    <span className="text-neutral-500">Last engaged</span>
                    <span className="text-neutral-700">{c.last_engaged_at ? formatDate(c.last_engaged_at) : '—'}</span>
                  </div>
                </Card>
              </Link>
            ))}
          </div>
          <div className="flex items-center justify-between mt-4 text-sm text-neutral-500">
            <span>Page {page + 1}</span>
            <div className="flex gap-2">
              <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Previous page"><ChevronLeft className="w-4 h-4" /></button>
              <button onClick={() => setPage((p) => p + 1)} disabled={customers.length < pageSize} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Next page"><ChevronRight className="w-4 h-4" /></button>
            </div>
          </div>
        </>
      )}
    </div>
  );
}
