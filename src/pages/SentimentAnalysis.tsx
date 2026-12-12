import { useEffect, useState } from 'react';
import { Smile, Info } from 'lucide-react';
import { ResponsiveContainer, BarChart, Bar, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { supabase } from '@/lib/supabase';
import type { Call, Message } from '@/lib/types';
import { PageHeader, Card, Badge, ErrorState, Skeleton } from '@/components/ui';
import { SENTIMENT_LABELS, INTENT_LABELS } from '@/lib/format';

export default function SentimentAnalysis() {
  const [calls, setCalls] = useState<Call[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [c, m] = await Promise.all([
        supabase.from('calls').select('*').not('sentiment', 'is', null).order('call_date', { ascending: false }).limit(30),
        supabase.from('messages').select('*').not('sentiment', 'is', null).order('sent_at', { ascending: false }).limit(30),
      ]);
      if (c.error || m.error) setError(c.error?.message ?? m.error?.message ?? 'Failed to load');
      setCalls((c.data ?? []) as Call[]);
      setMessages((m.data ?? []) as Message[]);
      setLoading(false);
    })();
  }, []);

  const byChannel = [
    { channel: 'Calls — Positive', value: calls.filter((c) => c.sentiment === 'positive').length },
    { channel: 'Calls — Neutral', value: calls.filter((c) => c.sentiment === 'neutral').length },
    { channel: 'Calls — Negative', value: calls.filter((c) => c.sentiment === 'negative').length },
    { channel: 'WhatsApp — Positive', value: messages.filter((m) => m.sentiment === 'positive').length },
    { channel: 'WhatsApp — Neutral', value: messages.filter((m) => m.sentiment === 'neutral').length },
    { channel: 'WhatsApp — Negative', value: messages.filter((m) => m.sentiment === 'negative').length },
  ];

  const intentCounts: Record<string, number> = {};
  for (const item of [...calls, ...messages]) {
    if (item.intent) intentCounts[item.intent] = (intentCounts[item.intent] ?? 0) + 1;
  }
  const intentData = Object.entries(intentCounts).map(([name, value]) => ({ name: INTENT_LABELS[name] ?? name, value }));

  return (
    <div>
      <PageHeader
        title="Sentiment & Intent" subtitle="Classification of analyzed interactions with confidence and limitations" />
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>Sentiment and intent are heuristic classifications with a recorded confidence score. They are indicative signals, not verified facts.</p>
      </div>

      {error && <ErrorState message={error} />}
      {loading ? (
        <div className="grid lg:grid-cols-2 gap-4">{Array.from({ length: 2 }).map((_, i) => <Skeleton key={i} className="h-72 rounded-[22px]" />)}</div>
      ) : (
        <>
          <div className="grid lg:grid-cols-2 gap-4 mb-6">
            <Card className="p-5">
              <h3 className="font-semibold text-neutral-900 mb-1">Sentiment by channel</h3>
              <p className="text-xs text-neutral-400 mb-4">Most recent 30 records per channel</p>
              <ResponsiveContainer width="100%" height={280}>
                <BarChart data={byChannel} layout="vertical" margin={{ top: 0, right: 12, bottom: 0, left: 30 }}>
                  <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" horizontal={false} />
                  <XAxis type="number" tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                  <YAxis type="category" dataKey="channel" width={140} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
                  <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} cursor={{ fill: '#F5F5F7' }} />
                  <Bar dataKey="value" name="Records" fill="#0071E3" radius={[0, 6, 6, 0]} />
                </BarChart>
              </ResponsiveContainer>
            </Card>
            <Card className="p-5">
              <h3 className="font-semibold text-neutral-900 mb-1">Intent distribution</h3>
              <p className="text-xs text-neutral-400 mb-4">Across calls and WhatsApp messages</p>
              {intentData.length ? (
                <ResponsiveContainer width="100%" height={280}>
                  <BarChart data={intentData} margin={{ top: 4, right: 4, bottom: 40, left: -24 }}>
                    <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" vertical={false} />
                    <XAxis dataKey="name" tick={{ fontSize: 10, fill: '#86868B' }} angle={-28} textAnchor="end" axisLine={false} tickLine={false} interval={0} height={70} />
                    <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                    <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} cursor={{ fill: '#F5F5F7' }} />
                    <Bar dataKey="value" name="Records" fill="#34C759" radius={[6, 6, 0, 0]} />
                  </BarChart>
                </ResponsiveContainer>
              ) : (
                <p className="text-sm text-neutral-400 py-16 text-center">No intent data available.</p>
              )}
            </Card>
          </div>

          <Card className="overflow-hidden">
            <div className="px-5 py-4 border-b border-neutral-100">
              <h3 className="font-semibold text-neutral-900">Latest classified interactions</h3>
            </div>
            <div className="divide-y divide-neutral-50">
              {[
                ...calls.slice(0, 10).map((c) => ({ id: c.id, kind: 'Call', date: c.call_date, body: c.summary, s: c.sentiment, i: c.intent, conf: c.sentiment_confidence })),
                ...messages.slice(0, 10).map((m) => ({ id: m.id, kind: 'WhatsApp', date: m.sent_at, body: m.content, s: m.sentiment, i: m.intent, conf: null })),
              ]
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((item) => (
                  <div key={item.kind + item.id} className="flex items-start justify-between gap-3 px-5 py-3.5 hover:bg-neutral-50/60 transition-colors">
                    <div className="min-w-0">
                      <div className="flex items-center gap-2 mb-0.5">
                        <Badge tone={item.kind === 'Call' ? 'blue' : 'green'}>{item.kind}</Badge>
                        {item.s && <Badge tone={item.s === 'positive' ? 'green' : item.s === 'negative' ? 'red' : 'amber'}>{SENTIMENT_LABELS[item.s]}{item.conf != null ? ` ${(item.conf * 100).toFixed(0)}%` : ''}</Badge>}
                        {item.i && <Badge tone="gray">{INTENT_LABELS[item.i] ?? item.i}</Badge>}
                      </div>
                      <p className="text-sm text-neutral-600 truncate">{item.body || '—'}</p>
                    </div>
                    <span className="text-xs text-neutral-400 shrink-0">{new Date(item.date).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })}</span>
                  </div>
                ))}
            </div>
          </Card>
        </>
      )}
    </div>
  );
}
