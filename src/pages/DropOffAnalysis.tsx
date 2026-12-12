import { useEffect, useState } from 'react';
import { GitBranch, Info } from 'lucide-react';
import { ResponsiveContainer, AreaChart, Area, XAxis, YAxis, Tooltip, CartesianGrid } from 'recharts';
import { supabase } from '@/lib/supabase';
import type { Lead, Customer, FollowUp, WorkflowExecution } from '@/lib/types';
import { PageHeader, Card, ErrorState, Skeleton, Badge } from '@/components/ui';
import { formatDate } from '@/lib/format';

interface DropFactor {
  title: string;
  count: number;
  evidence: string;
  examples: string[];
}

export default function DropOffAnalysis() {
  const [factors, setFactors] = useState<DropFactor[] | null>(null);
  const [trend, setTrend] = useState<Array<{ week: string; leads: number; interactions: number }>>([]);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      const [l, c, f, w] = await Promise.all([
        supabase.from('leads').select('*'),
        supabase.from('calls').select('lead_id, call_date'),
        supabase.from('follow_ups').select('*'),
        supabase.from('workflow_executions').select('*'),
      ]);
      if (l.error || f.error || w.error) {
        setError(l.error?.message ?? f.error?.message ?? w.error?.message ?? 'Failed to load');
        return;
      }
      const leads = (l.data ?? []) as Lead[];
      const calls = (c.data ?? []) as Array<{ lead_id: string | null; call_date: string }>;
      const fus = (f.data ?? []) as FollowUp[];
      const execs = (w.data ?? []) as WorkflowExecution[];

      const out: DropFactor[] = [];

      const inactiveLeads = leads.filter((x) => {
        if (['converted', 'lost', 'new'].includes(x.status)) return false;
        const relCalls = calls.filter((cc) => cc.lead_id === x.id);
        return relCalls.length === 0;
      });
      if (inactiveLeads.length) out.push({
        title: 'Lead inactivity',
        count: inactiveLeads.length,
        evidence: 'Active leads with zero recorded calls.',
        examples: inactiveLeads.slice(0, 3).map((x) => `${x.first_name} ${x.last_name} (${x.status}, created ${formatDate(x.created_at)})`),
      });

      const overdue = fus.filter((x) => x.status === 'pending' && new Date(x.due_date).getTime() < Date.now());
      if (overdue.length) out.push({
        title: 'Incomplete follow-ups',
        count: overdue.length,
        evidence: 'Follow-up tasks past their due date without completion.',
        examples: overdue.slice(0, 3).map((x) => `${x.title} (due ${formatDate(x.due_date)})`),
      });

      const failed = execs.filter((x) => x.status === 'failed');
      if (failed.length) out.push({
        title: 'Workflow abandonment',
        count: failed.length,
        evidence: 'Workflow executions that ended in failure.',
        examples: failed.slice(0, 3).map((x) => x.error ?? `Execution ${x.id.slice(0, 8)}`),
      });

      const staleCustomers = leads.filter((x) => x.status === 'contacted' && Date.now() - new Date(x.updated_at).getTime() > 30 * 86400000);
      if (staleCustomers.length) out.push({
        title: 'Engagement decline',
        count: staleCustomers.length,
        evidence: 'Contacted leads with no update in over 30 days.',
        examples: staleCustomers.slice(0, 3).map((x) => `${x.first_name} ${x.last_name} (last update ${formatDate(x.updated_at)})`),
      });

      // weekly trend of new leads vs interactions (last 8 weeks)
      const weeks: Array<{ week: string; leads: number; interactions: number }> = [];
      for (let i = 7; i >= 0; i--) {
        const ws = new Date(); ws.setDate(ws.getDate() - i * 7); ws.setHours(0, 0, 0, 0);
        const we = new Date(ws); we.setDate(we.getDate() + 7);
        weeks.push({
          week: ws.toLocaleDateString('en-US', { month: 'short', day: 'numeric' }),
          leads: leads.filter((x) => { const t = new Date(x.created_at); return t >= ws && t < we; }).length,
          interactions: calls.filter((x) => { const t = new Date(x.call_date); return t >= ws && t < we; }).length,
        });
      }
      setTrend(weeks);
      setFactors(out);
    })();
  }, []);

  return (
    <div>
      <PageHeader title="Customer Drop-off Analysis" subtitle="Where engagement weakens across the pipeline, with supporting records" />
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>Each factor lists the affected records so you can verify it directly. Counts reflect current data, not a projection.</p>
      </div>
      {error && <ErrorState message={error} />}

      <Card className="p-5 mb-6">
        <h3 className="font-semibold text-neutral-900 mb-1">Weekly lead inflow vs call interactions</h3>
        <p className="text-xs text-neutral-400 mb-4">Diverging lines indicate engagement falling behind lead volume</p>
        <ResponsiveContainer width="100%" height={260}>
          <AreaChart data={trend} margin={{ top: 4, right: 4, bottom: 0, left: -20 }}>
            <defs>
              <linearGradient id="gDl" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#0071E3" stopOpacity={0.25} /><stop offset="100%" stopColor="#0071E3" stopOpacity={0} />
              </linearGradient>
              <linearGradient id="gDi" x1="0" y1="0" x2="0" y2="1">
                <stop offset="0%" stopColor="#FF9500" stopOpacity={0.25} /><stop offset="100%" stopColor="#FF9500" stopOpacity={0} />
              </linearGradient>
            </defs>
            <CartesianGrid strokeDasharray="3 3" stroke="#ECECEE" vertical={false} />
            <XAxis dataKey="week" tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} />
            <YAxis tick={{ fontSize: 11, fill: '#86868B' }} axisLine={false} tickLine={false} allowDecimals={false} />
            <Tooltip contentStyle={{ borderRadius: 14, border: '1px solid #ECECEE', fontSize: 12 }} />
            <Area type="monotone" dataKey="leads" name="New leads" stroke="#0071E3" strokeWidth={2} fill="url(#gDl)" />
            <Area type="monotone" dataKey="interactions" name="Call interactions" stroke="#FF9500" strokeWidth={2} fill="url(#gDi)" />
          </AreaChart>
        </ResponsiveContainer>
      </Card>

      {factors === null ? (
        <div className="space-y-3">{Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-[22px]" />)}</div>
      ) : factors.length === 0 ? (
        <Card className="p-8 text-center text-sm text-neutral-500">No drop-off signals detected.</Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {factors.map((f, i) => (
            <Card key={f.title} className="p-5" delay={i * 0.04}>
              <div className="flex items-center justify-between mb-2">
                <div className="flex items-center gap-2.5">
                  <div className="w-8 h-8 rounded-xl bg-amber-50 text-amber-600 flex items-center justify-center"><GitBranch className="w-4 h-4" /></div>
                  <p className="font-medium text-neutral-900">{f.title}</p>
                </div>
                <Badge tone="amber">{f.count}</Badge>
              </div>
              <p className="text-sm text-neutral-500 mb-2">{f.evidence}</p>
              <ul className="space-y-1">
                {f.examples.map((e, j) => <li key={j} className="text-xs text-neutral-400">• {e}</li>)}
              </ul>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
