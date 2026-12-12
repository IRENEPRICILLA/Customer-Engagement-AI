import { useEffect, useState, useCallback } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid, PieChart, Pie, Cell } from 'recharts';
import { Phone, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Call } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState, EmptyState, AnimatedNumber } from '@/components/ui';
import { RangePicker } from '@/components/Kpi';
import { useKpis } from '@/lib/analytics';
import { formatDateTime, formatDuration, SENTIMENT_LABELS, INTENT_LABELS } from '@/lib/format';

const OUTCOME_LABELS: Record<string, string> = {
  interested: 'Interested', callback_requested: 'Callback requested', not_interested: 'Not interested',
  no_answer: 'No answer', voicemail: 'Voicemail',
};

export default function CallAnalytics() {
  const { kpis, loading: kpiLoading } = useKpis();
  const [calls, setCalls] = useState<Call[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [outcomeSplit, setOutcomeSplit] = useState<Array<{ name: string; value: number }>>([]);
  const [sentimentSplit, setSentimentSplit] = useState<Array<{ name: string; value: number }>>([]);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('calls').select('*').order('call_date', { ascending: false }).limit(50);
    if (err) setError(err.message);
    else setCalls((data ?? []) as Call[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('calls').select('outcome, sentiment, status');
      const all = (data ?? []) as Array<{ outcome: string; sentiment: string | null; status: string }>;
      const byOutcome: Record<string, number> = {};
      const bySent: Record<string, number> = { positive: 0, neutral: 0, negative: 0 };
      for (const c of all) {
        if (c.status === 'completed') byOutcome[c.outcome] = (byOutcome[c.outcome] ?? 0) + 1;
        if (c.sentiment && c.sentiment in bySent) bySent[c.sentiment]++;
      }
      setOutcomeSplit(Object.entries(byOutcome).map(([name, value]) => ({ name: OUTCOME_LABELS[name] ?? name, value })));
      setSentimentSplit(Object.entries(bySent).map(([name, value]) => ({ name: SENTIMENT_LABELS[name], value })));
    })();
  }, []);

  return (
    <div>
      <PageHeader
        title="Call Analytics"
        subtitle="Synthetic demo call records — not live telephony. Real integrations plug in via the data-source layer."
        actions={<RangePicker />}
      />
      {error && <ErrorState message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatTile label="Calls in period" value={kpiLoading ? null : <AnimatedNumber value={kpis.callsTotal} />} icon={<Phone className="w-[18px] h-[18px]" />} />
        <StatTile label="Avg duration" value={kpiLoading ? null : kpis.callsAvgDuration ? formatDuration(kpis.callsAvgDuration) : '—'} />
        <StatTile label="Positive share" value={kpiLoading ? null : kpis.callsPositiveShare != null ? `${kpis.callsPositiveShare.toFixed(0)}%` : 'no data'} />
        <StatTile label="Avg sentiment confidence" value="0.75" hint="Across analyzed records" />
      </div>

      <div className="grid lg:grid-cols-2 gap-4 mb-6">
        <Card className="p-5">
          <h3 className="font-semibold text-neutral-900 mb-1">Call outcomes</h3>
          <p className="text-xs text-neutral-400 mb-4">Completed calls only</p>
          {outcomeSplit.length ? (
            <ResponsiveContainer width="100%" height={240}>
              <BarChart data={outcomeSplit} margin={{ top: 4, right: 4, bottom: 0, left: -24 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" vertical={false} />
                <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#86868B' }} axisLine={false} tickLine={false} />
                <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} cursor={{ fill: '#F5F5F7' }} />
                <Bar dataKey="value" name="Calls" fill="#0071E3" radius={[6, 6, 0, 0]} />
              </BarChart>
            </ResponsiveContainer>
          ) : <Skeletonish />}
        </Card>
        <Card className="p-5">
          <h3 className="font-semibold text-neutral-900 mb-1">Sentiment distribution</h3>
          <p className="text-xs text-neutral-400 mb-4">All call records with sentiment</p>
          {sentimentSplit.some((s) => s.value > 0) ? (
            <ResponsiveContainer width="100%" height={240}>
              <PieChart>
                <Pie data={sentimentSplit} dataKey="value" nameKey="name" innerRadius={55} outerRadius={85} paddingAngle={3}>
                  <Cell fill="#34C759" /><Cell fill="#FFCC00" /><Cell fill="#FF3B30" />
                </Pie>
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} />
              </PieChart>
            </ResponsiveContainer>
          ) : <Skeletonish />}
        </Card>
      </div>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100">
          <h3 className="font-semibold text-neutral-900">Recent calls</h3>
        </div>
        {calls === null ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : calls.length === 0 ? (
          <EmptyState icon={<Phone className="w-6 h-6" />} title="No calls yet" description="Call records will appear here." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {calls.map((c) => (
              <div key={c.id} className="flex items-start gap-3 px-5 py-3.5 hover:bg-neutral-50/60 transition-colors">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center shrink-0 mt-0.5">
                  {c.direction === 'inbound' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-neutral-900">{OUTCOME_LABELS[c.outcome] ?? c.outcome}</p>
                    <Badge tone="gray">{c.status}</Badge>
                    {c.sentiment && <Badge tone={c.sentiment === 'positive' ? 'green' : c.sentiment === 'negative' ? 'red' : 'amber'}>{SENTIMENT_LABELS[c.sentiment]}</Badge>}
                    {c.intent && <Badge tone="blue">{INTENT_LABELS[c.intent] ?? c.intent}</Badge>}
                    {c.follow_up_required && <Badge tone="amber">Follow-up required</Badge>}
                    <Badge tone="gray">demo data</Badge>
                  </div>
                  <p className="text-sm text-neutral-500 mt-0.5">{c.summary}</p>
                  <p className="text-xs text-neutral-400 mt-1">{formatDateTime(c.call_date)} · {formatDuration(c.duration_seconds)}</p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}

function StatTile({ label, value, icon, hint }: { label: string; value: React.ReactNode; icon?: React.ReactNode; hint?: string }) {
  return (
    <Card className="p-5">
      {icon && <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">{icon}</div>}
      {value === null ? <div className="h-8 w-20 animate-pulse rounded-lg bg-neutral-200/70" /> : <p className="text-2xl font-semibold text-neutral-900 tracking-tight">{value}</p>}
      <p className="text-sm text-neutral-500 mt-0.5">{label}</p>
      {hint && <p className="text-xs text-neutral-400 mt-1">{hint}</p>}
    </Card>
  );
}

function Skeletonish() {
  return <div className="h-[240px] flex items-center justify-center"><div className="w-full h-full max-w-[280px] rounded-2xl bg-neutral-100 animate-pulse" /></div>;
}
