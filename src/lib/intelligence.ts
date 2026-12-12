import { supabase } from '@/lib/supabase';
import type { Call, Message, Lead, Customer, FollowUp } from '@/lib/types';
import { INTENT_LABELS } from './format';

/*
Heuristic conversation intelligence.

No external AI provider is configured in this deployment, so analysis runs on
deterministic keyword rules and stores results in ai_analyses (cached, with the
model name recorded so results are never presented as provider AI output).
This keeps the architecture identical to a Gemini-backed flow: analyze once,
cache, render with confidence/limitations. Swap `analyzeText` for an Edge
Function call to upgrade without touching the UI.
*/

export interface ConversationAnalysis {
  summary: string;
  key_points: string[];
  requirements: string[];
  objections: string[];
  unresolved: string[];
  follow_up_suggestion: string;
  sentiment: 'positive' | 'neutral' | 'negative';
  sentiment_confidence: number;
  intent: string;
  limitations: string;
}

const NEG_WORDS = ['expensive', 'cancel', 'not interested', 'complain', 'problem', 'issue', 'refund', 'unhappy', 'disappointed', 'too much', 'delay'];
const POS_WORDS = ['great', 'thanks', 'perfect', 'interested', 'looks good', 'excited', 'happy', 'love', 'excellent', 'please proceed', 'let\'s do it'];
const PRICE_WORDS = ['price', 'pricing', 'cost', 'budget', 'discount', 'quote'];
const BUY_WORDS = ['buy', 'purchase', 'sign up', 'get started', 'proceed', 'order', 'contract'];
const SUPPORT_WORDS = ['help', 'support', 'broken', 'not working', 'bug', 'fix', 'error'];
const QUESTION_MARKS = /\?/g;

export function analyzeText(texts: string[]): ConversationAnalysis {
  const joined = texts.join(' ').toLowerCase();
  const words = joined.split(/\s+/);

  const neg = NEG_WORDS.filter((w) => joined.includes(w)).length;
  const pos = POS_WORDS.filter((w) => joined.includes(w)).length;
  const sentiment: ConversationAnalysis['sentiment'] = neg > pos ? 'negative' : pos > neg ? 'positive' : 'neutral';
  const total = Math.max(words.length, 1);

  let intent = 'other';
  if (SUPPORT_WORDS.some((w) => joined.includes(w))) intent = 'support_request';
  else if (PRICE_WORDS.some((w) => joined.includes(w))) intent = 'pricing_inquiry';
  else if (BUY_WORDS.some((w) => joined.includes(w))) intent = 'purchase_interest';
  else if (joined.includes('follow up') || joined.includes('check in')) intent = 'follow_up_request';
  else if (joined.includes('product') || joined.includes('feature')) intent = 'product_inquiry';
  else if (joined.includes('cancel')) intent = 'cancellation';

  const questions = joined.match(QUESTION_MARKS)?.length ?? 0;

  const requirements = PRICE_WORDS.filter((w) => joined.includes(w)).slice(0, 3).map((w) => `Pricing interest (${w})`);
  if (BUY_WORDS.some((w) => joined.includes(w))) requirements.push('Ready to proceed with purchase steps');
  if (SUPPORT_WORDS.some((w) => joined.includes(w))) requirements.push('Needs assistance with a problem');

  const objections = neg > 0 ? ['Pricing or value concerns detected from negative language'] : [];
  const unresolved = questions > 0 ? [`${questions} question(s) asked — responses may be needed`] : [];

  const keyPoints = [
    `Detected intent: ${INTENT_LABELS[intent] ?? intent}`,
    `Overall tone: ${sentiment}`,
    texts.length > 1 ? `${texts.length} messages/conversation parts analyzed` : '1 message analyzed',
  ];

  const summary = texts.length
    ? `Customer conversation (${texts.length} part${texts.length > 1 ? 's' : ''}) about ${INTENT_LABELS[intent]?.toLowerCase() ?? 'general topics'}. Tone reads ${sentiment}. ${questions > 0 ? `${questions} open question(s) remain.` : 'No explicit open questions.'}`
    : 'No conversation content available to analyze.';

  return {
    summary,
    key_points: keyPoints,
    requirements,
    objections,
    unresolved,
    follow_up_suggestion:
      sentiment === 'negative'
        ? 'Prioritize a personal call to address concerns before the lead cools.'
        : questions > 0
          ? 'Reply to open questions within 24 hours and schedule a follow-up.'
          : 'Send a short recap and propose the next step.',
    sentiment,
    sentiment_confidence: Math.min(0.55 + (neg + pos) * 0.08, 0.9),
    intent,
    limitations: `Rule-based analysis on ${total} words; not a machine-learning model. Treat categories as indicative, not verified facts.`,
  };
}

