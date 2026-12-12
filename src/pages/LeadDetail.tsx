import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft, Phone, MessageCircle, CheckSquare, ArrowRightLeft, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Lead, Call, Message, FollowUp } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState } from '@/components/ui';
import { formatDate, formatDateTime, formatDuration, LEAD_STATUS_LABELS, SOURCE_LABELS, INTENT_LABELS, SENTIMENT_LABELS } from '@/lib/format';

const statusTone = (s: string): 'blue' | 'green' | 'amber' | 'red' | 'gray' =>
  s === 'converted' ? 'green' : s === 'lost' ? 'red' : s === 'new' ? 'blue' : s === 'follow_up' ? 'amber' : 'gray';

export default function LeadDetail() {
  const { id } = useParams<{ id: string }>();
  const [lead, setLead] = useState<Lead | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [followUps, setFollowUps] = useState<FollowUp[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [converting, setConverting] = useState(false);
  const [convertError, setConvertError] = useState<string | null>(null);

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [leadRes, callsRes, msgsRes, fuRes] = await Promise.all([
      supabase.from('leads').select('*').eq('id', id).maybeSingle(),
      supabase.from('calls').select('*').eq('lead_id', id).order('call_date', { ascending: false }),
      supabase.from('messages').select('*').eq('lead_id', id).order('sent_at', { ascending: false }),
      supabase.from('follow_ups').select('*').eq('lead_id', id).order('due_date'),
    ]);
    if (leadRes.error) { setError(leadRes.error.message); setLoading(false); return; }
    setLead(leadRes.data as Lead | null);
    setCalls((callsRes.data ?? []) as Call[]);
    setMessages((msgsRes.data ?? []) as Message[]);
    setFollowUps((fuRes.data ?? []) as FollowUp[]);
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  const convert = async () => {
    if (!lead) return;
    setConverting(true);
    setConvertError(null);
    const now = new Date().toISOString();
    const { data: cust, error: custErr } = await supabase
      .from('customers')
      .insert({
        org_id: lead.org_id,
        lead_id: lead.id,
        first_name: lead.first_name,
        last_name: lead.last_name,
        email: lead.email,
        phone: lead.phone,
        company: lead.company,
        segment: 'new',
        status: 'active',
      })
      .select('id')
      .maybeSingle();
    if (custErr) { setConvertError(custErr.message); setConverting(false); return; }
    const { error: convErr } = await supabase.from('conversions').insert({
      org_id: lead.org_id, lead_id: lead.id, customer_id: cust?.id ?? null, deal_value: 0, converted_at: now,
    });
    if (convErr) { setConvertError(convErr.message); setConverting(false); return; }
    const { error: updErr } = await supabase.from('leads').update({ status: 'converted', converted_at: now }).eq('id', lead.id);
    setConverting(false);
    if (updErr) setConvertError(updErr.message);
    else load();
  };

  if (loading) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (!lead) return <ErrorState message="Lead not found." />;

  return (
    <div>
      <Link to="/leads" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-800 mb-4 transition">
        <ArrowLeft className="w-4 h-4" /> All leads
      </Link>
      <PageHeader
        title={`${lead.first_name} ${lead.last_name}`}
        subtitle={`${lead.company || 'No company'} · ${SOURCE_LABELS[lead.source] ?? lead.source}`}
        actions={
          lead.status !== 'converted' ? (
            <button onClick={convert} disabled={converting} className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition disabled:opacity-60">
              {converting ? <Loader2 className="w-4 h-4 animate-spin" /> : <ArrowRightLeft className="w-4 h-4" />} Convert to customer
            </button>
          ) : <Badge tone="green">Converted</Badge>
        }
      />
      {convertError && <ErrorState message={convertError} />}

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold text-neutral-900 mb-4">Details</h3>
          <dl className="space-y-3 text-sm">
            <Row label="Status" value={<Badge tone={statusTone(lead.status)}>{LEAD_STATUS_LABELS[lead.status] ?? lead.status}</Badge>} />
            <Row label="Priority" value={<span className="capitalize text-neutral-800">{lead.priority}</span>} />
            <Row label="Email" value={<span className="text-neutral-800 break-all">{lead.email || '—'}</span>} />
            <Row label="Phone" value={<span className="text-neutral-800">{lead.phone || '—'}</span>} />
            <Row label="Created" value={formatDate(lead.created_at)} />
            <Row label="First response" value={lead.first_response_at ? formatDateTime(lead.first_response_at) : 'No response yet'} />
            <Row label="Response time" value={lead.first_response_at ? `${(((new Date(lead.first_response_at).getTime() - new Date(lead.created_at).getTime()) / 3_600_000) || 0).toFixed(1)} h` : '—'} />
            <Row label="Notes" value={<span className="text-neutral-600">{lead.notes || '—'}</span>} />
          </dl>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h3 className="font-semibold text-neutral-900 mb-4">Interaction timeline</h3>
          {calls.length === 0 && messages.length === 0 && followUps.length === 0 ? (
            <p className="text-sm text-neutral-400">No interactions recorded yet.</p>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {calls.map((c) => (
                <TimelineItem key={c.id} icon={<Phone className="w-4 h-4" />} color="bg-blue-50 text-blue-600" date={formatDateTime(c.call_date)}
                  title={`Call · ${c.direction} · ${formatDuration(c.duration_seconds)}`}
                  body={c.summary} tags={[c.outcome, c.sentiment ? SENTIMENT_LABELS[c.sentiment] : '', c.intent ? INTENT_LABELS[c.intent] : ''].filter(Boolean)} />
              ))}
              {messages.map((m) => (
                <TimelineItem key={m.id} icon={<MessageCircle className="w-4 h-4" />} color="bg-emerald-50 text-emerald-600" date={formatDateTime(m.sent_at)}
                  title={`WhatsApp · ${m.direction}`}
                  body={m.content} tags={[m.status, m.sentiment ? SENTIMENT_LABELS[m.sentiment] : '', m.intent ? INTENT_LABELS[m.intent] : ''].filter(Boolean)} />
              ))}
              {followUps.map((f) => (
                <TimelineItem key={f.id} icon={<CheckSquare className="w-4 h-4" />} color="bg-amber-50 text-amber-600" date={formatDateTime(f.due_date)}
                  title={`Follow-up · ${f.status}`} body={f.title} tags={[f.priority]} />
              ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}

function Row({ label, value }: { label: string; value: React.ReactNode }) {
  return (
    <div className="flex justify-between gap-4">
      <dt className="text-neutral-400 shrink-0">{label}</dt>
      <dd className="text-right">{value}</dd>
    </div>
  );
}

function TimelineItem({ icon, color, date, title, body, tags }: {
  icon: React.ReactNode; color: string; date: string; title: string; body: string; tags: string[];
}) {
  return (
    <div className="flex gap-3 p-3 rounded-2xl border border-neutral-100 hover:border-neutral-200 transition-colors">
      <div className={`w-8 h-8 rounded-xl flex items-center justify-center shrink-0 ${color}`}>{icon}</div>
      <div className="min-w-0 flex-1">
        <div className="flex items-center justify-between gap-2">
          <p className="text-sm font-medium text-neutral-800">{title}</p>
          <span className="text-xs text-neutral-400 shrink-0">{date}</span>
        </div>
        {body && <p className="text-sm text-neutral-500 mt-0.5 line-clamp-2">{body}</p>}
        <div className="flex flex-wrap gap-1.5 mt-1.5">
          {tags.map((t) => <Badge key={t} tone="gray">{t}</Badge>)}
        </div>
      </div>
    </div>
  );
}
