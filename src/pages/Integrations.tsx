import { Plug, CheckCircle2, CircleDashed } from 'lucide-react';
import { PageHeader, Card, Badge } from '@/components/ui';

const INTEGRATIONS = [
  { name: 'Supabase Database', status: 'connected', desc: 'PostgreSQL database, authentication and row-level security — live.' },
  { name: 'Supabase Auth', status: 'connected', desc: 'Email/password sign-in with session management — live.' },
  { name: 'WhatsApp Business Platform', status: 'demo', desc: 'Architecture ready: server-side webhook endpoint and message schema exist. Requires a Meta business account to activate (may involve Meta fees).' },
  { name: 'Voice call provider', status: 'demo', desc: 'Call records accept data_source = real_integration. Connect a telephony provider webhook to go live.' },
  { name: 'Workflow engine', status: 'demo', desc: 'Workflow definitions and execution history are tracked; external automation triggers require a connected service.' },
  { name: 'Google Gemini AI', status: 'not_connected', desc: 'No API key configured. Analysis currently runs on built-in rule-based heuristics; add a Gemini key to an Edge Function to upgrade.' },
];

const tone = (s: string): 'green' | 'amber' | 'gray' => (s === 'connected' ? 'green' : s === 'demo' ? 'amber' : 'gray');

export default function Integrations() {
  return (
    <div>
      <PageHeader title="Integration Settings" subtitle="Connected services and the path to enable each one" />
      <div className="grid sm:grid-cols-2 gap-4">
        {INTEGRATIONS.map((i) => (
          <Card key={i.name} className="p-5">
            <div className="flex items-start justify-between mb-2">
              <div className="flex items-center gap-2.5">
                <div className="w-9 h-9 rounded-xl bg-neutral-100 text-neutral-600 flex items-center justify-center">
                  {i.status === 'connected' ? <CheckCircle2 className="w-[18px] h-[18px]" /> : <CircleDashed className="w-[18px] h-[18px]" />}
                </div>
                <p className="font-medium text-neutral-900">{i.name}</p>
              </div>
              <Badge tone={tone(i.status)}>
                {i.status === 'connected' ? 'Connected' : i.status === 'demo' ? 'Demo data' : 'Not connected'}
              </Badge>
            </div>
            <p className="text-sm text-neutral-500">{i.desc}</p>
            {i.status !== 'connected' && (
              <p className="flex items-center gap-1.5 text-xs text-neutral-400 mt-3"><Plug className="w-3 h-3" /> Activation handled server-side; no keys in the frontend.</p>
            )}
          </Card>
        ))}
      </div>
    </div>
  );
}
