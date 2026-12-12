import { useEffect, useState } from 'react';
import { TrendingDown, Info } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Lead, Call, Message, FollowUp } from '@/lib/types';
import { analyzeConversionBlockers, type ConversionFactor } from '@/lib/intelligence';
import { PageHeader, Card, ErrorState, Skeleton, Badge } from '@/components/ui';

export default function ConversionInsights() {
  const [factors, setFactors] = useState<ConversionFactor[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [stats, setStats] = useState<{ lost: number; stalled: number; converted: number } | null>(null);

  useEffect(() => {
    (async () => {
      const [l, c, m, f] = await Promise.all([
        supabase.from('leads').select('*'),
        supabase.from('calls').select('id, lead_id'),
        supabase.from('messages').select('id, lead_id, content, direction'),
        supabase.from('follow_ups').select('id, lead_id, status, due_date'),
      ]);
      if (l.error || c.error || m.error || f.error) {
        setError(l.error?.message ?? c.error?.message ?? m.error?.message ?? f.error?.message ?? 'Failed to load');
        return;
      }
      const leads = (l.data ?? []) as Lead[];
      setFactors(analyzeConversionBlockers(
        leads,
        (c.data ?? []) as Call[],
        (m.data ?? []) as Message[],
        (f.data ?? []) as FollowUp[]
      ));
      setStats({
        lost: leads.filter((x) => x.status === 'lost').length,
        stalled: leads.filter((x) => ['contacted', 'interested', 'qualified', 'follow_up'].includes(x.status)).length,
        converted: leads.filter((x) => x.status === 'converted').length,
      });
    })();
  }, []);

  return (
    <div>
      <PageHeader title="Conversion Insights" subtitle="Possible reasons leads fail to convert, with supporting evidence" />
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>These are observed patterns in your data, not proven causes. Correlation does not establish causation — use the evidence links to investigate each factor.</p>
      </div>
      {error && <ErrorState message={error} />}

      {stats && (
        <div className="grid grid-cols-3 gap-4 mb-6">
          <MiniStat label="Converted leads" value={stats.converted} tone="text-emerald-600" />
          <MiniStat label="Stalled leads" value={stats.stalled} tone="text-amber-600" />
          <MiniStat label="Lost leads" value={stats.lost} tone="text-red-500" />
        </div>
      )}

      {factors === null ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-24 rounded-[22px]" />)}</div>
      ) : factors.length === 0 ? (
        <Card className="p-8 text-center text-sm text-neutral-500">No conversion blockers detected in the current data.</Card>
      ) : (
        <div className="space-y-3">
          {factors.map((f, i) => (
            <Card key={f.reason} className="p-5" delay={i * 0.04}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-red-50 text-red-500 flex items-center justify-center"><TrendingDown className="w-4 h-4" /></div>
                  <p className="font-medium text-neutral-900">{f.reason}</p>
                </div>
                <Badge tone="red">{f.leads} lead{f.leads === 1 ? '' : 's'}</Badge>
              </div>
              <p className="text-sm text-neutral-500">{f.evidence}</p>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}

function MiniStat({ label, value, tone }: { label: string; value: number; tone: string }) {
  return (
    <Card className="p-5">
      <p className={`text-2xl font-semibold ${tone}`}>{value}</p>
      <p className="text-sm text-neutral-500 mt-0.5">{label}</p>
    </Card>
  );
}
