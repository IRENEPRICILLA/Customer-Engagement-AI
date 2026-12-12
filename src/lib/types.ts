export type DateRange = '7d' | '30d' | '90d';

export interface Lead {
  id: string;
  org_id: string;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company: string;
  source: string;
  status: string;
  priority: string;
  assigned_to: string | null;
  notes: string;
  lost_reason: string | null;
  first_response_at: string | null;
  converted_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Customer {
  id: string;
  org_id: string;
  lead_id: string | null;
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  company: string;
  segment: string;
  status: string;
  lifetime_value: number;
  last_engaged_at: string | null;
  created_at: string;
  updated_at: string;
}

export interface Call {
  id: string;
  org_id: string;
  lead_id: string | null;
  customer_id: string | null;
  direction: string;
  call_date: string;
  duration_seconds: number;
  status: string;
  outcome: string;
  summary: string;
  sentiment: string | null;
  intent: string | null;
  sentiment_confidence: number | null;
  follow_up_required: boolean;
  data_source: string;
  created_at: string;
}

export interface Message {
  id: string;
  org_id: string;
  lead_id: string | null;
  customer_id: string | null;
  direction: string;
  content: string;
  sent_at: string;
  status: string;
  summary: string;
  sentiment: string | null;
  intent: string | null;
  data_source: string;
  created_at: string;
}

export interface Workflow {
  id: string;
  org_id: string;
  name: string;
  description: string;
  trigger_condition: string;
  status: string;
  assigned_to: string | null;
  created_at: string;
}

export interface WorkflowExecution {
  id: string;
  org_id: string;
  workflow_id: string;
  lead_id: string | null;
  customer_id: string | null;
  status: string;
  error: string | null;
  started_at: string;
  completed_at: string | null;
}

export interface FollowUp {
  id: string;
  org_id: string;
  lead_id: string | null;
  customer_id: string | null;
  assigned_to: string | null;
  title: string;
  notes: string;
  priority: string;
  status: string;
  due_date: string;
  completed_at: string | null;
  created_at: string;
}

export interface AiAnalysis {
  id: string;
  org_id: string;
  entity_type: string;
  entity_id: string | null;
  analysis_type: string;
  result: Record<string, unknown>;
  model: string;
  created_at: string;
}

export interface AuditLog {
  id: string;
  org_id: string;
  user_id: string | null;
  user_email: string;
  action: string;
  entity_type: string;
  entity_id: string | null;
  details: Record<string, unknown>;
  created_at: string;
}

export interface Notification {
  id: string;
  org_id: string;
  user_id: string;
  title: string;
  body: string;
  type: string;
  read: boolean;
  created_at: string;
}

export interface Conversion {
  id: string;
  org_id: string;
  lead_id: string;
  customer_id: string | null;
  deal_value: number;
  converted_at: string;
}
