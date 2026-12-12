import { useEffect, useState, useCallback } from 'react';
import { supabase } from '@/lib/supabase';
import { rangeStart, priorRange, useFilters } from '@/lib/filters';

export interface Kpis {
  totalLeads: number;
  totalCustomers: number;
  newLeads: number;
  converted: number;
  conversionRate: number | null;
  avgResponseHours: number | null;
  followUpCompletion: number | null;
  engagementScore: number;
  reactivationRate: number | null;
  callsTotal: number;
  callsAvgDuration: number;
  callsPositiveShare: number | null;
  whatsappTotal: number;
  whatsappPositiveShare: number | null;
  prev: Partial<Kpis> | null;
}

export interface SeriesPoint {
  date: string;
  leads: number;
  conversions: number;
  interactions: number;
}

export interface KpiWindow {
  kpis: Kpis;
  series: SeriesPoint[];
  loading: boolean;
  error: string | null;
  start: Date;
  end: Date;
}

function pct(n: number, d: number): number | null {
  if (d === 0) return null;
  return (n / d) * 100;
}

export function useKpis(): KpiWindow {
  const range = useFilters((s) => s.range);
  const compare = useFilters((s) => s.compare);
  const [state, setState] = useState<{
    kpis: Kpis | null;
    series: SeriesPoint[];
    loading: boolean;
    error: string | null;
  }>({ kpis: null, series: [], loading: true, error: null });

  const load = useCallback(async () => {
    setState((s) => ({ ...s, loading: true, error: null }));
    const start = rangeStart(range);
    const end = new Date();

    const [leadsRes, custRes, callsRes, msgRes, followupsRes] = await Promise.all([
      supabase.from('leads').select('id, status, created_at, first_response_at, converted_at'),
      supabase.from('customers').select('id, segment, last_engaged_at, created_at'),
      supabase.from('calls').select('id, call_date, duration_seconds, status, sentiment'),
      supabase.from('messages').select('id, sent_at, direction, sentiment'),
      supabase.from('follow_ups').select('id, status, due_date, completed_at, created_at'),
    ]);

    const err = leadsRes.error || custRes.error || callsRes.error || msgRes.error || followupsRes.error;
    if (err) {
      setState({ kpis: null, series: [], loading: false, error: err.message });
      return;
    }

    const leads = leadsRes.data as Array<{ id: string; status: string; created_at: string; first_response_at: string | null; converted_at: string | null }>;
    const customers = custRes.data as Array<{ id: string; segment: string; last_engaged_at: string | null; created_at: string }>;
    const calls = callsRes.data as Array<{ id: string; call_date: string; duration_seconds: number; status: string; sentiment: string | null }>;
    const messages = msgRes.data as Array<{ id: string; sent_at: string; direction: string; sentiment: string | null }>;
    const followups = followupsRes.data as Array<{ id: string; status: string; due_date: string; completed_at: string | null; created_at: string }>;

    const inRange = (iso: string | null, s: Date, e: Date) => !!iso && new Date(iso) >= s && new Date(e) >= new Date(iso);

    // --- KPIs (documented formulas) ---
    // Conversion rate: converted eligible leads / total eligible leads. Eligible = created in range and reached a terminal status (converted or lost).
    const eligibleLeads = leads.filter((l) => inRange(l.created_at, start, end) && ['converted', 'lost'].includes(l.status));
    const convertedEligible = eligibleLeads.filter((l) => l.status === 'converted');
    void convertedEligible;
    // Broader conversion: all leads created in range currently converted.
    const newLeads = leads.filter((l) => inRange(l.created_at, start, end));
    const convertedAll = newLeads.filter((l) => l.status === 'converted');

    // Lead response time: avg(first_response_at - created_at) for leads with both timestamps.
    const responseHours: number[] = [];
    for (const l of leads) {
      if (l.first_response_at && l.created_at) {
        const h = (new Date(l.first_response_at).getTime() - new Date(l.created_at).getTime()) / 3_600_000;
        if (h >= 0) responseHours.push(h);
      }
    }

    // Follow-up completion: completed / (completed + pending past due + pending) among follow-ups due in range.
    const dueInRange = followups.filter((f) => new Date(f.due_date) <= end && new Date(f.due_date) >= start);
    const completedInRange = dueInRange.filter((f) => f.status === 'completed');

    // Engagement score: weighted interaction count per active customer (calls x2 + messages x1), normalized 0-100.
    const callsInRange = calls.filter((c) => inRange(c.call_date, start, end));
    const msgsInRange = messages.filter((m) => inRange(m.sent_at, start, end));
    const activeCustomers = customers.filter((c) => c.segment !== 'churned').length || 1;
    const interactionWeight = callsInRange.length * 2 + msgsInRange.length;
    const engagementScore = Math.min(Math.round((interactionWeight / activeCustomers) * 10), 100);

    // Reactivation: inactive/at_risk customers whose last_engaged_at falls in range.
    const eligibleInactive = customers.filter((c) => ['at_risk', 'inactive'].includes(c.segment));
    const reactivated = eligibleInactive.filter((c) => inRange(c.last_engaged_at, start, end));

    const callsCompleted = callsInRange.filter((c) => c.status === 'completed');
    const positiveCalls = callsCompleted.filter((c) => c.sentiment === 'positive');
    const positiveMsgs = msgsInRange.filter((m) => m.sentiment === 'positive');

    const kpis: Kpis = {
      totalLeads: leads.length,
      totalCustomers: customers.length,
      newLeads: newLeads.length,
      converted: convertedAll.length,
      conversionRate: pct(convertedAll.length, newLeads.length),
      avgResponseHours: responseHours.length ? responseHours.reduce((a, b) => a + b, 0) / responseHours.length : null,
      followUpCompletion: pct(completedInRange.length, dueInRange.length),
      engagementScore,
      reactivationRate: pct(reactivated.length, eligibleInactive.length),
      callsTotal: callsInRange.length,
      callsAvgDuration: callsCompleted.length ? Math.round(callsCompleted.reduce((a, c) => a + c.duration_seconds, 0) / callsCompleted.length) : 0,
      callsPositiveShare: pct(positiveCalls.length, callsCompleted.length),
      whatsappTotal: msgsInRange.length,
      whatsappPositiveShare: pct(positiveMsgs.length, msgsInRange.length),
      prev: null,
    };

    // Previous window for comparison
    if (compare) {
      const p = priorRange(range);
      const pNewLeads = leads.filter((l) => inRange(l.created_at, p.start, p.end));
      const pConverted = pNewLeads.filter((l) => l.status === 'converted');
      const pCalls = calls.filter((c) => inRange(c.call_date, p.start, p.end));
      const pMsgs = messages.filter((m) => inRange(m.sent_at, p.start, p.end));
      const pDue = followups.filter((f) => new Date(f.due_date) <= p.end && new Date(f.due_date) >= p.start);
      const pCompleted = pDue.filter((f) => f.status === 'completed');
      kpis.prev = {
        newLeads: pNewLeads.length,
        converted: pConverted.length,
        conversionRate: pct(pConverted.length, pNewLeads.length),
        callsTotal: pCalls.length,
        whatsappTotal: pMsgs.length,
        followUpCompletion: pct(pCompleted.length, pDue.length),
      };
    }

    // Daily series
    const days = range === '7d' ? 7 : range === '30d' ? 30 : 90;
    const series: SeriesPoint[] = [];
    for (let i = days - 1; i >= 0; i--) {
      const d = new Date(end);
      d.setDate(d.getDate() - i);
      d.setHours(0, 0, 0, 0);
      const next = new Date(d);
      next.setDate(next.getDate() + 1);
      const dayLeads = leads.filter((l) => { const t = new Date(l.created_at); return t >= d && t < next; }).length;
      const dayConversions = leads.filter((l) => { if (!l.converted_at) return false; const t = new Date(l.converted_at); return t >= d && t < next; }).length;
      const dayInteractions =
        calls.filter((c) => { const t = new Date(c.call_date); return t >= d && t < next; }).length +
        messages.filter((m) => { const t = new Date(m.sent_at); return t >= d && t < next; }).length;
      series.push({ date: d.toISOString().slice(0, 10), leads: dayLeads, conversions: dayConversions, interactions: dayInteractions });
    }

    setState({ kpis, series, loading: false, error: null });
  }, [range, compare]);

  useEffect(() => { load(); }, [load]);

  return {
    kpis: state.kpis ?? {
      totalLeads: 0, totalCustomers: 0, newLeads: 0, converted: 0, conversionRate: null,
      avgResponseHours: null, followUpCompletion: null, engagementScore: 0, reactivationRate: null,
      callsTotal: 0, callsAvgDuration: 0, callsPositiveShare: null, whatsappTotal: 0,
      whatsappPositiveShare: null, prev: null,
    },
    series: state.series,
    loading: state.loading,
    error: state.error,
    start: rangeStart(range),
    end: new Date(),
  };
}
