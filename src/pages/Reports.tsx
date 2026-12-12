import { useEffect, useState } from 'react';
import { Download, FileText } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Lead, Customer, Call, Message, FollowUp, Conversion } from '@/lib/types';
import { PageHeader, Card, ErrorState } from '@/components/ui';
import { useKpis } from '@/lib/analytics';
import { LEAD_STATUS_LABELS } from '@/lib/format';

type ReportKey = 'executive' | 'leads' | 'customers' | 'calls' | 'whatsapp' | 'conversion' | 'followups';

const REPORTS: Array<{ key: ReportKey; title: string; description: string }> = [
  { key: 'executive', title: 'Executive summary', description: 'Headline KPIs for the selected period' },
  { key: 'leads', title: 'Lead report', description: 'All leads with status, source and owner' },
  { key: 'customers', title: 'Customer report', description: 'Customer accounts with segment and value' },
  { key: 'calls', title: 'Call report', description: 'Call records with outcomes and sentiment' },
  { key: 'whatsapp', title: 'WhatsApp report', description: 'Message records with direction and status' },
  { key: 'conversion', title: 'Conversion report', description: 'Conversion events with deal values' },
  { key: 'followups', title: 'Follow-up report', description: 'Follow-up tasks with completion state' },
];

function downloadCsv(filename: string, rows: Array<Record<string, unknown>>) {
  if (!rows.length) return;
  const headers = Object.keys(rows[0]);
  const escape = (v: unknown) => `"${String(v ?? '').split('"').join('""')}"`;
  const csv = [headers.join(','), ...rows.map((r) => headers.map((h) => escape(r[h])).join(','))].join('\n');
  const blob = new Blob([csv], { type: 'text/csv' });
  const url = URL.createObjectURL(blob);
  const a = document.createElement('a');
  a.href = url;
  a.download = filename;
  a.click();
  URL.revokeObjectURL(url);
}

export default function Reports() {
  const { kpis, start, end } = useKpis();
  const [error, setError] = useState<string | null>(null);
  const [exporting, setExporting] = useState<ReportKey | null>(null);

  const exportReport = async (key: ReportKey) => {
    setExporting(key);
    setError(null);
    try {
      if (key === 'executive') {
        downloadCsv('executive-summary.csv', [
          { metric: 'Total leads', value: kpis.totalLeads },
          { metric: 'Total customers', value: kpis.totalCustomers },
          { metric: 'New leads in period', value: kpis.newLeads },
          { metric: 'Converted in period', value: kpis.converted },
          { metric: 'Conversion rate %', value: kpis.conversionRate?.toFixed(1) ?? 'n/a' },
          { metric: 'Avg response hours', value: kpis.avgResponseHours?.toFixed(1) ?? 'n/a' },
          { metric: 'Follow-up completion %', value: kpis.followUpCompletion?.toFixed(0) ?? 'n/a' },
          { metric: 'Engagement score', value: kpis.engagementScore },
          { metric: 'Reactivation rate %', value: kpis.reactivationRate?.toFixed(0) ?? 'n/a' },
          { metric: 'Calls in period', value: kpis.callsTotal },
          { metric: 'WhatsApp messages in period', value: kpis.whatsappTotal },
          { metric: 'Period start', value: start.toISOString().slice(0, 10) },
          { metric: 'Period end', value: end.toISOString().slice(0, 10) },
        ]);
      } else if (key === 'leads') {
        const { data, error: e } = await supabase.from('leads').select('*').order('created_at', { ascending: false });
        if (e) throw e;
        downloadCsv('leads.csv', ((data ?? []) as Lead[]).map((l) => ({
          name: `${l.first_name} ${l.last_name}`, email: l.email, phone: l.phone, company: l.company,
          status: LEAD_STATUS_LABELS[l.status] ?? l.status, priority: l.priority, source: l.source,
          created_at: l.created_at.slice(0, 10),
        })));
      } else if (key === 'customers') {
        const { data, error: e } = await supabase.from('customers').select('*').order('created_at', { ascending: false });
        if (e) throw e;
        downloadCsv('customers.csv', ((data ?? []) as Customer[]).map((c) => ({
          name: `${c.first_name} ${c.last_name}`, email: c.email, company: c.company, segment: c.segment,
          status: c.status, lifetime_value: c.lifetime_value, last_engaged: c.last_engaged_at?.slice(0, 10) ?? '',
        })));
      } else if (key === 'calls') {
        const { data, error: e } = await supabase.from('calls').select('*').order('call_date', { ascending: false });
        if (e) throw e;
        downloadCsv('calls.csv', ((data ?? []) as Call[]).map((x) => ({
          date: x.call_date.slice(0, 10), direction: x.direction, status: x.status, outcome: x.outcome,
          duration_seconds: x.duration_seconds, sentiment: x.sentiment ?? '', intent: x.intent ?? '', data_source: x.data_source,
        })));
      } else if (key === 'whatsapp') {
        const { data, error: e } = await supabase.from('messages').select('*').order('sent_at', { ascending: false });
        if (e) throw e;
        downloadCsv('whatsapp-messages.csv', ((data ?? []) as Message[]).map((x) => ({
          sent_at: x.sent_at.slice(0, 16).replace('T', ' '), direction: x.direction, status: x.status,
          content: x.content, sentiment: x.sentiment ?? '', intent: x.intent ?? '', data_source: x.data_source,
        })));
      } else if (key === 'conversion') {
        const { data, error: e } = await supabase.from('conversions').select('*').order('converted_at', { ascending: false });
        if (e) throw e;
        downloadCsv('conversions.csv', ((data ?? []) as Conversion[]).map((x) => ({
          converted_at: x.converted_at.slice(0, 10), deal_value: x.deal_value, lead_id: x.lead_id, customer_id: x.customer_id ?? '',
        })));
      } else if (key === 'followups') {
        const { data, error: e } = await supabase.from('follow_ups').select('*').order('due_date', { ascending: false });
        if (e) throw e;
        downloadCsv('follow-ups.csv', ((data ?? []) as FollowUp[]).map((x) => ({
          title: x.title, status: x.status, priority: x.priority, due_date: x.due_date.slice(0, 10),
          completed_at: x.completed_at?.slice(0, 10) ?? '',
        })));
      }
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Export failed');
    } finally {
      setExporting(null);
    }
  };

  return (
    <div>
      <PageHeader title="Reports" subtitle="Download CSV exports. Role permissions apply — employees see only their permitted data." />
      {error && <ErrorState message={error} />}
      <div className="grid sm:grid-cols-2 lg:grid-cols-3 gap-4">
        {REPORTS.map((r) => (
          <Card key={r.key} className="p-5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center mb-3">
              <FileText className="w-[18px] h-[18px]" />
            </div>
            <p className="font-medium text-neutral-900">{r.title}</p>
            <p className="text-sm text-neutral-500 mt-0.5 mb-4">{r.description}</p>
            <button
              onClick={() => exportReport(r.key)}
              disabled={exporting !== null}
              className="w-full h-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-sm font-medium text-neutral-700 inline-flex items-center justify-center gap-2 transition disabled:opacity-50"
            >
              <Download className="w-4 h-4" />
              {exporting === r.key ? 'Preparing…' : 'Export CSV'}
            </button>
          </Card>
        ))}
      </div>
      <p className="text-xs text-neutral-400 mt-6">
        PDF export: use your browser's Print to PDF on any dashboard page for a formatted document. CSV exports open directly in Excel or Sheets.
      </p>
    </div>
  );
}
