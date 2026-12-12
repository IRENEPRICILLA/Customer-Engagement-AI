/*
# Seed synthetic demo dataset (fixed column list)

Same as previous attempt; fixes the emp1 insert column mismatch.
All demo rows are tagged data_source = 'synthetic'. Idempotent.
*/

DO $$
DECLARE
  org uuid;
  admin_id uuid := '00000000-0000-0000-0000-0000000000a1';
  mgr_id uuid := '00000000-0000-0000-0000-0000000000a2';
  emp1 uuid := '00000000-0000-0000-0000-0000000000a3';
  emp2 uuid := '00000000-0000-0000-0000-0000000000a4';
  lid uuid;
  cid uuid;
  i int;
  status text;
  created timestamptz;
  first_names text[] := ARRAY['Aarav','Maya','Liam','Sofia','Noah','Priya','Ethan','Isabella','Marcus','Chloe','Daniel','Grace','Omar','Elena','Victor','Nina','Felix','Amara','Jonas','Lena','Rahul','Emma','Tomas','Yuki'];
  last_names text[] := ARRAY['Sharma','Johnson','Miller','Rodriguez','Chen','Patel','Williams','Rossi','Dubois','Kim','Okafor','Novak','Ali','Petrova','Silva','Larsen','Weber','Diallo','Tanaka','Kowalski'];
  companies text[] := ARRAY['Acme Corp','Brightline Ltd','Vertex Media','Summit Labs','Nimbus Retail','Orbit Tech','Harbor Group','Pinecrest Co','Bluepeak Inc','Solstice Arts'];
  sources text[] := ARRAY['website','referral','whatsapp','call','campaign','social'];
  call_statuses text[] := ARRAY['completed','completed','completed','missed','voicemail'];
  call_outcomes text[] := ARRAY['interested','callback_requested','not_interested','no_answer','voicemail'];
  sentiments text[] := ARRAY['positive','neutral','negative','positive','neutral'];
  intents text[] := ARRAY['product_inquiry','pricing_inquiry','purchase_interest','support_request','complaint','follow_up_request','other'];
  wf_names text[] := ARRAY['Welcome Sequence','Lead Nurturing','Win-back Campaign','Onboarding Flow','Renewal Reminder'];
  fu_titles text[] := ARRAY['Intro call follow-up','Send pricing details','Schedule demo','Check decision status','Share case study','Post-meeting summary'];
