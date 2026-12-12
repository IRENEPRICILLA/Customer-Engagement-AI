import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { motion } from 'framer-motion';
import {
  ResponsiveContainer, AreaChart, Area, BarChart, Bar, XAxis, YAxis,
  Tooltip, CartesianGrid, PieChart, Pie, Cell,
} from 'recharts';
import { supabase } from '@/lib/supabase';
import { useKpis } from '@/lib/analytics';
import { PageHeader, Card, SkeletonCard, ErrorState, EmptyState, Badge, Skeleton } from '@/components/ui';
import { KpiCard, RangePicker } from '@/components/Kpi';
import { kpiCards } from '@/components/Kpi';
import { formatDuration, timeAgo, SENTIMENT_LABELS } from '@/lib/format';

interface ActivityRow {
  id: string;
  action: string;
  entity_type: string;
  user_email: string;
  created_at: string;
}

export default function Dashboard() {
  const { kpis, series, loading, error, start, end } = useKpis();
  const [activity, setActivity] = useState<ActivityRow[] | null>(null);
  const [sentimentSplit, setSentimentSplit] = useState<Array<{ name: string; value: number }> | null>(null);

  useEffect(() => {
    (async () => {
      const { data } = await supabase
        .from('audit_logs')
        .select('id, action, entity_type, user_email, created_at')
        .order('created_at', { ascending: false })
        .limit(8);
      setActivity(data ?? []);
    })();
  }, []);

  useEffect(() => {
    (async () => {
      const { data: calls } = await supabase.from('calls').select('sentiment');
      const { data: msgs } = await supabase.from('messages').select('sentiment');
      const all = [...(calls ?? []), ...(msgs ?? [])];
      const counts = { positive: 0, neutral: 0, negative: 0 };
      for (const r of all) {
        const s = (r as { sentiment: string | null }).sentiment;
        if (s === 'positive' || s === 'neutral' || s === 'negative') counts[s]++;
      }
      setSentimentSplit([
        { name: SENTIMENT_LABELS.positive, value: counts.positive },
        { name: SENTIMENT_LABELS.neutral, value: counts.neutral },
        { name: SENTIMENT_LABELS.negative, value: counts.negative },
      ]);
    })();
  }, []);

  const cards = kpiCards(kpis);

  return (
    <div>
      <PageHeader
        title="Overview"
        subtitle={`Data period: ${start.toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} – ${end.toLocaleDateString('en-US', { month: 'short', day: 'numeric', year: 'numeric' })}`}
        actions={<RangePicker />}
      />

      {error && <ErrorState message={error} />}

      <div className="grid grid-cols-2 md:grid-cols-3 xl:grid-cols-4 gap-4 mb-6">
        {loading
          ? Array.from({ length: 8 }).map((_, i) => <SkeletonCard key={i} />)
          : cards.map((c, i) => <KpiCard key={c.label} {...c} delay={i * 0.03} />)}
      </div>

      <div className="grid lg:grid-cols-3 gap-4 mb-6">
        <Card className="lg:col-span-2 p-5">
          <h3 className="font-semibold text-neutral-900 mb-1">Leads &amp; conversions</h3>
          <p className="text-xs text-neutral-400 mb-4">Daily new leads and conversions over the selected period</p>
          {loading ? (
            <Skeleton className="h-64 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={264}>
              <AreaChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <defs>
                  <linearGradient id="gLeads" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#0071E3" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#0071E3" stopOpacity={0} />
                  </linearGradient>
                  <linearGradient id="gConv" x1="0" y1="0" x2="0" y2="1">
                    <stop offset="0%" stopColor="#34C759" stopOpacity={0.25} />
                    <stop offset="100%" stopColor="#34C759" stopOpacity={0} />
                  </linearGradient>
                </defs>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(d) => new Date(String(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} labelFormatter={(d) => new Date(String(d)).toLocaleDateString('en-US', { weekday: 'short', month: 'short', day: 'numeric' })} />
                <Area type="monotone" dataKey="leads" name="New leads" stroke="#0071E3" strokeWidth={2} fill="url(#gLeads)" animationDuration={700} />
                <Area type="monotone" dataKey="conversions" name="Conversions" stroke="#34C759" strokeWidth={2} fill="url(#gConv)" animationDuration={700} />
              </AreaChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-5" delay={0.05}>
          <h3 className="font-semibold text-neutral-900 mb-1">Sentiment mix</h3>
          <p className="text-xs text-neutral-400 mb-4">Across calls and WhatsApp messages</p>
          {sentimentSplit ? (
            sentimentSplit.every((s) => s.value === 0) ? (
              <EmptyState icon={<span />} title="No sentiment data" description="No analyzed interactions yet." />
            ) : (
              <ResponsiveContainer width="100%" height={264}>
                <PieChart>
                  <Pie data={sentimentSplit} dataKey="value" nameKey="name" innerRadius={58} outerRadius={88} paddingAngle={3} animationDuration={700}>
                    <Cell fill="#34C759" />
                    <Cell fill="#FFCC00" />
                    <Cell fill="#FF3B30" />
                  </Pie>
                  <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} />
                </PieChart>
              </ResponsiveContainer>
            )
          ) : (
            <Skeleton className="h-64 w-full" />
          )}
          <div className="flex justify-center gap-4 mt-2 text-xs text-neutral-500">
            {sentimentSplit?.map((s) => (
              <span key={s.name} className="inline-flex items-center gap-1.5">
                <span className={`w-2 h-2 rounded-full ${s.name === 'Positive' ? 'bg-emerald-500' : s.name === 'Neutral' ? 'bg-amber-400' : 'bg-red-500'}`} />
                {s.name} ({s.value})
              </span>
            ))}
          </div>
        </Card>
      </div>

      <div className="grid lg:grid-cols-2 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold text-neutral-900 mb-1">Interaction volume</h3>
          <p className="text-xs text-neutral-400 mb-4">Calls + WhatsApp messages per day</p>
          {loading ? (
            <Skeleton className="h-56 w-full" />
          ) : (
            <ResponsiveContainer width="100%" height={224}>
              <BarChart data={series} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
                <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" vertical={false} />
                <XAxis dataKey="date" tickFormatter={(d) => new Date(String(d)).toLocaleDateString('en-US', { month: 'short', day: 'numeric' })} tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} minTickGap={24} />
                <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
                <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} cursor={{ fill: '#F5F5F7' }} />
                <Bar dataKey="interactions" name="Interactions" fill="#0071E3" radius={[6, 6, 0, 0]} animationDuration={700} />
              </BarChart>
            </ResponsiveContainer>
          )}
        </Card>

        <Card className="p-5" delay={0.05}>
          <div className="flex items-center justify-between mb-4">
            <div>
              <h3 className="font-semibold text-neutral-900">Recent activity</h3>
              <p className="text-xs text-neutral-400 mt-0.5">Latest recorded changes</p>
            </div>
            <Link to="/audit-logs" className="text-sm text-blue-600 hover:underline">View all</Link>
          </div>
          {activity === null ? (
            <div className="space-y-3">{Array.from({ length: 5 }).map((_, i) => <Skeleton key={i} className="h-10 w-full" />)}</div>
          ) : activity.length === 0 ? (
            <EmptyState icon={<span />} title="No activity yet" description="Actions will appear here as your team works." />
          ) : (
            <div className="space-y-1">
              {activity.map((a) => (
                <motion.div key={a.id} initial={{ opacity: 0, x: -8 }} animate={{ opacity: 1, x: 0 }} className="flex items-center justify-between px-3 py-2 rounded-xl hover:bg-neutral-50 transition-colors">
                  <div className="min-w-0">
                    <p className="text-sm text-neutral-800 truncate">
                      {a.action} <span className="text-neutral-400">· {a.user_email}</span>
                    </p>
                    <p className="text-xs text-neutral-400">{timeAgo(a.created_at)}</p>
                  </div>
                  <Badge tone="gray">{a.entity_type}</Badge>
                </motion.div>
              ))}
            </div>
          )}
        </Card>
      </div>

      <div className="mt-4 text-xs text-neutral-400">
        Average call duration: {kpis.callsAvgDuration ? formatDuration(kpis.callsAvgDuration) : '—'} ·
        Positive call share: {kpis.callsPositiveShare != null ? `${kpis.callsPositiveShare.toFixed(0)}%` : 'no data'} ·
        Positive WhatsApp share: {kpis.whatsappPositiveShare != null ? `${kpis.whatsappPositiveShare.toFixed(0)}%` : 'no data'}
      </div>
    </div>
  );
}
