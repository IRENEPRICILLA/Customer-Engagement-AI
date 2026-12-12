import { useEffect, useState } from 'react';
import { GraduationCap, Info, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Lead, FollowUp, Customer, Conversion } from '@/lib/types';
import { PageHeader, Card, Badge, ErrorState, Skeleton, TypingIndicator } from '@/components/ui';
import { useKpis } from '@/lib/analytics';
import { formatDate } from '@/lib/format';

interface Recommendation {
  problem: string;
  metrics: string;
  evidence: string;
  action: string;
  priority: 'high' | 'medium' | 'low';
  confidence: string;
}

export default function BusinessAdvisor() {
  const { profile } = useAuth();
  const { kpis } = useKpis();
  const [recs, setRecs] = useState<Recommendation[] | null>(null);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!profile?.org_id) return;
      setError(null);
      const [l, f, c, conv] = await Promise.all([
        supabase.from('leads').select('*'),
        supabase.from('follow_ups').select('*'),
        supabase.from('customers').select('*'),
        supabase.from('conversions').select('*'),
      ]);
      if (l.error || f.error || c.error || conv.error) {
        setError(l.error?.message ?? f.error?.message ?? c.error?.message ?? conv.error?.message ?? 'Failed to load');
        return;
      }
      const leads = (l.data ?? []) as Lead[];
      const fus = (f.data ?? []) as FollowUp[];
      const customers = (c.data ?? []) as Customer[];
      const conversions = (conv.data ?? []) as Conversion[];

      const now = Date.now();
      const out: Recommendation[] = [];

      const urgentLeads = leads.filter((x) => ['interested', 'qualified'].includes(x.status) && (x.priority === 'urgent' || x.priority === 'high'));
      if (urgentLeads.length) out.push({
        problem: 'High-priority leads awaiting action',
        metrics: `${urgentLeads.length} interested/qualified lead(s) marked high or urgent priority`,
        evidence: urgentLeads.slice(0, 3).map((x) => `${x.first_name} ${x.last_name} (${x.priority})`).join('; '),
        action: 'Assign owners and require same-day contact on these leads.',
        priority: 'high',
        confidence: 'Direct data match',
      });

      const overdueFus = fus.filter((x) => x.status === 'pending' && new Date(x.due_date).getTime() < now);
      if (overdueFus.length) out.push({
        problem: 'Overdue follow-ups eroding conversion odds',
        metrics: `${overdueFus.length} overdue task(s); completion rate ${kpis.followUpCompletion != null ? kpis.followUpCompletion.toFixed(0) + '%' : 'unavailable'}`,
        evidence: overdueFus.slice(0, 3).map((x) => `"${x.title}" due ${formatDate(x.due_date)}`).join('; '),
        action: 'Run a catch-up block today: complete or reschedule every overdue task.',
        priority: 'high',
        confidence: 'Direct data match',
      });

      const inactive = customers.filter((x) => ['at_risk', 'inactive'].includes(x.segment));
      if (inactive.length) out.push({
        problem: 'Low-engagement customer segment',
        metrics: `${inactive.length} customer(s) in at-risk or inactive segments`,
        evidence: inactive.slice(0, 3).map((x) => `${x.first_name} ${x.last_name} (${x.segment}, LTV ${x.lifetime_value})`).join('; '),
        action: 'Launch a win-back workflow with a concrete offer and a 2-week deadline.',
        priority: 'medium',
        confidence: 'Segment-based inference',
      });

      if (kpis.conversionRate != null && kpis.prev?.conversionRate != null && kpis.conversionRate < kpis.prev.conversionRate) {
        out.push({
          problem: 'Conversion rate declining vs previous period',
          metrics: `${kpis.conversionRate.toFixed(1)}% now vs ${kpis.prev.conversionRate.toFixed(1)}% previous period`,
          evidence: 'Compare the Conversion Insights page for per-factor evidence.',
          action: 'Review response times on new leads this week; delay is the most common convertible-leads killer.',
          priority: 'high',
          confidence: 'Trend inference — correlation, not proven cause',
        });
      }

      const avgDeal = conversions.length ? conversions.reduce((a, x) => a + x.deal_value, 0) / conversions.length : 0;
      if (kpis.newLeads > 0 && kpis.converted === 0) {
        out.push({
          problem: 'No conversions this period despite new leads',
          metrics: `${kpis.newLeads} new lead(s), 0 conversions, avg historical deal ${avgDeal.toFixed(0)}`,
          evidence: 'Zero converted_at timestamps recorded in the current window.',
          action: 'Check whether qualification criteria are too strict or follow-ups are stalling.',
          priority: 'medium',
          confidence: 'Direct data match',
        });
      }

      if (!out.length) {
        out.push({
          problem: 'No urgent issues detected',
          metrics: `Conversion rate ${kpis.conversionRate != null ? kpis.conversionRate.toFixed(1) + '%' : 'n/a'}, follow-up completion ${kpis.followUpCompletion != null ? kpis.followUpCompletion.toFixed(0) + '%' : 'n/a'}`,
          evidence: 'All monitored thresholds are within normal ranges for the current period.',
          action: 'Keep cadence; revisit after the next weekly review.',
          priority: 'low',
          confidence: 'Direct data match',
        });
      }
      setRecs(out);
    })();
  }, [profile?.org_id, kpis.followUpCompletion, kpis.conversionRate, kpis.prev?.conversionRate, kpis.newLeads, kpis.converted]);

  const prioTone = (p: string): 'red' | 'amber' | 'gray' => (p === 'high' ? 'red' : p === 'medium' ? 'amber' : 'gray');

  return (
    <div>
      <PageHeader title="Business Advisor" subtitle="Recommendations computed from your live metrics and records" />
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>Recommendations are generated from database calculations, not invented. Each lists its evidence and confidence level.</p>
      </div>
      {error && <ErrorState message={error} />}
      {recs === null ? (
        <div className="space-y-3">
          <TypingIndicator />
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-28 rounded-[22px]" />)}
        </div>
      ) : (
        <div className="space-y-3">
          {recs.map((r, i) => (
            <Card key={i} className="p-5" delay={i * 0.04}>
              <div className="flex flex-wrap items-center gap-2 mb-2">
                <div className="w-8 h-8 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><GraduationCap className="w-4 h-4" /></div>
                <p className="font-medium text-neutral-900 flex-1">{r.problem}</p>
                <Badge tone={prioTone(r.priority)}>{r.priority} priority</Badge>
              </div>
              <dl className="text-sm space-y-1.5 mt-3">
                <div><dt className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Metrics</dt><dd className="text-neutral-700">{r.metrics}</dd></div>
                <div><dt className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Evidence</dt><dd className="text-neutral-700">{r.evidence}</dd></div>
                <div><dt className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Suggested action</dt><dd className="text-neutral-700">{r.action}</dd></div>
                <div><dt className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Confidence</dt><dd className="text-neutral-500">{r.confidence}</dd></div>
              </dl>
            </Card>
          ))}
        </div>
      )}
      <p className="flex items-center gap-1.5 text-xs text-neutral-400 mt-4"><Loader2 className="w-3 h-3" /> Refreshed with each dashboard metric update.</p>
    </div>
  );
}
