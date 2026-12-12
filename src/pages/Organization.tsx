import { useEffect, useState } from 'react';
import { Building2, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageHeader, Card, ErrorState, Spinner } from '@/components/ui';
import { formatDate } from '@/lib/format';

export default function Organization() {
  const { profile, refreshProfile } = useAuth();
  const [name, setName] = useState('');
  const [saved, setSaved] = useState(false);
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [loadedId, setLoadedId] = useState<string | null>(null);

  useEffect(() => {
    (async () => {
      if (!profile?.org_id) return;
      const { data } = await supabase.from('organizations').select('*').eq('id', profile.org_id).maybeSingle();
      if (data) {
        setName((data as { name: string }).name);
        setLoadedId(data.id);
      }
    })();
  }, [profile?.org_id]);

  if (!profile?.org_id) return <ErrorState message="Your account is not linked to an organization yet. Ask an administrator to assign you." />;

  const save = async () => {
    if (!loadedId) return;
    setSaving(true);
    setError(null);
    setSaved(false);
    const { error: err } = await supabase.from('organizations').update({ name }).eq('id', loadedId);
    setSaving(false);
    if (err) setError(err.message);
    else { setSaved(true); refreshProfile(); }
  };

  return (
    <div>
      <PageHeader title="Organization" subtitle="Your workspace identity. Only administrators can make changes." />
      {error && <ErrorState message={error} />}
      {loadedId === null ? (
        <div className="flex justify-center py-24"><Spinner /></div>
      ) : (
        <Card className="p-6 max-w-xl">
          <div className="flex items-center gap-2.5 mb-5">
            <div className="w-9 h-9 rounded-xl bg-blue-50 text-blue-600 flex items-center justify-center"><Building2 className="w-[18px] h-[18px]" /></div>
            <div>
              <p className="font-medium text-neutral-900">{name || 'Organization'}</p>
              <p className="text-xs text-neutral-400">Member since {formatDate(profile.created_at)}</p>
            </div>
          </div>
          <label className="block text-sm font-medium text-neutral-700 mb-1.5">Organization name</label>
          <div className="flex gap-2">
            <input value={name} onChange={(e) => { setName(e.target.value); setSaved(false); }} disabled={profile.role !== 'admin'}
              className="flex-1 h-10 rounded-xl border border-neutral-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition disabled:bg-neutral-50 disabled:text-neutral-400" />
            <button onClick={save} disabled={saving || profile.role !== 'admin'}
              className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition disabled:opacity-50">
              {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? 'Saved' : 'Save'}
            </button>
          </div>
          {profile.role !== 'admin' && <p className="text-xs text-neutral-400 mt-2">Only administrators can edit the organization.</p>}
          <div className="mt-6 pt-5 border-t border-neutral-100">
            <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">Data mode</p>
            <p className="text-sm text-neutral-600">This workspace is running on synthetic demonstration data. All records are tagged demo and can be replaced by real integrations later.</p>
          </div>
        </Card>
      )}
    </div>
  );
}
