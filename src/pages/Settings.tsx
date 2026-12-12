import { useState } from 'react';
import { Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { PageHeader, Card } from '@/components/ui';

export default function Settings() {
  const { profile, refreshProfile } = useAuth();
  const [fullName, setFullName] = useState(profile?.full_name ?? '');
  const [saving, setSaving] = useState(false);
  const [saved, setSaved] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const save = async () => {
    if (!profile) return;
    setSaving(true); setError(null); setSaved(false);
    const { error: err } = await supabase.from('profiles').update({ full_name: fullName }).eq('id', profile.id);
    setSaving(false);
    if (err) setError(err.message);
    else { setSaved(true); refreshProfile(); }
  };

  return (
    <div>
      <PageHeader title="Profile Settings" subtitle="Your personal account details" />
      <Card className="p-6 max-w-xl">
        <label className="block text-sm font-medium text-neutral-700 mb-1.5">Full name</label>
        <div className="flex gap-2">
          <input value={fullName} onChange={(e) => { setFullName(e.target.value); setSaved(false); }}
            className="flex-1 h-10 rounded-xl border border-neutral-300 px-3 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition" />
          <button onClick={save} disabled={saving}
            className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition disabled:opacity-50">
            {saving ? <Loader2 className="w-4 h-4 animate-spin" /> : saved ? 'Saved' : 'Save'}
          </button>
        </div>
        {error && <p className="text-sm text-red-600 bg-red-50 rounded-xl px-3.5 py-2.5 mt-3">{error}</p>}
        <div className="mt-6 pt-5 border-t border-neutral-100 space-y-1.5 text-sm">
          <p className="flex justify-between"><span className="text-neutral-400">Email</span><span className="text-neutral-800">{profile?.email}</span></p>
          <p className="flex justify-between"><span className="text-neutral-400">Role</span><span className="text-neutral-800 capitalize">{profile?.role}</span></p>
        </div>
      </Card>
    </div>
  );
}
