import { useEffect, useState, useCallback } from 'react';
import { Plus, X, Loader2, CheckCircle2, Circle, Clock, AlertTriangle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { FollowUp } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState, EmptyState } from '@/components/ui';
import { formatDate } from '@/lib/format';

const PRIORITIES = ['low', 'medium', 'high', 'urgent'] as const;

const prioTone = (p: string): 'red' | 'amber' | 'blue' | 'gray' =>
  p === 'urgent' ? 'red' : p === 'high' ? 'amber' : p === 'medium' ? 'blue' : 'gray';

export default function FollowUps() {
  const { profile } = useAuth();
  const [items, setItems] = useState<FollowUp[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [tab, setTab] = useState<'pending' | 'completed'>('pending');
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ title: '', notes: '', priority: 'medium', due_date: '' });

  const load = useCallback(async () => {
    setError(null);
    let query = supabase.from('follow_ups').select('*');
    if (tab === 'pending') query = query.eq('status', 'pending');
    else query = query.eq('status', 'completed');
    query = query.order(tab === 'pending' ? 'due_date' : 'completed_at', { ascending: tab === 'pending' }).limit(60);
    const { data, error: err } = await query;
    if (err) setError(err.message);
    else setItems((data ?? []) as FollowUp[]);
  }, [tab]);

  useEffect(() => { load(); }, [load]);

  const complete = async (f: FollowUp) => {
    const { error: err } = await supabase.from('follow_ups').update({ status: 'completed', completed_at: new Date().toISOString() }).eq('id', f.id);
    if (err) setError(err.message);
    else load();
  };

  const create = async () => {
    setSaving(true); setFormError(null);
    const { error: err } = await supabase.from('follow_ups').insert({
      ...form,
      org_id: profile?.org_id,
      assigned_to: profile?.id,
      status: 'pending',
      due_date: new Date(form.due_date).toISOString(),
    });
    setSaving(false);
    if (err) { setFormError(err.message); return; }
    setShowForm(false);
    setForm({ title: '', notes: '', priority: 'medium', due_date: '' });
    load();
  };

  const now = Date.now();
  const pending = tab === 'pending' ? (items ?? []) : [];
  const overdue = pending.filter((f) => new Date(f.due_date).getTime() < now);

  return (
    <div>
      <PageHeader
        title="Follow-ups"
        subtitle="Tasks assigned to you and your team"
        actions={<button onClick={() => { setShowForm(true); setFormError(null); }} className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition"><Plus className="w-4 h-4" /> New follow-up</button>}
      />

      <div className="flex gap-2 mb-4">
        {(['pending', 'completed'] as const).map((t) => (
          <button key={t} onClick={() => setTab(t)}
            className={`px-4 py-2 rounded-xl text-sm font-medium capitalize transition ${tab === t ? 'bg-neutral-900 text-white' : 'bg-white text-neutral-600 hover:bg-neutral-100 border border-neutral-200'}`}>
            {t}
          </button>
        ))}
        {tab === 'pending' && overdue.length > 0 && (
          <span className="inline-flex items-center gap-1.5 px-3 py-2 rounded-xl bg-red-50 text-red-600 text-sm font-medium">
            <AlertTriangle className="w-4 h-4" /> {overdue.length} overdue
          </span>
        )}
      </div>

      {error && <ErrorState message={error} />}

      {items === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : items.length === 0 ? (
        <Card><EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title={`No ${tab} follow-ups`} description={tab === 'pending' ? 'All caught up!' : 'Completed tasks will appear here.'} /></Card>
      ) : (
        <div className="space-y-2.5">
          {items.map((f) => {
            const isOverdue = f.status === 'pending' && new Date(f.due_date).getTime() < now;
            return (
              <Card key={f.id} className="p-4 flex items-center gap-3">
                <button
                  onClick={() => f.status === 'pending' && complete(f)}
                  disabled={f.status === 'completed'}
                  title={f.status === 'pending' ? 'Mark completed' : 'Completed'}
                  className="shrink-0 text-neutral-300 hover:text-emerald-500 disabled:text-emerald-500 transition"
                >
                  {f.status === 'completed' ? <CheckCircle2 className="w-5 h-5" /> : <Circle className="w-5 h-5" />}
                </button>
                <div className="min-w-0 flex-1">
                  <p className={`text-sm font-medium ${f.status === 'completed' ? 'text-neutral-400 line-through' : 'text-neutral-900'}`}>{f.title}</p>
                  {f.notes && <p className="text-xs text-neutral-400 mt-0.5 truncate">{f.notes}</p>}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                  <Badge tone={prioTone(f.priority)}>{f.priority}</Badge>
                  <span className={`text-xs inline-flex items-center gap-1 ${isOverdue ? 'text-red-500 font-medium' : 'text-neutral-400'}`}>
                    <Clock className="w-3.5 h-3.5" />
                    {f.status === 'completed' ? formatDate(f.completed_at) : formatDate(f.due_date)}
                    {isOverdue ? ' · overdue' : ''}
                  </span>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowForm(false)} />
          <div className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <h3 className="font-semibold text-neutral-900">New follow-up</h3>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); create(); }} className="px-6 pb-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Title</label>
                <input required value={form.title} onChange={(e) => setForm({ ...form, title: e.target.value })} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Due date</label>
                <input required type="date" value={form.due_date} onChange={(e) => setForm({ ...form, due_date: e.target.value })} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Priority</label>
                <select value={form.priority} onChange={(e) => setForm({ ...form, priority: e.target.value })} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm bg-white">
                  {PRIORITIES.map((p) => <option key={p} value={p}>{p}</option>)}
                </select>
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Notes</label>
                <textarea value={form.notes} onChange={(e) => setForm({ ...form, notes: e.target.value })} rows={2} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm" />
              </div>
              {formError && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">{formError}</p>}
              <button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 transition">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create follow-up'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