export async function cachedAnalyze(
  orgId: string,
  entityType: 'lead' | 'customer' | 'call' | 'message' | 'org',
  entityId: string | null,
  analysisType: 'summary' | 'sentiment_intent' | 'recommendation' | 'nl_query',
  texts: string[],
  compute: () => Record<string, unknown>
): Promise<Record<string, unknown>> {
  // Return cached analysis if fresh enough (avoid repeated compute / API spend)
  let query = supabase
    .from('ai_analyses')
    .select('*')
    .eq('entity_type', entityType)
    .eq('analysis_type', analysisType)
    .order('created_at', { ascending: false })
    .limit(1);
  if (entityId) query = query.eq('entity_id', entityId);
  else query = query.is('entity_id', null);
  const { data: cached } = await query.maybeSingle();
  if (cached) {
    const ageHours = (Date.now() - new Date(cached.created_at).getTime()) / 3_600_000;
    if (ageHours < 24) return cached.result;
  }
  const result = compute();
  await supabase.from('ai_analyses').insert({
    org_id: orgId,
    entity_type: entityType,
    entity_id: entityId,
    analysis_type: analysisType,
    result,
    model: 'heuristic-v1',
  });
  return result;
}

export function gatherConversationParts(calls: Call[], messages: Message[]): string[] {
  return [
    ...calls.map((c) => `${c.summary} ${c.outcome}`),
    ...messages.map((m) => m.content),
  ].filter((t) => t.trim().length > 0);
}

export interface ConversionFactor {
  reason: string;
  leads: number;
  evidence: string;
}

export function analyzeConversionBlockers(leads: Lead[], calls: Call[], messages: Message[], followUps: FollowUp[]): ConversionFactor[] {
  const factors: ConversionFactor[] = [];
  const lost = leads.filter((l) => l.status === 'lost');
  const stalled = leads.filter((l) => ['contacted', 'interested', 'qualified', 'follow_up'].includes(l.status));

  // Delayed response
  const slowResponse = leads.filter(
    (l) => l.first_response_at && (new Date(l.first_response_at).getTime() - new Date(l.created_at).getTime()) / 3_600_000 > 24
  );
  if (slowResponse.length) {
    factors.push({
      reason: 'Delayed response',
      leads: slowResponse.length,
      evidence: `${slowResponse.length} lead(s) received their first response more than 24h after creation. Median first response among them: ${median(slowResponse.map((l) => (new Date(l.first_response_at!).getTime() - new Date(l.created_at).getTime()) / 3_600_000)).toFixed(1)}h.`,
    });
  }

  // Pricing objections
  const pricingMsgs = messages.filter((m) => PRICE_WORDS.some((w) => m.content.toLowerCase().includes(w)));
  if (pricingMsgs.length) {
    factors.push({
      reason: 'Pricing objections',
      leads: new Set(pricingMsgs.map((m) => m.lead_id).filter(Boolean)).size,
      evidence: `${pricingMsgs.length} message(s) mention price, cost, budget or discounts.`,
    });
  }

  // Unresolved questions
  const withQuestions = messages.filter((m) => m.direction === 'inbound' && m.content.includes('?'));
  if (withQuestions.length) {
    factors.push({
      reason: 'Unresolved questions',
      leads: new Set(withQuestions.map((m) => m.lead_id).filter(Boolean)).size,
      evidence: `${withQuestions.length} inbound message(s) contain unanswered questions.`,
    });
  }

  // Incomplete follow-ups
  const pendingOld = followUps.filter((f) => f.status === 'pending' && new Date(f.due_date).getTime() < Date.now());
  if (pendingOld.length) {
    factors.push({
      reason: 'Incomplete follow-up',
      leads: new Set(pendingOld.map((f) => f.lead_id).filter(Boolean)).size,
      evidence: `${pendingOld.length} follow-up task(s) are past due and still pending.`,
    });
  }

  // Disengagement: leads with no interactions at all
  const interactedLeadIds = new Set([...calls.map((c) => c.lead_id), ...messages.map((m) => m.lead_id)].filter(Boolean));
  const silent = stalled.filter((l) => !interactedLeadIds.has(l.id));
  if (silent.length) {
    factors.push({
      reason: 'Customer disengagement',
      leads: silent.length,
      evidence: `${silent.length} active lead(s) have no calls or messages recorded.`,
    });
  }

  const withLostReason = lost.filter((l) => l.lost_reason);
  if (withLostReason.length) {
    factors.push({
      reason: 'Documented loss reasons',
      leads: withLostReason.length,
      evidence: withLostReason.map((l) => `"${l.lost_reason}"`).join(', '),
    });
  }

  return factors.sort((a, b) => b.leads - a.leads);
}

export function median(nums: number[]): number {
  if (!nums.length) return 0;
  const s = [...nums].sort((a, b) => a - b);
  const mid = Math.floor(s.length / 2);
  return s.length % 2 ? s[mid] : (s[mid - 1] + s[mid]) / 2;
}
