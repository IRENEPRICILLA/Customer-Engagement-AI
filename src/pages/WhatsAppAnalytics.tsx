import { useEffect, useState, useCallback } from 'react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { MessageCircle, ArrowDownLeft, ArrowUpRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Message } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState, EmptyState } from '@/components/ui';
import { RangePicker } from '@/components/Kpi';
import { useKpis } from '@/lib/analytics';
import { formatDateTime, SENTIMENT_LABELS, INTENT_LABELS } from '@/lib/format';

export default function WhatsAppAnalytics() {
  const { kpis, loading: kpiLoading } = useKpis();
  const [messages, setMessages] = useState<Message[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [intentSplit, setIntentSplit] = useState<Array<{ name: string; value: number }>>([]);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('messages').select('*').order('sent_at', { ascending: false }).limit(60);
    if (err) setError(err.message);
    else setMessages((data ?? []) as Message[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    (async () => {
      const { data } = await supabase.from('messages').select('intent');
      const counts: Record<string, number> = {};
      for (const m of (data ?? []) as Array<{ intent: string | null }>) {
        if (m.intent) counts[m.intent] = (counts[m.intent] ?? 0) + 1;
      }
      setIntentSplit(Object.entries(counts).map(([name, value]) => ({ name: INTENT_LABELS[name] ?? name, value })));
    })();
  }, []);

  return (
    <div>
      <PageHeader
        title="WhatsApp Analytics"
        subtitle="Synthetic demo conversations — not connected to the WhatsApp Business Platform."
        actions={<RangePicker />}
      />
      {error && <ErrorState message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-4 gap-4 mb-6">
        <StatTile label="Messages in period" value={kpiLoading ? null : String(kpis.whatsappTotal)} icon={<MessageCircle className="w-[18px] h-[18px]" />} />
        <StatTile label="Positive share" value={kpiLoading ? null : kpis.whatsappPositiveShare != null ? `${kpis.whatsappPositiveShare.toFixed(0)}%` : 'no data'} />
        <StatTile label="Conversation topics" value={String(intentSplit.length)} />
        <StatTile label="Data source" value="Demo" hint="Synthetic records only" />
      </div>

      <Card className="p-5 mb-6">
        <h3 className="font-semibold text-neutral-900 mb-1">Detected intents</h3>
        <p className="text-xs text-neutral-400 mb-4">What customers write about most</p>
        {intentSplit.length ? (
          <ResponsiveContainer width="100%" height={240}>
            <BarChart data={intentSplit} layout="vertical" margin={{ top: 4, right: 12, bottom: 0, left: 40 }}>
              <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" horizontal={false} />
              <XAxis type="number" tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
              <YAxis type="category" dataKey="name" width={120} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
              <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} cursor={{ fill: '#F5F5F7' }} />
              <Bar dataKey="value" name="Messages" fill="#34C759" radius={[0, 6, 6, 0]} />
            </BarChart>
          </ResponsiveContainer>
        ) : (
          <div className="h-[240px] flex items-center justify-center"><div className="w-full h-full max-w-[280px] rounded-2xl bg-neutral-100 animate-pulse" /></div>
        )}
      </Card>

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100">
          <h3 className="font-semibold text-neutral-900">Recent conversations</h3>
        </div>
        {messages === null ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : messages.length === 0 ? (
          <EmptyState icon={<MessageCircle className="w-6 h-6" />} title="No messages yet" description="WhatsApp conversations will appear here." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {messages.map((m) => (
              <div key={m.id} className="flex items-start gap-3 px-5 py-3.5 hover:bg-neutral-50/60 transition-colors">
                <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 mt-0.5 ${m.direction === 'inbound' ? 'bg-emerald-50 text-emerald-600' : 'bg-blue-50 text-blue-600'}`}>
                  {m.direction === 'inbound' ? <ArrowDownLeft className="w-4 h-4" /> : <ArrowUpRight className="w-4 h-4" />}
                </div>
                <div className="min-w-0 flex-1">
                  <div className="flex flex-wrap items-center gap-2">
                    <p className="text-sm font-medium text-neutral-900">{m.direction === 'inbound' ? 'Customer' : 'Agent'}</p>
                    <Badge tone="gray">{m.status}</Badge>
                    {m.sentiment && <Badge tone={m.sentiment === 'positive' ? 'green' : m.sentiment === 'negative' ? 'red' : 'amber'}>{SENTIMENT_LABELS[m.sentiment]}</Badge>}
                    {m.intent && <Badge tone="blue">{INTENT_LABELS[m.intent] ?? m.intent}</Badge>}
                  </div>
                  <p className="text-sm text-neutral-600 mt-0.5">{m.content}</p>
                  <p className="text-xs text-neutral-400 mt-1">{formatDateTime(m.sent_at)}</p>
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
