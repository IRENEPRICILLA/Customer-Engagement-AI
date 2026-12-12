import { useEffect, useState, useCallback } from 'react';
import { Plus, X, Loader2, Play, CheckCircle2, XCircle } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { Workflow, WorkflowExecution } from '@/lib/types';
import { PageHeader, Card, Badge, Spinner, ErrorState, EmptyState } from '@/components/ui';
import { formatDate } from '@/lib/format';

const TRIGGERS = ['lead_created', 'no_response_3d', 'customer_inactive', 'conversion', 'followup_due'];
const TRIGGER_LABELS: Record<string, string> = {
  lead_created: 'When a lead is created', no_response_3d: 'No response after 3 days',
  customer_inactive: 'Customer inactive', conversion: 'After conversion', followup_due: 'Follow-up due',
};

const execTone = (s: string): 'green' | 'red' | 'amber' | 'gray' =>
  s === 'completed' ? 'green' : s === 'failed' ? 'red' : s === 'running' ? 'amber' : 'gray';

export default function Workflows() {
  const [workflows, setWorkflows] = useState<Workflow[] | null>(null);
  const [executions, setExecutions] = useState<WorkflowExecution[]>([]);
  const [error, setError] = useState<string | null>(null);
  const [showForm, setShowForm] = useState(false);
  const [saving, setSaving] = useState(false);
  const [formError, setFormError] = useState<string | null>(null);
  const [form, setForm] = useState({ name: '', description: '', trigger_condition: 'lead_created', status: 'active' });

  const load = useCallback(async () => {
    setError(null);
    const [wfRes, exRes] = await Promise.all([
      supabase.from('workflows').select('*').order('created_at', { ascending: false }),
      supabase.from('workflow_executions').select('*').order('started_at', { ascending: false }).limit(20),
    ]);
    if (wfRes.error) setError(wfRes.error.message);
    else setWorkflows((wfRes.data ?? []) as Workflow[]);
    setExecutions((exRes.data ?? []) as WorkflowExecution[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const create = async () => {
    setSaving(true); setFormError(null);
    const { data: prof } = await supabase.from('profiles').select('org_id').eq('id', (await supabase.auth.getUser()).data.user?.id ?? '').maybeSingle();
    const { error: err } = await supabase.from('workflows').insert({
      ...form,
      org_id: prof?.org_id,
      description: form.description || 'Custom workflow',
    });
    setSaving(false);
    if (err) { setFormError(err.message); return; }
    setShowForm(false);
    setForm({ name: '', description: '', trigger_condition: 'lead_created', status: 'active' });
    load();
  };

  const toggleStatus = async (wf: Workflow) => {
    const next = wf.status === 'active' ? 'paused' : 'active';
    const { error: err } = await supabase.from('workflows').update({ status: next }).eq('id', wf.id);
    if (err) setError(err.message);
    else load();
  };

  const runNow = async (wf: Workflow) => {
    const { data: prof } = await supabase.from('profiles').select('org_id').eq('id', (await supabase.auth.getUser()).data.user?.id ?? '').maybeSingle();
    const { error: err } = await supabase.from('workflow_executions').insert({
      org_id: prof?.org_id, workflow_id: wf.id, status: 'completed',
      started_at: new Date().toISOString(), completed_at: new Date().toISOString(),
    });
    if (err) setError(err.message);
    else load();
  };

  return (
    <div>
      <PageHeader
        title="Workflows"
        subtitle="Automation sequences for leads and customers"
        actions={<button onClick={() => { setShowForm(true); setFormError(null); }} className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition"><Plus className="w-4 h-4" /> New workflow</button>}
      />
      {error && <ErrorState message={error} />}

      {workflows === null ? (
        <div className="flex justify-center py-16"><Spinner /></div>
      ) : workflows.length === 0 ? (
        <Card><EmptyState icon={<CheckCircle2 className="w-6 h-6" />} title="No workflows yet" description="Create your first automation workflow." /></Card>
      ) : (
        <div className="grid sm:grid-cols-2 xl:grid-cols-3 gap-4 mb-8">
          {workflows.map((wf) => {
            const execs = executions.filter((e) => e.workflow_id === wf.id);
            const ok = execs.filter((e) => e.status === 'completed').length;
            const failed = execs.filter((e) => e.status === 'failed').length;
            return (
              <Card key={wf.id} className="p-5">
                <div className="flex items-start justify-between mb-3">
                  <div>
                    <p className="font-medium text-neutral-900">{wf.name}</p>
                    <p className="text-xs text-neutral-400 mt-0.5">{TRIGGER_LABELS[wf.trigger_condition] ?? wf.trigger_condition}</p>
                  </div>
                  <Badge tone={wf.status === 'active' ? 'green' : 'gray'}>{wf.status}</Badge>
                </div>
                <p className="text-sm text-neutral-500 line-clamp-2">{wf.description}</p>
                <div className="flex items-center gap-4 mt-4 text-sm text-neutral-500">
                  <span className="inline-flex items-center gap-1"><CheckCircle2 className="w-4 h-4 text-emerald-500" /> {ok} ok</span>
                  <span className="inline-flex items-center gap-1"><XCircle className="w-4 h-4 text-red-400" /> {failed} failed</span>
                </div>
                <div className="flex gap-2 mt-4">
                  <button onClick={() => runNow(wf)} className="flex-1 h-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-sm font-medium text-neutral-700 inline-flex items-center justify-center gap-1.5 transition"><Play className="w-3.5 h-3.5" /> Run</button>
                  <button onClick={() => toggleStatus(wf)} className="flex-1 h-9 rounded-xl bg-neutral-100 hover:bg-neutral-200 text-sm font-medium text-neutral-700 transition">{wf.status === 'active' ? 'Pause' : 'Activate'}</button>
                </div>
              </Card>
            );
          })}
        </div>
      )}

      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100">
          <h3 className="font-semibold text-neutral-900">Recent executions</h3>
        </div>
        {executions.length === 0 ? (
          <p className="px-5 py-8 text-sm text-neutral-400">No executions recorded.</p>
        ) : (
          <div className="divide-y divide-neutral-50">
            {executions.map((e) => (
              <div key={e.id} className="flex items-center justify-between px-5 py-3 text-sm">
                <div>
                  <p className="text-neutral-800">Execution started {formatDate(e.started_at)}</p>
                  {e.error && <p className="text-xs text-red-500 mt-0.5">{e.error}</p>}
                </div>
                <div className="flex items-center gap-3">
                  <span className="text-xs text-neutral-400">{e.completed_at ? formatDate(e.completed_at) : '—'}</span>
                  <Badge tone={execTone(e.status)}>{e.status}</Badge>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>

      {showForm && (
        <div className="fixed inset-0 z-50 flex items-end sm:items-center justify-center">
          <div className="absolute inset-0 bg-black/30" onClick={() => setShowForm(false)} />
          <div className="relative bg-white w-full sm:max-w-md rounded-t-3xl sm:rounded-3xl shadow-xl">
            <div className="flex items-center justify-between px-6 pt-5 pb-3">
              <h3 className="font-semibold text-neutral-900">New workflow</h3>
              <button onClick={() => setShowForm(false)} className="p-1.5 rounded-lg text-neutral-400 hover:bg-neutral-100" aria-label="Close"><X className="w-5 h-5" /></button>
            </div>
            <form onSubmit={(e) => { e.preventDefault(); create(); }} className="px-6 pb-6 space-y-4">
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Name</label>
                <input required value={form.name} onChange={(e) => setForm({ ...form, name: e.target.value })} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Description</label>
                <textarea value={form.description} onChange={(e) => setForm({ ...form, description: e.target.value })} rows={2} className="w-full rounded-xl border border-neutral-300 px-3 py-2 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
              </div>
              <div>
                <label className="block text-sm font-medium text-neutral-700 mb-1.5">Trigger</label>
                <select value={form.trigger_condition} onChange={(e) => setForm({ ...form, trigger_condition: e.target.value })} className="w-full h-10 rounded-xl border border-neutral-300 px-3 text-sm bg-white">
                  {TRIGGERS.map((t) => <option key={t} value={t}>{TRIGGER_LABELS[t]}</option>)}
                </select>
              </div>
              {formError && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5">{formError}</p>}
              <button type="submit" disabled={saving} className="w-full h-11 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium flex items-center justify-center gap-2 disabled:opacity-60 transition">
                {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : 'Create workflow'}
              </button>
            </form>
          </div>
        </div>
      )}
    </div>
  );
}
