import { useEffect, useState } from 'react';
import { Sparkles, Info, RefreshCw, Loader2 } from 'lucide-react';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import { analyzeText, gatherConversationParts, cachedAnalyze } from '@/lib/intelligence';
import { PageHeader, Card, Badge, ErrorState, Skeleton, TypingIndicator, EmptyState } from '@/components/ui';
import type { Call, Message, Lead } from '@/lib/types';
import { formatDate, SENTIMENT_LABELS } from '@/lib/format';

interface LeadInsight {
  lead: Lead;
  analysis: ReturnType<typeof analyzeText>;
  parts: number;
}

export default function AiIntelligence() {
  const { profile } = useAuth();
  const [insights, setInsights] = useState<LeadInsight[] | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [refreshing, setRefreshing] = useState(false);

  const analyze = async (force: boolean) => {
    if (!profile?.org_id) return;
    setLoading(true);
    setError(null);
    try {
      const [leadsRes, callsRes, msgsRes] = await Promise.all([
        supabase.from('leads').select('*').in('status', ['contacted', 'interested', 'qualified', 'follow_up']).order('created_at', { ascending: false }).limit(10),
        supabase.from('calls').select('*'),
        supabase.from('messages').select('*'),
      ]);
      if (leadsRes.error || callsRes.error || msgsRes.error) throw new Error(leadsRes.error?.message ?? callsRes.error?.message ?? msgsRes.error?.message);
      const leads = (leadsRes.data ?? []) as Lead[];
      const calls = (callsRes.data ?? []) as Call[];
      const messages = (msgsRes.data ?? []) as Message[];

      const out: LeadInsight[] = [];
      for (const lead of leads) {
        const parts = gatherConversationParts(
          calls.filter((c) => c.lead_id === lead.id),
          messages.filter((m) => m.lead_id === lead.id)
        );
        let result;
        if (force) {
          result = analyzeText(parts);
          await supabase.from('ai_analyses').insert({
            org_id: profile.org_id,
            entity_type: 'lead',
            entity_id: lead.id,
            analysis_type: 'summary',
            result: result as unknown as Record<string, unknown>,
            model: 'heuristic-v1',
          });
        } else {
          result = (await cachedAnalyze(profile.org_id, 'lead', lead.id, 'summary', parts, () => analyzeText(parts) as unknown as Record<string, unknown>)) as unknown as ReturnType<typeof analyzeText>;
        }
        out.push({ lead, analysis: result, parts: parts.length });
      }
      setInsights(out);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Analysis failed');
    } finally {
      setLoading(false);
      setRefreshing(false);
    }
  };

  useEffect(() => { analyze(false); /* eslint-disable-next-line react-hooks/exhaustive-deps */ }, [profile?.org_id]);

  return (
    <div>
      <PageHeader
        title="AI Intelligence"
        subtitle="Conversation summaries and key information extracted from calls and WhatsApp"
        actions={
          <button onClick={() => { setRefreshing(true); analyze(true); }} disabled={refreshing}
            className="h-10 px-4 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition disabled:opacity-60">
            {refreshing ? <Loader2 className="w-4 h-4 animate-spin" /> : <RefreshCw className="w-4 h-4" />} Re-analyze
          </button>
        }
      />

      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>
          Analysis runs on transparent rule-based heuristics (no external AI provider connected). Results are cached per lead for 24 hours and tagged with the model used. Treat all categories as indicative, not verified facts.
        </p>
      </div>

      {error && <ErrorState message={error} />}

      {loading ? (
        <div className="space-y-4">
          {Array.from({ length: 3 }).map((_, i) => <Skeleton key={i} className="h-36 w-full rounded-[22px]" />)}
          <TypingIndicator />
        </div>
      ) : !insights || insights.length === 0 ? (
        <Card><EmptyState icon={<Sparkles className="w-6 h-6" />} title="No active leads to analyze" description="Once leads have interactions, summaries appear here." /></Card>
      ) : (
        <div className="grid lg:grid-cols-2 gap-4">
          {insights.map(({ lead, analysis, parts }, i) => (
            <Card key={lead.id} className="p-5" delay={i * 0.04}>
              <div className="flex items-start justify-between gap-3 mb-3">
                <div>
                  <p className="font-medium text-neutral-900">{lead.first_name} {lead.last_name}</p>
                  <p className="text-xs text-neutral-400">{lead.company || lead.email} · created {formatDate(lead.created_at)} · {parts} source part(s)</p>
                </div>
                <Badge tone={analysis.sentiment === 'positive' ? 'green' : analysis.sentiment === 'negative' ? 'red' : 'amber'}>
                  {SENTIMENT_LABELS[analysis.sentiment]} · {(analysis.sentiment_confidence * 100).toFixed(0)}%
                </Badge>
              </div>
              <p className="text-sm text-neutral-700 leading-relaxed">{analysis.summary}</p>
              {analysis.key_points.length > 0 && (
                <ul className="mt-3 space-y-1">
                  {analysis.key_points.map((k, j) => (
                    <li key={j} className="text-sm text-neutral-500 flex gap-2"><span className="text-blue-500">•</span>{k}</li>
                  ))}
                </ul>
              )}
              {analysis.unresolved.length > 0 && (
                <div className="mt-3 bg-amber-50 rounded-xl px-3.5 py-2.5 text-sm text-amber-800">
                  {analysis.unresolved.join('. ')}
                </div>
              )}
              <div className="mt-3 flex items-start gap-2 text-xs text-neutral-400">
                <Info className="w-3.5 h-3.5 mt-0.5 shrink-0" />
                <p>Suggested action: {analysis.follow_up_suggestion} · {analysis.limitations}</p>
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
}
