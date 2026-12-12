/*
# Audit triggers + onboarding trigger for new users

1. Triggers
   - Audit logging triggers on leads, customers, calls, messages, workflows,
     follow_ups: INSERT/UPDATE/DELETE actions are written to audit_logs with the
     acting user's id and email. Client cannot write audit_logs directly.
   - `on_auth_user_created`: when a user signs up, create a stub profile row
     (id, email) so the sign-up flow only needs to update it.

2. Security
   - Trigger functions are SECURITY DEFINER so any authenticated role can log.
   - audit_logs stays INSERT-only from the server side; no client policy allows writes.
*/

CREATE OR REPLACE FUNCTION public.log_audit() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
DECLARE
  uid uuid;
  uemail text;
  oid uuid;
BEGIN
  SELECT p.id, p.email, p.org_id INTO uid, uemail, oid FROM profiles p WHERE p.id = auth.uid();
  IF uid IS NULL THEN RETURN NULL; END IF;
  INSERT INTO audit_logs (org_id, user_id, user_email, action, entity_type, entity_id, details)
  VALUES (
    oid,
    uid,
    uemail,
    TG_OP || ':' || TG_TABLE_NAME,
    TG_TABLE_NAME,
    CASE WHEN TG_OP = 'DELETE' THEN (to_jsonb(OLD))->>'id' ELSE (to_jsonb(NEW))->>'id' END::uuid,
    CASE WHEN TG_OP = 'UPDATE'
      THEN jsonb_build_object('changes', (to_jsonb(NEW) - 'updated_at') - (to_jsonb(OLD) - 'updated_at'))
      ELSE '{}'::jsonb END
  );
  RETURN NULL;
END $$;

DROP TRIGGER IF EXISTS audit_leads ON leads;
CREATE TRIGGER audit_leads AFTER INSERT OR UPDATE OR DELETE ON leads
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_customers ON customers;
CREATE TRIGGER audit_customers AFTER INSERT OR UPDATE OR DELETE ON customers
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_calls ON calls;
CREATE TRIGGER audit_calls AFTER INSERT OR UPDATE OR DELETE ON calls
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_messages ON messages;
CREATE TRIGGER audit_messages AFTER INSERT OR UPDATE OR DELETE ON messages
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_workflows ON workflows;
CREATE TRIGGER audit_workflows AFTER INSERT OR UPDATE OR DELETE ON workflows
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

DROP TRIGGER IF EXISTS audit_follow_ups ON follow_ups;
CREATE TRIGGER audit_follow_ups AFTER INSERT OR UPDATE OR DELETE ON follow_ups
FOR EACH ROW EXECUTE FUNCTION public.log_audit();

CREATE OR REPLACE FUNCTION public.on_auth_user_created() RETURNS trigger
LANGUAGE plpgsql SECURITY DEFINER SET search_path = public
AS $$
BEGIN
  INSERT INTO profiles (id, email) VALUES (NEW.id, NEW.email)
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END $$;

DROP TRIGGER IF EXISTS on_auth_user_created_trg ON auth.users;
CREATE TRIGGER on_auth_user_created_trg AFTER INSERT ON auth.users
FOR EACH ROW EXECUTE FUNCTION public.on_auth_user_created();
