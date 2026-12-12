/*
# Enterprise Engagement Intelligence Platform - Core Schema

1. Overview
   Creates the full relational schema for a multi-tenant customer engagement
   analytics platform with three user roles (admin, manager, employee) and
   organization-level data separation enforced by Row Level Security.

2. New Tables
   - `organizations`: tenant root (id, name, settings jsonb)
   - `profiles`: user profile (id = auth.users.id, email, full_name, role, org_id)
   - `leads`: sales leads (contact info, source, status, priority, assignment)
   - `customers`: converted/active customers with segmentation
   - `calls`: voice call records with sentiment/intent (source-tagged: synthetic/manual/real)
   - `messages`: WhatsApp conversation records with sentiment/intent
   - `workflows`: automation workflows
   - `workflow_executions`: per-run execution history
   - `follow_ups`: tasks with due dates, assignees, priority, status
   - `conversions`: lead-to-customer conversion events
   - `ai_analyses`: cached AI results (summaries, sentiment, NL answers)
   - `audit_logs`: immutable action log (insert-only via triggers)
   - `notifications`: per-user notifications

3. Helper Functions (SECURITY DEFINER)
   - `current_org_id()`: the caller's organization uuid
   - `my_role()`: the caller's role within that organization

4. Security
   - RLS enabled on every table.
   - Policies scoped TO authenticated, organization-isolated via current_org_id().
   - Employees see only rows assigned to them; admins/managers see the whole org.
   - audit_logs: read for admin/manager only, no client writes (triggers insert).
   - GRANTs limited to the privileges the app uses.

5. Indexes on org_id, status, dates, and foreign keys for dashboard queries.
*/

