import { useEffect, useState, useCallback } from 'react';
import { UserCog, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Profile, Role } from '@/lib/supabase';
import { PageHeader, Card, Badge, Spinner, ErrorState } from '@/components/ui';
import { formatDate } from '@/lib/format';

const ROLES: Role[] = ['employee', 'manager', 'admin'];
const roleTone = (r: string): 'red' | 'amber' | 'blue' => (r === 'admin' ? 'red' : r === 'manager' ? 'amber' : 'blue');

export default function Users() {
  const { profile, refreshProfile } = useAuth();
  const [users, setUsers] = useState<Profile[] | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [updating, setUpdating] = useState<string | null>(null);

  const load = useCallback(async () => {
    const { data, error: err } = await supabase.from('profiles').select('*').order('created_at');
    if (err) setError(err.message);
    else setUsers((data ?? []) as Profile[]);
  }, []);

  useEffect(() => { load(); }, [load]);

  const changeRole = async (user: Profile, role: Role) => {
    setUpdating(user.id);
    setError(null);
    const { error: err } = await supabase.from('profiles').update({ role }).eq('id', user.id);
    setUpdating(null);
    if (err) setError(err.message);
    else {
      await load();
      if (user.id === profile?.id) await refreshProfile();
    }
  };

  if (users === null && !error) return <div className="flex justify-center py-24"><Spinner /></div>;

  return (
    <div>
      <PageHeader title="User Management" subtitle="Assign roles across your organization. Changes take effect on the user's next page load." />
      {error && <ErrorState message={error} />}
      <Card className="overflow-hidden">
        <div className="px-5 py-4 border-b border-neutral-100 flex items-center gap-2">
          <UserCog className="w-4 h-4 text-blue-600" />
          <h3 className="font-semibold text-neutral-900">{users?.length ?? 0} member(s)</h3>
        </div>
        <div className="divide-y divide-neutral-50">
          {users?.map((u) => (
            <div key={u.id} className="flex flex-col sm:flex-row sm:items-center gap-3 px-5 py-4">
              <div className="w-9 h-9 rounded-full bg-neutral-100 flex items-center justify-center text-sm font-medium text-neutral-600 shrink-0">
                {(u.full_name || u.email).slice(0, 1).toUpperCase()}
              </div>
              <div className="min-w-0 flex-1">
                <p className="font-medium text-neutral-900">{u.full_name || 'Unnamed'}</p>
                <p className="text-sm text-neutral-400">{u.email} · joined {formatDate(u.created_at)}</p>
              </div>
              <div className="flex items-center gap-2">
                <Badge tone={roleTone(u.role)}>{u.role}</Badge>
                <select
                  value={u.role}
                  onChange={(e) => changeRole(u, e.target.value as Role)}
                  disabled={updating === u.id}
                  className="h-9 rounded-xl border border-neutral-200 px-2.5 text-sm bg-white text-neutral-700"
                  aria-label={`Change role for ${u.email}`}
                >
                  {ROLES.map((r) => <option key={r} value={r}>{r}</option>)}
                </select>
                {updating === u.id && <Loader2 className="w-4 h-4 animate-spin text-neutral-400" />}
              </div>
            </div>
          ))}
        </div>
      </Card>
      <div className="mt-4 grid sm:grid-cols-3 gap-4 text-sm">
        <Card className="p-4"><p className="font-medium text-neutral-900 mb-1">Admin</p><p className="text-neutral-500">Full access: users, roles, organization, integrations, audit logs.</p></Card>
        <Card className="p-4"><p className="font-medium text-neutral-900 mb-1">Manager</p><p className="text-neutral-500">Business analytics, all leads/customers, AI intelligence, reports.</p></Card>
        <Card className="p-4"><p className="font-medium text-neutral-900 mb-1">Employee</p><p className="text-neutral-500">Assigned leads and follow-ups only. Enforced by database row-level security.</p></Card>
      </div>
    </div>
  );
}
