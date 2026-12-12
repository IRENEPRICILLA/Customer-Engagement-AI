import { useEffect, useState, useCallback } from 'react';
import { ShieldCheck, ChevronLeft, ChevronRight } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import type { AuditLog } from '@/lib/types';
import { PageHeader, Card, Badge, EmptyState, ErrorState, Spinner } from '@/components/ui';
import { formatDateTime } from '@/lib/format';

const actionTone = (a: string): 'green' | 'red' | 'blue' | 'gray' | 'amber' => {
  if (a.startsWith('DELETE')) return 'red';
  if (a.startsWith('INSERT')) return 'green';
  if (a.startsWith('UPDATE')) return 'amber';
  return 'gray';
};

export default function AuditLogs() {
  const [logs, setLogs] = useState<AuditLog[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [page, setPage] = useState(0);
  const pageSize = 25;

  const load = useCallback(async () => {
    const { data, error: err } = await supabase
      .from('audit_logs')
      .select('*')
      .order('created_at', { ascending: false })
      .range(page * pageSize, page * pageSize + pageSize - 1);
    if (err) setError(err.message);
    else setLogs((data ?? []) as AuditLog[]);
  }, [page]);

  useEffect(() => { load(); }, [load]);

  return (
    <div>
      <PageHeader title="Audit Logs" subtitle="Immutable record of important actions. Written by database triggers — not editable from the app." />
      {error && <ErrorState message={error} />}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 text-emerald-500" />
          <h3 className="font-semibold text-neutral-900">Activity record</h3>
        </div>
        {logs === null ? (
          <div className="flex justify-center py-16"><Spinner /></div>
        ) : logs.length === 0 ? (
          <EmptyState icon={<ShieldCheck className="w-6 h-6" />} title="No audit entries yet" description="Actions are logged automatically as your team works." />
        ) : (
          <div className="divide-y divide-neutral-50">
            {logs.map((log) => (
              <div key={log.id} className="flex flex-col sm:flex-row sm:items-center gap-1.5 sm:gap-3 px-5 py-3 text-sm hover:bg-neutral-50/60 transition-colors">
                <Badge tone={actionTone(log.action)}>{log.action.split(':')[0]}</Badge>
                <span className="text-neutral-700 flex-1">
                  {log.action} · {log.entity_type} <span className="text-neutral-400">by {log.user_email}</span>
                </span>
                <span className="text-xs text-neutral-400 shrink-0">{formatDateTime(log.created_at)}</span>
              </div>
            ))}
          </div>
        )}
        <div className="flex items-center justify-between px-5 py-3 border-t border-neutral-100 text-sm text-neutral-500">
          <span>Page {page + 1}</span>
          <div className="flex gap-2">
            <button onClick={() => setPage((p) => Math.max(0, p - 1))} disabled={page === 0} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Previous page"><ChevronLeft className="w-4 h-4" /></button>
            <button onClick={() => setPage((p) => p + 1)} disabled={logs !== null && logs.length < pageSize} className="p-2 rounded-lg hover:bg-neutral-100 disabled:opacity-40 transition" aria-label="Next page"><ChevronRight className="w-4 h-4" /></button>
          </div>
        </div>
      </Card>
    </div>
  );
}