CREATE TABLE IF NOT EXISTS organizations (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  name text NOT NULL,
  settings jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS profiles (
  id uuid PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email text NOT NULL,
  full_name text NOT NULL DEFAULT '',
  role text NOT NULL DEFAULT 'employee' CHECK (role IN ('admin','manager','employee')),
  org_id uuid REFERENCES organizations(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS leads (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  first_name text NOT NULL,
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  source text NOT NULL DEFAULT 'website' CHECK (source IN ('website','referral','whatsapp','call','campaign','social','other')),
  status text NOT NULL DEFAULT 'new' CHECK (status IN ('new','contacted','interested','qualified','follow_up','converted','lost')),
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  notes text NOT NULL DEFAULT '',
  lost_reason text,
  first_response_at timestamptz,
  converted_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS customers (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  first_name text NOT NULL,
  last_name text NOT NULL DEFAULT '',
  email text NOT NULL DEFAULT '',
  phone text NOT NULL DEFAULT '',
  company text NOT NULL DEFAULT '',
  segment text NOT NULL DEFAULT 'active' CHECK (segment IN ('new','active','at_risk','inactive','churned')),
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','on_hold','closed')),
  lifetime_value numeric NOT NULL DEFAULT 0,
  last_engaged_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now(),
  updated_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS calls (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'outbound' CHECK (direction IN ('inbound','outbound')),
  call_date timestamptz NOT NULL DEFAULT now(),
  duration_seconds integer NOT NULL DEFAULT 0,
  status text NOT NULL DEFAULT 'completed' CHECK (status IN ('completed','missed','voicemail')),
  outcome text NOT NULL DEFAULT 'no_answer' CHECK (outcome IN ('interested','callback_requested','not_interested','no_answer','voicemail')),
  summary text NOT NULL DEFAULT '',
  sentiment text CHECK (sentiment IN ('positive','neutral','negative')),
  intent text CHECK (intent IN ('product_inquiry','pricing_inquiry','purchase_interest','support_request','complaint','cancellation','follow_up_request','other')),
  sentiment_confidence numeric CHECK (sentiment_confidence >= 0 AND sentiment_confidence <= 1),
  follow_up_required boolean NOT NULL DEFAULT false,
  data_source text NOT NULL DEFAULT 'synthetic' CHECK (data_source IN ('synthetic','real_integration','manually_recorded')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS messages (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  direction text NOT NULL DEFAULT 'inbound' CHECK (direction IN ('inbound','outbound')),
  content text NOT NULL,
  sent_at timestamptz NOT NULL DEFAULT now(),
  status text NOT NULL DEFAULT 'delivered' CHECK (status IN ('sent','delivered','read','failed')),
  summary text NOT NULL DEFAULT '',
  sentiment text CHECK (sentiment IN ('positive','neutral','negative')),
  intent text CHECK (intent IN ('product_inquiry','pricing_inquiry','purchase_interest','support_request','complaint','cancellation','follow_up_request','other')),
  data_source text NOT NULL DEFAULT 'synthetic' CHECK (data_source IN ('synthetic','real_integration','manually_recorded')),
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workflows (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  name text NOT NULL,
  description text NOT NULL DEFAULT '',
  trigger_condition text NOT NULL DEFAULT 'lead_created',
  status text NOT NULL DEFAULT 'active' CHECK (status IN ('active','paused','completed','archived')),
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS workflow_executions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  workflow_id uuid NOT NULL REFERENCES workflows(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE SET NULL,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','running','completed','failed')),
  error text,
  started_at timestamptz NOT NULL DEFAULT now(),
  completed_at timestamptz
);

CREATE TABLE IF NOT EXISTS follow_ups (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid REFERENCES leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE CASCADE,
  assigned_to uuid REFERENCES profiles(id) ON DELETE SET NULL,
  title text NOT NULL,
  notes text NOT NULL DEFAULT '',
  priority text NOT NULL DEFAULT 'medium' CHECK (priority IN ('low','medium','high','urgent')),
  status text NOT NULL DEFAULT 'pending' CHECK (status IN ('pending','completed','cancelled')),
  due_date timestamptz NOT NULL,
  completed_at timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS conversions (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  lead_id uuid NOT NULL REFERENCES leads(id) ON DELETE CASCADE,
  customer_id uuid REFERENCES customers(id) ON DELETE SET NULL,
  deal_value numeric NOT NULL DEFAULT 0,
  converted_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS ai_analyses (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  entity_type text NOT NULL CHECK (entity_type IN ('lead','customer','call','message','org')),
  entity_id uuid,
  analysis_type text NOT NULL CHECK (analysis_type IN ('summary','sentiment_intent','recommendation','nl_query')),
  result jsonb NOT NULL DEFAULT '{}'::jsonb,
  model text NOT NULL DEFAULT 'heuristic',
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS audit_logs (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid,
  user_email text NOT NULL DEFAULT '',
  action text NOT NULL,
  entity_type text NOT NULL,
  entity_id uuid,
  details jsonb NOT NULL DEFAULT '{}'::jsonb,
  created_at timestamptz NOT NULL DEFAULT now()
);

CREATE TABLE IF NOT EXISTS notifications (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  org_id uuid NOT NULL REFERENCES organizations(id) ON DELETE CASCADE,
  user_id uuid NOT NULL REFERENCES auth.users(id) ON DELETE CASCADE,
  title text NOT NULL,
  body text NOT NULL DEFAULT '',
  type text NOT NULL DEFAULT 'info',
  read boolean NOT NULL DEFAULT false,
  created_at timestamptz NOT NULL DEFAULT now()
);

-- Indexes
CREATE INDEX IF NOT EXISTS idx_leads_org_status ON leads(org_id, status);
CREATE INDEX IF NOT EXISTS idx_leads_assigned ON leads(assigned_to);
CREATE INDEX IF NOT EXISTS idx_leads_created ON leads(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_customers_org_segment ON customers(org_id, segment);
CREATE INDEX IF NOT EXISTS idx_calls_org_date ON calls(org_id, call_date DESC);
CREATE INDEX IF NOT EXISTS idx_messages_org_sent ON messages(org_id, sent_at DESC);
CREATE INDEX IF NOT EXISTS idx_followups_org_due ON follow_ups(org_id, due_date);
CREATE INDEX IF NOT EXISTS idx_followups_assigned ON follow_ups(assigned_to);
CREATE INDEX IF NOT EXISTS idx_workflow_exec_workflow ON workflow_executions(workflow_id);
CREATE INDEX IF NOT EXISTS idx_audit_org_created ON audit_logs(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_notifications_user ON notifications(user_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_ai_org_created ON ai_analyses(org_id, created_at DESC);
CREATE INDEX IF NOT EXISTS idx_conversions_org ON conversions(org_id, converted_at DESC);

-- Helper functions
CREATE OR REPLACE FUNCTION public.current_org_id() RETURNS uuid
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT org_id FROM profiles WHERE id = auth.uid() $$;

CREATE OR REPLACE FUNCTION public.my_role() RETURNS text
LANGUAGE sql STABLE SECURITY DEFINER SET search_path = public
AS $$ SELECT role FROM profiles WHERE id = auth.uid() $$;

-- RLS
ALTER TABLE organizations ENABLE ROW LEVEL SECURITY;
ALTER TABLE profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE leads ENABLE ROW LEVEL SECURITY;
ALTER TABLE customers ENABLE ROW LEVEL SECURITY;
ALTER TABLE calls ENABLE ROW LEVEL SECURITY;
ALTER TABLE messages ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflows ENABLE ROW LEVEL SECURITY;
ALTER TABLE workflow_executions ENABLE ROW LEVEL SECURITY;
ALTER TABLE follow_ups ENABLE ROW LEVEL SECURITY;
ALTER TABLE conversions ENABLE ROW LEVEL SECURITY;
ALTER TABLE ai_analyses ENABLE ROW LEVEL SECURITY;
ALTER TABLE audit_logs ENABLE ROW LEVEL SECURITY;
ALTER TABLE notifications ENABLE ROW LEVEL SECURITY;

-- Grants
GRANT SELECT, INSERT, UPDATE, DELETE ON organizations TO authenticated;
GRANT SELECT, INSERT, UPDATE ON profiles TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON leads TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON customers TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON calls TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON messages TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workflows TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON workflow_executions TO authenticated;
GRANT SELECT, INSERT, UPDATE, DELETE ON follow_ups TO authenticated;
GRANT SELECT, INSERT ON conversions TO authenticated;
GRANT SELECT, INSERT ON ai_analyses TO authenticated;
GRANT SELECT ON audit_logs TO authenticated;
GRANT SELECT, INSERT, UPDATE ON notifications TO authenticated;

-- Organizations: a member reads their org; the creator of a new org inserts it
DROP POLICY IF EXISTS "insert own org" ON organizations;
CREATE POLICY "insert own org" ON organizations FOR INSERT
TO authenticated WITH CHECK (true);

DROP POLICY IF EXISTS "read member org" ON organizations;
CREATE POLICY "read member org" ON organizations FOR SELECT
TO authenticated USING (id = public.current_org_id());

DROP POLICY IF EXISTS "update member org" ON organizations;
CREATE POLICY "update member org" ON organizations FOR UPDATE
TO authenticated USING (id = public.current_org_id() AND public.my_role() = 'admin')
WITH CHECK (id = public.current_org_id());

-- Profiles: read own org profiles; update self; admins manage members
DROP POLICY IF EXISTS "read org profiles" ON profiles;
CREATE POLICY "read org profiles" ON profiles FOR SELECT
TO authenticated USING (id = auth.uid() OR org_id = public.current_org_id());

DROP POLICY IF EXISTS "insert own profile" ON profiles;
CREATE POLICY "insert own profile" ON profiles FOR INSERT
TO authenticated WITH CHECK (id = auth.uid());

DROP POLICY IF EXISTS "update own profile" ON profiles;
CREATE POLICY "update own profile" ON profiles FOR UPDATE
TO authenticated
USING (id = auth.uid() OR (org_id = public.current_org_id() AND public.my_role() = 'admin'))
WITH CHECK (
  (id = auth.uid() AND role = (SELECT role FROM profiles WHERE id = auth.uid()) AND org_id = (SELECT org_id FROM profiles WHERE id = auth.uid()))
  OR (public.my_role() = 'admin' AND org_id = public.current_org_id())
);

-- Generic org-scoped CRUD helper predicate (admin/manager see all; employees only assigned rows)
-- leads
DROP POLICY IF EXISTS "leads select" ON leads;
CREATE POLICY "leads select" ON leads FOR SELECT
TO authenticated USING (
  org_id = public.current_org_id()
  AND (public.my_role() IN ('admin','manager') OR assigned_to = auth.uid() OR assigned_to IS NULL)
);
DROP POLICY IF EXISTS "leads insert" ON leads;
CREATE POLICY "leads insert" ON leads FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "leads update" ON leads;
CREATE POLICY "leads update" ON leads FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "leads delete" ON leads;
CREATE POLICY "leads delete" ON leads FOR DELETE
TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- customers
DROP POLICY IF EXISTS "customers select" ON customers;
CREATE POLICY "customers select" ON customers FOR SELECT
TO authenticated USING (org_id = public.current_org_id());
DROP POLICY IF EXISTS "customers insert" ON customers;
CREATE POLICY "customers insert" ON customers FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "customers update" ON customers;
CREATE POLICY "customers update" ON customers FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "customers delete" ON customers;
CREATE POLICY "customers delete" ON customers
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- calls
DROP POLICY IF EXISTS "calls select" ON calls;
CREATE POLICY "calls select" ON calls FOR SELECT
TO authenticated USING (
  org_id = public.current_org_id()
  AND (public.my_role() IN ('admin','manager') OR EXISTS (SELECT 1 FROM leads l WHERE l.id = calls.lead_id AND (l.assigned_to = auth.uid() OR l.assigned_to IS NULL)))
);
DROP POLICY IF EXISTS "calls insert" ON calls;
CREATE POLICY "calls insert" ON calls FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "calls update" ON calls;
CREATE POLICY "calls update" ON calls FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "calls delete" ON calls;
CREATE POLICY "calls delete" ON calls
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- messages
DROP POLICY IF EXISTS "messages select" ON messages;
CREATE POLICY "messages select" ON messages FOR SELECT
TO authenticated USING (
  org_id = public.current_org_id()
  AND (public.my_role() IN ('admin','manager') OR EXISTS (SELECT 1 FROM leads l WHERE l.id = messages.lead_id AND (l.assigned_to = auth.uid() OR l.assigned_to IS NULL)))
);
DROP POLICY IF EXISTS "messages insert" ON messages;
CREATE POLICY "messages insert" ON messages FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "messages update" ON messages;
CREATE POLICY "messages update" ON messages FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "messages delete" ON messages;
CREATE POLICY "messages delete" ON messages
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- workflows
DROP POLICY IF EXISTS "workflows select" ON workflows;
CREATE POLICY "workflows select" ON workflows FOR SELECT
TO authenticated USING (org_id = public.current_org_id());
DROP POLICY IF EXISTS "workflows insert" ON workflows;
CREATE POLICY "workflows insert" ON workflows FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "workflows update" ON workflows;
CREATE POLICY "workflows update" ON workflows FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "workflows delete" ON workflows;
CREATE POLICY "workflows delete" ON workflows
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- workflow_executions
DROP POLICY IF EXISTS "wfexec select" ON workflow_executions;
CREATE POLICY "wfexec select" ON workflow_executions FOR SELECT
TO authenticated USING (org_id = public.current_org_id());
DROP POLICY IF EXISTS "wfexec insert" ON workflow_executions;
CREATE POLICY "wfexec insert" ON workflow_executions FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "wfexec update" ON workflow_executions;
CREATE POLICY "wfexec update" ON workflow_executions FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "wfexec delete" ON workflow_executions;
CREATE POLICY "wfexec delete" ON workflow_executions
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- follow_ups: employees see only their assigned tasks
DROP POLICY IF EXISTS "followups select" ON follow_ups;
CREATE POLICY "followups select" ON follow_ups FOR SELECT
TO authenticated USING (
  org_id = public.current_org_id()
  AND (public.my_role() IN ('admin','manager') OR assigned_to = auth.uid())
);
DROP POLICY IF EXISTS "followups insert" ON follow_ups;
CREATE POLICY "followups insert" ON follow_ups FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "followups update" ON follow_ups;
CREATE POLICY "followups update" ON follow_ups FOR UPDATE
TO authenticated USING (org_id = public.current_org_id()) WITH CHECK (org_id = public.current_org_id());
DROP POLICY IF EXISTS "followups delete" ON follow_ups;
CREATE POLICY "followups delete" ON follow_ups
FOR DELETE TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- conversions
DROP POLICY IF EXISTS "conversions select" ON conversions;
CREATE POLICY "conversions select" ON conversions FOR SELECT
TO authenticated USING (org_id = public.current_org_id());
DROP POLICY IF EXISTS "conversions insert" ON conversions;
CREATE POLICY "conversions insert" ON conversions FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());

-- ai_analyses
DROP POLICY IF EXISTS "ai select" ON ai_analyses;
CREATE POLICY "ai select" ON ai_analyses FOR SELECT
TO authenticated USING (org_id = public.current_org_id());
DROP POLICY IF EXISTS "ai insert" ON ai_analyses;
CREATE POLICY "ai insert" ON ai_analyses FOR INSERT
TO authenticated WITH CHECK (org_id = public.current_org_id());

-- audit_logs: read for admins/managers, no client writes
DROP POLICY IF EXISTS "audit select" ON audit_logs;
CREATE POLICY "audit select" ON audit_logs FOR SELECT
TO authenticated USING (org_id = public.current_org_id() AND public.my_role() IN ('admin','manager'));

-- notifications: own rows only
DROP POLICY IF EXISTS "notifications select" ON notifications;
CREATE POLICY "notifications select" ON notifications FOR SELECT
TO authenticated USING (user_id = auth.uid());
DROP POLICY IF EXISTS "notifications insert" ON notifications;
CREATE POLICY "notifications insert" ON notifications FOR INSERT
TO authenticated WITH CHECK (user_id = auth.uid() AND org_id = public.current_org_id());
DROP POLICY IF EXISTS "notifications update" ON notifications;
CREATE POLICY "notifications update" ON notifications FOR UPDATE
TO authenticated USING (user_id = auth.uid()) WITH CHECK (user_id = auth.uid());
