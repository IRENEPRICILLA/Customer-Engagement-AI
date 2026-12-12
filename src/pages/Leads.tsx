import { useEffect, useMemo, useState, useCallback } from 'react';
import { Link } from 'react-router-dom';
import { Plus, Search, ChevronLeft, ChevronRight, X, Loader2, Trash2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Lead } from '@/lib/types';
import { PageHeader, Card, Badge, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { formatDate, LEAD_STATUS_LABELS, SOURCE_LABELS } from '@/lib/format';

const STATUSES = ['new', 'contacted', 'interested', 'qualified', 'follow_up', 'converted', 'lost'] as const;
const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;
const SOURCES = ['website', 'referral', 'whatsapp', 'call', 'campaign', 'social', 'other'] as const;

const statusTone = (s: string): 'blue' | 'green' | 'amber' | 'red' | 'gray' =>
  s === 'converted' ? 'green' : s === 'lost' ? 'red' : s === 'new' ? 'blue' : s === 'follow_up' ? 'amber' : 'gray';

interface MemberRow { id: string; full_name: string; email: string }

export default function Leads() {
  const { profile } = useAuth();
  const [leads, setLeads] = useState<Lead[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState('');
  const [sortBy, setSortBy] = useState<'created_at' | 'priority' | 'status'>('created_at');
  const [page, setPage] = useState(0);
  const [members, setMembers] = useState<MemberRow[]>([]);
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<Lead | null>(null);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);

  const pageSize = 12;
  const isManager = profile?.role === 'admin' || profile?.role === 'manager';

  const load = useCallback(async () => {
    setError(null);
    let query = supabase.from('leads').select('*', { count: 'exact' });
    if (statusFilter) query = query.eq('status', statusFilter);
    if (search) query = query.or(`first_name.ilike.%${search}%,last_name.ilike.%${search}%,email.ilike.%${search}%,company.ilike.%${search}%`);
    query = query.order(sortBy, { ascending: false }).range(page * pageSize, page * pageSize + pageSize - 1);
    const { data, error: err } = await query;
    if (err) setError(err.message);
    else setLeads((data ?? []) as Lead[]);
  }, [search, statusFilter, sortBy, page]);

  useEffect(() => { load(); }, [load]);

  useEffect(() => {
    supabase.from('profiles').select('id, full_name, email').then(({ data }) => setMembers((data ?? []) as MemberRow[]));
  }, []);

  const nameOf = (id: string | null) => members.find((m) => m.id === id)?.full_name || 'Unassigned';
  const totalCount = useMemo(() => (leads && leads.length === pageSize ? page * pageSize + pageSize + 1 : page * pageSize + (leads?.length ?? 0)), [leads, page]);

  const remove = async (lead: Lead) => {
    if (!confirm(`Delete lead "${lead.first_name} ${lead.last_name}"? This cannot be undone.`)) return;
    const { error: err } = await supabase.from('leads').delete().eq('id', lead.id);
    if (err) setError(err.message);
    else load();
  };

  return (
    <div>
      <PageHeader
        title="Leads"
        subtitle={isManager ? 'All leads across your organization' : 'Your assigned leads'}
        actions={<button onClick={() => { setEditing(null); setFormError(null); setShowForm(true); }} className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition"><Plus className="w-4 h-4" /> New lead</button>}
      />

      <Card className="mb-4 p-3 flex flex-col sm:flex-row gap-2">
        <div className="relative flex-1">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 w-4 h-4 text-neutral-400" />
          <input
            value={search}
            onChange={(e) => { setSearch(e.target.value); setPage(0); }}
            placeholder="Search name, email, company…"
            className="w-full h-10 rounded-xl border border-neutral-200 pl-9 pr-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
          />
        </div>
        <select value={statusFilter} onChange={(e) => { setStatusFilter(e.target.value); setPage(0); }} className="h-10 rounded-xl border border-neutral-200 px-3 text-sm bg-white text-neutral-700" aria-label="Filter by status">
          <option value="">All statuses</option>
          {STATUSES.map((s) => <option key={s} value={s}>{LEAD_STATUS_LABELS[s]}</option>)}
        </select>
        <select value={sortBy} onChange={(e) => setSortBy(e.target.value as typeof sortBy)} className="h-10 rounded-xl border border-neutral-200 px-3 text-sm bg-white text-neutral-700" aria-label="Sort by">
          <option value="created_at">Newest first</option>
          <option value="priority">Priority</option>
          <option value="status">Status</option>
        </select>
      </Card>

      {error && <ErrorState message={error} />}

      <Card className="overflow-hidden">
        {leads === null ? (
          <div className="flex items-center justify-center py-16"><Spinner /></div>
        ) : leads.length === 0 ? (
          <EmptyState icon={<Search className="w-6 h-6" />} title="No leads found" description="Try adjusting your search or create a new lead." />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-sm">
              <thead>
                <tr className="text-left text-xs text-neutral-400 border-b border-neutral-100">
                  <th className="px-5 py-3 font-medium">Name</th>
                  <th className="px-5 py-3 font-medium">Company</th>
                  <th className="px-5 py-3 font-medium">Status</th>
                  <th className="px-5 py-3 font-medium">Priority</th>
                  <th className="px-5 py-3 font-medium">Source</th>
                  <th className="px-5 py-3 font-medium">Owner</th>
                  <th className="px-5 py-3 font-medium">Created</th>
                  <th className="px-5 py-3" />
                </tr>
              </thead>
              <tbody>
                {leads.map((l) => (
                  <tr key={l.id} className="border-b border-neutral-50 hover:bg-neutral-50/60 transition-colors">
                    <td className="px-5 py-3">
                      <Link to={`/leads/${l.id}`} className="font-medium text-neutral-900 hover:text-blue-600">{l.first_name} {l.last_name}</Link>
                      <p className="text-xs text-neutral-400">{l.email}</p>
                    </td>
                    <td className="px-5 py-3 text-neutral-600">{l.company}</td>
                    <td className="px-5 py-3"><Badge tone={statusTone(l.status)}>{LEAD_STATUS_LABELS[l.status] ?? l.status}</Badge></td>
                    <td className="px-5 py-3 capitalize text-neutral-600">{l.priority}</td>
                    <td className="px-5 py-3 text-neutral-600">{SOURCE_LABELS[l.source] ?? l.source}</td>
                    <td className="px-5 py-3 text-neutral-600">{nameOf(l.assigned_to)}</td>
                    <td className="px-5 py-3 text-neutral-500 whitespace-nowrap">{formatDate(l.created_at)}</td>
                    <td className="px-5 py-3 text-right">
                      {isManager && (
                        <button onClick={() => remove(l)} className="p-1.5 rounded-lg text-neutral-300 hover:text-red-500 hover:bg-red-50 transition" title="Delete lead">
                          <Trash2 className="w-4 h-4" />
                        </button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-100 text-sm text-neutral-500">
          <span>Page {page + 1}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Previous page"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={() => setPage((p) => p + 1)} disabled={leads !== null && leads.length < pageSize} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Next page"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </Card>

      {showForm && (
        <LeadForm
          lead={editing}
          members={members}
          saving={saving}
          error={formError}
          onClose={() => setShowForm(false)}
          onSave={async (payload) => {
            setSaving(true);
            setFormError(null);
            const { error: err } = editing
              ? await supabase.from('leads').update(payload).eq('id', editing.id)
              : await supabase.from('leads').insert({ ...payload, org_id: profile?.org_id });
            setSaving(false);
            if (err) { setFormError(err.message); return; }
            setShowForm(false);
            load();
          }}
        />
      )}
    </div>
  );
}

function LeadForm({ lead, members, saving, error, onClose, onSave }: {
  lead: Lead | null;
  members: MemberRow[];
  saving: boolean;
  error: string | null;
  onClose: () => void;
  onSave: (p: Record<string, unknown>) => void;
}) {
  const [form, setForm] = useState({
    first_name: lead?.first_name ?? '',
    last_name: lead?.last_name ?? '',
    email: lead?.email ?? '',
    phone: lead?.phone ?? '',
    company: lead?.company ?? '',
    source: lead?.source ?? 'website',
    status: lead?.status ?? 'new',
    priority: lead?.priority ?? 'medium',
    assigned_to: lead?.assigned_to ?? '',
    notes: lead?.notes ?? '',
  });

  const set = (k: string, v: string) => setForm((f) => ({ ...f, [k]: v }));

  return (
    <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center p-0 sm:p-6">
      <div className="absolute inset-0 bg-black/30" onClick={onClose} />
      <div className="relative bg-white w-full sm:max-w-lg rounded-t-3xl sm:rounded-3xl shadow-xl max-h-[90vh] overflow-y-auto">
        <div className="flex items-center justify-between px-6 pt-5 pb-3 sticky top-0 bg-white">
          <h3 className="font-semibold text-neutral-900">{lead ? 'Edit lead' : 'New lead'}</h3>
          <button onClick={onClose} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100" aria-label="Close"><X className="w-5 h-5" /></button>
        </div>
        <form
          onSubmit={(e) => { e.preventDefault(); onSave(form); }}
          className="px-6 pb-6 space-y-4"
        >
          <div className="grid grid-cols-2 gap-3">
            <Field label="First name" value={form.first_name} onChange={(v) => set('first_name', v)} required />
            <Field label="Last name" value={form.last_name} onChange={(v) => set('last_name', v)} />
          </div>
          <div className="grid grid-cols-2 gap-3">
            <Field label="Email" type="email" value={form.email} onChange={(v) => set('email', v)} />
            <Field label="Phone" value={form.phone} onChange={(v) => set('phone', v)} />
          </div>
          <Field label="Company" value={form.company} onChange={(v) => set('company', v)} />
          <div className="grid grid-cols-3 gap-3">
            <Select label="Status" value={form.status} onChange={(v) => set('status', v)} options={STATUSES.map((s) => ({ v: s, l: LEAD_STATUS_LABELS[s] }))} />
            <Select label="Priority" value={form.priority} onChange={(v) => set('priority', v)} options={PRIORITIES.map((p) => ({ v: p, l: p }))} />
            <Select label="Source" value={form.source} onChange={(v) => set('source', v)} options={SOURCES.map((s) => ({ v: s, l: SOURCE_LABELS[s] }))} />
          </div>
          <Select label="Assign to" value={form.assigned_to} onChange={(v) => set('assigned_to', v)} options={[{ v: '', l: 'Unassigned' }, ...members.map((m) => ({ v: m.id, l: m.full_name || m.email }))]} />
          <div>
            <label className="block text-sm font-medium text-neutral-700 mb-1.5">Notes</label>
            <textarea value={form.notes} onChange={(e) => set('notes', e.target.value)} rows={3} className="w-full rounded-xl border border-neutral-300 px-3.5 py-2.5 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
          </div>
          {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">{error}</p>}
          <button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center gap-2 transition disabled:opacity-60">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : lead ? 'Save changes' : 'Create lead'}
          </button>
        </form>
      </div>
    </div>
  );
}

function Field({ label, value, onChange, type = 'text', required = false }: { label: string; value: string; onChange: (v: string) => void; type?: string; required?: boolean }) {
  return (
    <div>
      <label className="block text-sm font-medium text-neutral-700 mb-1.5">{label}</label>
      <input type={type} required={required} value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
    </div>
  );
}

function Select({ label, value, onChange, options }: { label: string; value: string; onChange: (v: string) => void; options: Array<{ v: string; l: string }> }) {
  return (
    <div>
      <label className="block text-sm font-medium text-neutral-700 mb-1.5">{label}</label>
      <select value={value} onChange={(e) => onChange(e.target.value)} className="w-full h-10 rounded-xl border border-neutral-300 px-2.5 text-sm bg-white focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition">
        {options.map((o) => <option key={o.v} value={o.v}>{o.l}</option>)}
      </select>
    </div>
  );
}
