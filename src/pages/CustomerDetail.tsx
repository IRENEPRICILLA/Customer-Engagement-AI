import { useEffect, useState, useCallback } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeft } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Customer, Call, Message } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState } from '@/components/ui';
import { formatDate, formatCurrency, SENTIMENT_LABELS, INTENT_LABELS } from '@/lib/format';

const segmentTone = (s: string): 'blue' | 'green' | 'amber' | 'red' | 'gray' =>
  s === 'active' ? 'green' : s === 'new' ? 'blue' : s === 'at_risk' ? 'amber' : s === 'churned' ? 'red' : 'gray';

export default function CustomerDetail() {
  const { id } = useParams<{ id: string }>();
  const [customer, setCustomer] = useState<Customer | null>(null);
  const [calls, setCalls] = useState<Call[]>([]);
  const [messages, setMessages] = useState<Message[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [segment, setSegment] = useState('');

  const load = useCallback(async () => {
    if (!id) return;
    setLoading(true);
    const [custRes, callsRes, msgsRes] = await Promise.all([
      supabase.from('customers').select('*').eq('id', id).maybeSingle(),
      supabase.from('calls').select('*').eq('customer_id', id).order('call_date', { ascending: false }),
      supabase.from('messages').select('*').eq('customer_id', id).order('sent_at', { ascending: false }),
    ]);
    if (custRes.error) { setError(custRes.error.message); setLoading(false); return; }
    setCustomer(custRes.data as Customer | null);
    setCalls((callsRes.data ?? []) as Call[]);
    setMessages((msgsRes.data ?? []) as Message[]);
    if (custRes.data) setSegment((custRes.data as Customer).segment);
    setLoading(false);
  }, [id]);

  useEffect(() => { load(); }, [load]);

  if (loading) return <div className="flex justify-center py-24"><Spinner /></div>;
  if (!customer) return <ErrorState message="Customer not found." />;

  const saveSegment = async (s: string) => {
    setSegment(s);
    const { error: err } = await supabase.from('customers').update({ segment: s }).eq('id', customer.id);
    if (err) setError(err.message);
  };

  return (
    <div>
      <Link to="/customers" className="inline-flex items-center gap-1.5 text-sm text-neutral-500 hover:text-neutral-800 mb-4 transition">
        <ArrowLeft className="w-4 h-4" /> All customers
      </Link>
      <PageHeader
        title={`${customer.first_name} ${customer.last_name}`}
        subtitle={customer.company || customer.email}
        actions={
          <select value={segment} onChange={(e) => saveSegment(e.target.value)} className="h-10 rounded-xl border border-neutral-200 px-3 text-sm bg-white text-neutral-700 capitalize" aria-label="Change segment">
            {['new', 'active', 'at_risk', 'inactive', 'churned'].map((s) => <option key={s} value={s}>{s.replace('_', ' ')}</option>)}
          </select>
        }
      />

      <div className="grid lg:grid-cols-3 gap-4">
        <Card className="p-5">
          <h3 className="font-semibold text-neutral-900 mb-4">Profile</h3>
          <dl className="space-y-3 text-sm">
            <div className="flex justify-between"><dt className="text-neutral-400">Segment</dt><dd><Badge tone={segmentTone(customer.segment)}>{customer.segment.replace('_', ' ')}</Badge></dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Status</dt><dd className="capitalize text-neutral-800">{customer.status}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Lifetime value</dt><dd className="font-medium text-neutral-900">{formatCurrency(customer.lifetime_value)}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Email</dt><dd className="text-neutral-800 break-all">{customer.email || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Phone</dt><dd className="text-neutral-800">{customer.phone || '—'}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Customer since</dt><dd>{formatDate(customer.created_at)}</dd></div>
            <div className="flex justify-between"><dt className="text-neutral-400">Last engaged</dt><dd>{customer.last_engaged_at ? formatDate(customer.last_engaged_at) : '—'}</dd></div>
          </dl>
        </Card>

        <Card className="p-5 lg:col-span-2">
          <h3 className="font-semibold text-neutral-900 mb-4">Engagement history</h3>
          {calls.length === 0 && messages.length === 0 ? (
            <p className="text-sm text-neutral-400">No recorded interactions yet.</p>
          ) : (
            <div className="space-y-3 max-h-[480px] overflow-y-auto pr-1">
              {[...calls.map((c) => ({ kind: 'Call', date: c.call_date, dir: c.direction, body: c.summary, s: c.sentiment, i: c.intent })),
                ...messages.map((m) => ({ kind: 'WhatsApp', date: m.sent_at, dir: m.direction, body: m.content, s: m.sentiment, i: m.intent }))]
                .sort((a, b) => new Date(b.date).getTime() - new Date(a.date).getTime())
                .map((item, idx) => (
                  <div key={idx} className="flex gap-3 p-3 rounded-2xl border border-neutral-100">
                    <Badge tone={item.kind === 'Call' ? 'blue' : 'green'}>{item.kind}</Badge>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm text-neutral-700">{item.body || `(${item.dir})`}</p>
                      <p className="text-xs text-neutral-400 mt-1">
                        {formatDate(item.date)} · {item.dir}
                        {item.s ? ` · ${SENTIMENT_LABELS[item.s]}` : ''}
                        {item.i ? ` · ${INTENT_LABELS[item.i]}` : ''}
                      </p>
                    </div>
                  </div>
                ))}
            </div>
          )}
        </Card>
      </div>
    </div>
  );
}
