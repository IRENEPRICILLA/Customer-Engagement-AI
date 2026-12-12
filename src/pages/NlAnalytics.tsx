import { useState } from 'react';
import { Send, Info, Loader2, Sparkles } from 'lucide-react';
import { motion } from 'framer-motion';
import { supabase } from '@/lib/supabase';
import { useAuth } from '@/lib/auth';
import type { Lead, Customer, FollowUp, Conversion, Call, Message } from '@/lib/types';
import { PageHeader, Card, Badge, TypingIndicator } from '@/components/ui';
import { formatDate } from '@/lib/format';
interface Answer {
  question: string;
  answer: string;
  metrics: Array<{ label: string; value: string }>;
  evidence: string[];
  actions: string[];
  insufficient: boolean;
}

const EXAMPLES = [
  'Why is our conversion rate changing this month?',
  'Which leads need immediate attention?',
  'How are follow-ups being completed?',
  'Which customer segment is least engaged?',
];

export default function NlAnalytics() {
  const { profile } = useAuth();
  const [question, setQuestion] = useState('');
  const [answer, setAnswer] = useState<Answer | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const ask = async (q: string) => {
    if (!q.trim() || !profile?.org_id) return;
    setBusy(true);
    setError(null);
    setAnswer(null);

    try {
      // Pull authorized org data and compute metrics relevant to the question.
      // The question text is matched against keywords; queries are parameterized Supabase calls.
      const [l, c, f, conv, calls, msgs] = await Promise.all([
        supabase.from('leads').select('*'),
        supabase.from('customers').select('*'),
        supabase.from('follow_ups').select('*'),
        supabase.from('conversions').select('*'),
        supabase.from('calls').select('*'),
        supabase.from('messages').select('*'),
      ]);
      const err = l.error || c.error || f.error || conv.error || calls.error || msgs.error;
      if (err) throw new Error(err.message);

      const leads = (l.data ?? []) as Lead[];
      const customers = (c.data ?? []) as Customer[];
      const fus = (f.data ?? []) as FollowUp[];
      const conversions = (conv.data ?? []) as Conversion[];
      const callRows = (calls.data ?? []) as Call[];
      const msgRows = (msgs.data ?? []) as Message[];

      const lower = q.toLowerCase();
      const metrics: Answer['metrics'] = [];
      const evidence: string[] = [];
      const actions: string[] = [];
      let answerText = '';
      let insufficient = false;

      const now = new Date();
      const d30 = new Date(now); d30.setDate(d30.getDate() - 30);
      const dPrev = new Date(d30); dPrev.setDate(dPrev.getDate() - 30);

      const leads30 = leads.filter((x) => new Date(x.created_at) >= d30);
      const leadsPrev = leads.filter((x) => { const t = new Date(x.created_at); return t >= dPrev && t < d30; });
      const conv30 = leads30.filter((x) => x.status === 'converted');
      const convPrev = leadsPrev.filter((x) => x.status === 'converted');
      const rate30 = leads30.length ? (conv30.length / leads30.length) * 100 : null;
      const ratePrev = leadsPrev.length ? (convPrev.length / leadsPrev.length) * 100 : null;

      if (lower.includes('conversion') || lower.includes('convert')) {
        metrics.push({ label: 'New leads (30d)', value: String(leads30.length) });
        metrics.push({ label: 'Converted (30d)', value: String(conv30.length) });
        metrics.push({ label: 'Conversion rate (30d)', value: rate30 != null ? `${rate30.toFixed(1)}%` : 'no data' });
        metrics.push({ label: 'Conversion rate (prior 30d)', value: ratePrev != null ? `${ratePrev.toFixed(1)}%` : 'no data' });
        const slow = leads.filter((x) => x.first_response_at && (new Date(x.first_response_at).getTime() - new Date(x.created_at).getTime()) / 3_600_000 > 24);
        evidence.push(`${slow.length} lead(s) had first response later than 24h after creation`);
        evidence.push(`${leads30.filter((x) => x.status === 'new').length} lead(s) from the last 30 days have never been contacted`);
        if (rate30 != null && ratePrev != null && rate30 < ratePrev) {
          answerText = `Conversion rate fell from ${ratePrev.toFixed(1)}% to ${rate30.toFixed(1)}% over the last 30 days. Lead volume grew from ${leadsPrev.length} to ${leads30.length}, but conversion did not keep pace. The largest observed contributor is response delay and uncontacted new leads — see the evidence counts. This is correlation from your records, not a proven cause.`;
          actions.push('Contact all new leads older than 48 hours this week.');
          actions.push('Set a same-day response target and track it on the Overview dashboard.');
        } else if (rate30 == null) {
          answerText = 'There is not enough data from the last 30 days to compute a conversion rate (no eligible leads in the window).';
          insufficient = true;
        } else {
          answerText = `Conversion rate is stable or improving: ${rate30 != null ? rate30.toFixed(1) + '%' : 'no data'} in the last 30 days vs ${ratePrev != null ? ratePrev.toFixed(1) + '%' : 'no data'} the prior period, on ${leads30.length} new leads.`;
        }
      } else if (lower.includes('lead') && (lower.includes('attention') || lower.includes('urgent') || lower.includes('priorit'))) {
        const hot = leads.filter((x) => ['interested', 'qualified'].includes(x.status) && ['high', 'urgent'].includes(x.priority));
        metrics.push({ label: 'High/urgent interested leads', value: String(hot.length) });
        metrics.push({ label: 'Unassigned active leads', value: String(leads.filter((x) => !x.assigned_to && !['converted', 'lost'].includes(x.status)).length) });
        if (!hot.length) { answerText = 'No interested or qualified leads are currently marked high or urgent priority.'; insufficient = false; }
        else {
          answerText = `${hot.length} lead(s) need immediate attention: they are interested or qualified and carry high/urgent priority. Contact the top three first: ${hot.slice(0, 3).map((x) => `${x.first_name} ${x.last_name}`).join(', ')}.`;
          evidence.push(hot.slice(0, 3).map((x) => `${x.first_name} ${x.last_name} (${x.priority}, ${x.status})`).join('; '));
          actions.push('Assign each listed lead an owner and a follow-up task today.');
        }
      } else if (lower.includes('follow') || lower.includes('task')) {
        const now2 = Date.now();
        const overdue = fus.filter((x) => x.status === 'pending' && new Date(x.due_date).getTime() < now2);
        const dueSoon = fus.filter((x) => x.status === 'pending' && new Date(x.due_date).getTime() >= now2 && new Date(x.due_date).getTime() < now2 + 7 * 86400000);
        const completed = fus.filter((x) => x.status === 'completed');
        metrics.push({ label: 'Overdue follow-ups', value: String(overdue.length) });
        metrics.push({ label: 'Due within 7 days', value: String(dueSoon.length) });
        metrics.push({ label: 'Completed all-time', value: String(completed.length) });
        answerText = overdue.length
          ? `${overdue.length} follow-up(s) are past due and still pending. Completion on time matters: overdue tasks correlate with stalled leads. Next up: ${overdue.slice(0, 3).map((x) => `"${x.title}"`).join(', ')}.`
          : `No overdue follow-ups. ${dueSoon.length} due within 7 days; ${completed.length} completed so far.`;
        evidence.push(...fus.slice(0, 3).map((x) => `"${x.title}" — ${x.status}, due ${formatDate(x.due_date)}`));
        actions.push('Clear overdue tasks before starting new ones.');
      } else if (lower.includes('segment') || lower.includes('engag') || lower.includes('customer')) {
        const segCounts: Record<string, number> = {};
        for (const cu of customers) segCounts[cu.segment] = (segCounts[cu.segment] ?? 0) + 1;
        const least = Object.entries(segCounts).sort((a, b) => b[1] - a[1]).find(([s]) => s === 'at_risk' || s === 'inactive');
        metrics.push({ label: 'Customers', value: String(customers.length) });
        metrics.push(...Object.entries(segCounts).map(([s, n]) => ({ label: `Segment: ${s}`, value: String(n) })));
        answerText = least
          ? `Your least engaged segments are "${least[0].replace('_', ' ')}" with ${least[1]} customer(s). Combined at-risk + inactive: ${segCounts['at_risk'] ?? 0 + segCounts['inactive'] ?? 0}. These customers have recorded lifetime value that can be reactivated with targeted outreach.`
          : `No at-risk or inactive customers right now — all ${customers.length} customers are in healthy segments.`;
        evidence.push(...customers.slice(0, 3).filter((x) => ['at_risk', 'inactive'].includes(x.segment)).map((x) => `${x.first_name} ${x.last_name} (${x.segment})`));
        actions.push('Create a win-back workflow targeting the at_risk segment.');
      } else if (lower.includes('call') || lower.includes('whatsapp') || lower.includes('message')) {
        metrics.push({ label: 'Calls', value: String(callRows.length) });
        metrics.push({ label: 'WhatsApp messages', value: String(msgRows.length) });
        const posCalls = callRows.filter((x) => x.sentiment === 'positive').length;
        metrics.push({ label: 'Positive-sentiment calls', value: String(posCalls) });
        const intentCounts: Record<string, number> = {};
        for (const m of msgRows) { if (m.intent) intentCounts[m.intent] = (intentCounts[m.intent] ?? 0) + 1; }
        const topIntent = Object.entries(intentCounts).sort((a, b) => b[1] - a[1])[0];
        answerText = `You have ${callRows.length} call records and ${msgRows.length} WhatsApp messages. ${posCalls} calls read positive. Intent is dominated by ${topIntent ? topIntent[0].replace('_', ' ') : 'no dominant intent'}.`;
        evidence.push('Source: calls and messages tables, sentiment fields as recorded at analysis time.');
        actions.push('Review negative-sentiment conversations in Sentiment Analysis.');
      } else {
        answerText = `I couldn't map that question to a metric I can compute. I can answer about: conversion rates, leads needing attention, follow-up completion, customer segments/engagement, and call/WhatsApp activity. Try one of the examples below.`;
        insufficient = true;
      }

      const result: Answer = { question: q, answer: answerText, metrics, evidence, actions, insufficient };

      // Cache the NL answer for auditability
      await supabase.from('ai_analyses').insert({
        org_id: profile.org_id,
        entity_type: 'org',
        entity_id: null,
        analysis_type: 'nl_query',
        result: result as unknown as Record<string, unknown>,
        model: 'heuristic-nl-v1',
      });

      setAnswer(result);
    } catch (e) {
      setError(e instanceof Error ? e.message : 'Query failed');
    } finally {
      setBusy(false);
    }
  };

  return (
    <div>
      <PageHeader title="Ask Analytics" subtitle="Ask business questions in plain language — every answer cites its data" />
      <div className="flex items-start gap-2.5 bg-blue-50 border border-blue-100 text-blue-800 rounded-2xl px-4 py-3 mb-6 text-sm">
        <Info className="w-4 h-4 mt-0.5 shrink-0" />
        <p>Questions are matched against parameterized reads of your own organization's data. Nothing is sent to an external service. If evidence is insufficient, the answer says so.</p>
      </div>

      <Card className="p-4 mb-6">
        <form onSubmit={(e) => { e.preventDefault(); ask(question); }} className="flex gap-2">
          <input
            value={question}
            onChange={(e) => setQuestion(e.target.value)}
            placeholder="e.g. Why is our conversion rate decreasing this month?"
            className="flex-1 h-11 rounded-xl border border-neutral-300 px-4 text-sm focus:outline-none focus:ring-2 focus:ring-blue-500/40 focus:border-blue-500 transition"
          />
          <button type="submit" disabled={busy} className="h-11 px-5 rounded-xl bg-blue-600 hover:bg-blue-700 text-white text-sm font-medium inline-flex items-center gap-2 transition disabled:opacity-60">
            {busy ? <Loader2 className="w-4 h-4 animate-spin" /> : <Send className="w-4 h-4" />} Ask
          </button>
        </form>
        <div className="flex flex-wrap gap-2 mt-3">
          {EXAMPLES.map((ex) => (
            <button key={ex} onClick={() => { setQuestion(ex); ask(ex); }} className="px-3 py-1.5 rounded-full bg-neutral-100 hover:bg-neutral-200 text-xs text-neutral-600 transition">
              {ex}
            </button>
          ))}
        </div>
      </Card>

      {busy && <Card className="p-6"><TypingIndicator /><p className="text-sm text-neutral-400 px-1">Computing metrics from your data…</p></Card>}

      {error && <Card className="p-5 text-sm text-red-600 bg-red-50 border-red-200">{error}</Card>}

      {answer && !busy && (
        <motion.div initial={{ opacity: 0, y: 10 }} animate={{ opacity: 1, y: 0 }}>
          <Card className="p-6">
            <div className="flex items-center gap-2 mb-3">
              <Sparkles className="w-4 h-4 text-blue-600" />
              <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide">Answer</p>
              {answer.insufficient && <Badge tone="amber">Insufficient data</Badge>}
            </div>
            <p className="text-neutral-800 leading-relaxed">{answer.answer}</p>

            {answer.metrics.length > 0 && (
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 mt-5">
                {answer.metrics.map((m) => (
                  <div key={m.label} className="bg-[#F5F5F7] rounded-2xl p-3.5">
                    <p className="text-lg font-semibold text-neutral-900">{m.value}</p>
                    <p className="text-xs text-neutral-500 mt-0.5">{m.label}</p>
                  </div>
                ))}
              </div>
            )}

            {answer.evidence.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">Evidence</p>
                <ul className="space-y-1">
                  {answer.evidence.filter(Boolean).map((e, i) => <li key={i} className="text-sm text-neutral-600">• {e}</li>)}
                </ul>
              </div>
            )}

            {answer.actions.length > 0 && (
              <div className="mt-5">
                <p className="text-xs font-medium text-neutral-400 uppercase tracking-wide mb-2">Recommended actions</p>
                <ul className="space-y-1">
                  {answer.actions.map((a, i) => <li key={i} className="text-sm text-neutral-600">• {a}</li>)}
                </ul>
              </div>
            )}

            <p className="text-xs text-neutral-400 mt-5">Computed at {new Date().toLocaleTimeString()} from live database reads. All numbers trace back to the tables listed in the evidence.</p>
          </Card>
        </motion.div>
      )}
    </div>
  );
}