BEGIN
  SELECT id INTO org FROM organizations WHERE name = 'Northwind Retail Group';
  IF org IS NOT NULL THEN RETURN; END IF;

  INSERT INTO organizations (id, name, settings) VALUES (gen_random_uuid(), 'Northwind Retail Group', '{"demo": true}'::jsonb) RETURNING id INTO org;

  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (admin_id, 'admin@demo.io', crypt('Demo1234!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Alex Morgan"}'::jsonb, now(), now())
  ON CONFLICT (id) DO UPDATE SET email_confirmed_at = now();

  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (mgr_id, 'manager@demo.io', crypt('Demo1234!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Riley Chen"}'::jsonb, now(), now())
  ON CONFLICT (id) DO UPDATE SET email_confirmed_at = now();

  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (emp1, 'employee@demo.io', crypt('Demo1234!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Sam Rivera"}'::jsonb, now(), now())
  ON CONFLICT (id) DO UPDATE SET email_confirmed_at = now();

  INSERT INTO auth.users (id, email, encrypted_password, email_confirmed_at, raw_app_meta_data, raw_user_meta_data, created_at, updated_at)
  VALUES (emp2, 'employee2@demo.io', crypt('Demo1234!', gen_salt('bf')), now(),
    '{"provider":"email","providers":["email"]}'::jsonb, '{"full_name":"Jordan Lee"}'::jsonb, now(), now())
  ON CONFLICT (id) DO UPDATE SET email_confirmed_at = now();

  INSERT INTO profiles (id, email, full_name, role, org_id) VALUES
    (admin_id, 'admin@demo.io', 'Alex Morgan', 'admin', org),
    (mgr_id, 'manager@demo.io', 'Riley Chen', 'manager', org),
    (emp1, 'employee@demo.io', 'Sam Rivera', 'employee', org),
    (emp2, 'employee2@demo.io', 'Jordan Lee', 'employee', org)
  ON CONFLICT (id) DO UPDATE SET email = EXCLUDED.email, full_name = EXCLUDED.full_name, role = EXCLUDED.role, org_id = EXCLUDED.org_id;

  FOR i IN 1..5 LOOP
    INSERT INTO workflows (org_id, name, description, trigger_condition, status, assigned_to)
    VALUES (org, wf_names[i], 'Synthetic demo workflow', CASE i WHEN 1 THEN 'lead_created' WHEN 2 THEN 'no_response_3d' WHEN 3 THEN 'customer_inactive' WHEN 4 THEN 'conversion' ELSE 'followup_due' END,
      CASE WHEN i > 4 THEN 'paused' ELSE 'active' END, mgr_id);
  END LOOP;

  FOR i IN 1..60 LOOP
    status := (ARRAY['new','contacted','interested','qualified','follow_up','converted','lost'])[1 + (i % 7)];
    created := now() - (interval '1 day' * ((i * 17 + 13) % 90)) - (interval '1 hour' * (i % 24));
    lid := gen_random_uuid();
    INSERT INTO leads (id, org_id, first_name, last_name, email, phone, company, source, status, priority, assigned_to, first_response_at, converted_at, created_at)
    VALUES (
      lid, org,
      first_names[1 + (i % array_length(first_names,1))],
      last_names[1 + (i % array_length(last_names,1))],
      lower(first_names[1 + (i % array_length(first_names,1))] || '.' || last_names[1 + (i % array_length(last_names,1))] || i || '@example.com'),
      '+1-555-01' || lpad(i::text, 2, '0'),
      companies[1 + (i % array_length(companies,1))],
      sources[1 + (i % array_length(sources,1))],
      status,
      (ARRAY['low','medium','high','urgent'])[1 + (i % 4)],
      CASE WHEN status = 'new' THEN NULL WHEN i % 3 = 0 THEN emp1 WHEN i % 3 = 1 THEN emp2 ELSE mgr_id END,
      CASE WHEN status <> 'new' THEN created + (interval '1 hour' * (1 + (i % 48))) ELSE NULL END,
      CASE WHEN status = 'converted' THEN created + (interval '1 day' * (2 + (i % 20))) ELSE NULL END,
      created
    );

    IF status = 'converted' THEN
      cid := gen_random_uuid();
      INSERT INTO customers (id, org_id, lead_id, first_name, last_name, email, phone, company, segment, status, lifetime_value, last_engaged_at, created_at)
      VALUES (cid, org, lid,
        (SELECT first_name FROM leads WHERE id = lid),
        (SELECT last_name FROM leads WHERE id = lid),
        (SELECT email FROM leads WHERE id = lid),
        (SELECT phone FROM leads WHERE id = lid),
        (SELECT company FROM leads WHERE id = lid),
        (ARRAY['new','active','active','at_risk','inactive'])[1 + (i % 5)],
        'active', 500 + (i % 9) * 750, now() - (interval '1 day' * (i % 45)),
        (SELECT converted_at FROM leads WHERE id = lid));
      INSERT INTO conversions (org_id, lead_id, customer_id, deal_value, converted_at)
      VALUES (org, lid, cid, 500 + (i % 9) * 750, (SELECT converted_at FROM leads WHERE id = lid));
    END IF;

    IF i % 2 = 0 THEN
      INSERT INTO calls (org_id, lead_id, customer_id, direction, call_date, duration_seconds, status, outcome, summary, sentiment, intent, sentiment_confidence, follow_up_required, data_source)
      VALUES (org, lid, NULL,
        CASE WHEN i % 3 = 0 THEN 'inbound' ELSE 'outbound' END,
        created + (interval '1 day' * (1 + (i % 10))),
        CASE WHEN i % 5 = 3 THEN 0 ELSE 90 + (i * 37) % 600 END,
        call_statuses[1 + (i % array_length(call_statuses,1))],
        call_outcomes[1 + (i % array_length(call_outcomes,1))],
        'Synthetic call record for demo analytics.',
        sentiments[1 + (i % array_length(sentiments,1))],
        intents[1 + (i % array_length(intents,1))],
        round((0.6 + ((i % 4) * 0.1))::numeric, 2),
        i % 4 = 0,
        'synthetic');
    END IF;

    IF i % 3 <> 0 THEN
      INSERT INTO messages (org_id, lead_id, customer_id, direction, content, sent_at, status, summary, sentiment, intent, data_source)
      VALUES (org, lid, NULL, 'inbound',
        'Hi, I saw your website. Could you share pricing details for your plans?',
        created + (interval '1 day' * (1 + (i % 12))),
        'read', 'Inquiry about pricing.',
        sentiments[1 + (i % array_length(sentiments,1))],
        intents[1 + (i % array_length(intents,1))],
        'synthetic'),
      (org, lid, NULL, 'outbound',
        'Thanks for reaching out! I''ll send our pricing overview right away.',
        created + (interval '1 day' * (1 + (i % 12))) + interval '2 hours',
        'delivered', 'Sent pricing overview.', 'positive', 'follow_up_request', 'synthetic');
    END IF;

    IF status IN ('contacted','interested','qualified','follow_up','converted') AND i % 2 = 1 THEN
      INSERT INTO follow_ups (org_id, lead_id, customer_id, assigned_to, title, notes, priority, status, due_date, completed_at)
      VALUES (org, lid, NULL,
        COALESCE((SELECT assigned_to FROM leads WHERE id = lid), emp1),
        fu_titles[1 + (i % array_length(fu_titles,1))],
        'Synthetic follow-up task.',
        (ARRAY['low','medium','high'])[1 + (i % 3)],
        CASE WHEN i % 3 = 0 THEN 'completed' ELSE 'pending' END,
        now() - (interval '1 day' * ((i % 14) - 4)),
        CASE WHEN i % 3 = 0 THEN now() - (interval '1 day' * (i % 5)) ELSE NULL END);
    END IF;

    IF i % 4 = 0 THEN
      INSERT INTO workflow_executions (org_id, workflow_id, lead_id, status, error, started_at, completed_at)
      SELECT org, w.id, lid,
        CASE WHEN i % 12 = 0 THEN 'failed' WHEN i % 8 = 0 THEN 'running' ELSE 'completed' END,
        CASE WHEN i % 12 = 0 THEN 'Synthetic failure: customer email bounce' ELSE NULL END,
        created + interval '2 days',
        CASE WHEN i % 8 = 0 THEN NULL ELSE created + interval '3 days' END
      FROM workflows w WHERE w.org_id = org AND w.name = 'Lead Nurturing';
    END IF;
  END LOOP;
END $$;
