  -- Phase 2, package 2: the first three admins. Run AFTER 02-accounts-and-rooms.sql.
  --
  -- For each email below:
  --   * no account yet  -> makes one, confirmed straight away, with a new random
  --                        temporary password, and gives it the admin role
  --   * already has one -> gives it the admin role; the password is left alone
  --                        unless reset_existing is set to true on line 16
  --
  -- The result grid lists each email with its temporary password. Read them off
  -- and pass each one on in person or by Teams; they are not stored anywhere and
  -- will not be shown again. Each person sets their own password the first time
  -- they sign in. Everyone after these three is added on the admin page (People).
  --
  -- No password is written in this file, so it is safe to keep in git.
  
  DROP TABLE IF EXISTS pg_temp.first_admin_settings;
  CREATE TEMP TABLE first_admin_settings AS SELECT false AS reset_existing;
  
  DROP TABLE IF EXISTS pg_temp.first_admins;
  CREATE TEMP TABLE first_admins (
    email text PRIMARY KEY,
    display_name text NOT NULL,
    temp_password text,
    outcome text
  );
  INSERT INTO first_admins (email, display_name) VALUES
    ('g.hopkinson@bradfordcollege.ac.uk',   'G Hopkinson'),
    ('c.mitton@bradfordcollege.ac.uk',      'Clark Mitton'),
    ('m.worthington@bradfordcollege.ac.uk', 'M Worthington');
  
  DO $$
  DECLARE
    alphabet constant text := 'abcdefghjkmnpqrstuvwxyz23456789';
    v_reset boolean := (SELECT reset_existing FROM first_admin_settings);
    r record;
    v_id uuid;
    v_pw text;
    v_bytes bytea;
  BEGIN
    FOR r IN SELECT * FROM first_admins LOOP
      -- A readable random password: three groups of four, e.g. kq7m-x3tp-9wha.
      v_bytes := extensions.gen_random_bytes(12);
      v_pw := '';
      FOR i IN 0..11 LOOP
        v_pw := v_pw || substr(alphabet, (get_byte(v_bytes, i) % length(alphabet)) + 1, 1);
        IF i IN (3, 7) THEN v_pw := v_pw || '-'; END IF;
      END LOOP;
  
      SELECT id INTO v_id FROM auth.users WHERE lower(email) = lower(r.email);
  
      IF v_id IS NULL THEN
        v_id := gen_random_uuid();
        INSERT INTO auth.users (
          instance_id, id, aud, role, email, encrypted_password,
          email_confirmed_at, raw_app_meta_data, raw_user_meta_data,
          created_at, updated_at,
          confirmation_token, recovery_token, email_change, email_change_token_new
        ) VALUES (
          '00000000-0000-0000-0000-000000000000', v_id, 'authenticated', 'authenticated',
          lower(r.email), extensions.crypt(v_pw, extensions.gen_salt('bf')),
          now(), '{"provider":"email","providers":["email"]}'::jsonb,
          jsonb_build_object('display_name', r.display_name),
          now(), now(),
          '', '', '', ''
        );
        INSERT INTO auth.identities (
          id, user_id, provider_id, identity_data, provider,
          last_sign_in_at, created_at, updated_at
        ) VALUES (
          gen_random_uuid(), v_id, v_id::text,
          jsonb_build_object('sub', v_id::text, 'email', lower(r.email), 'email_verified', true),
          'email', now(), now(), now()
        );
        UPDATE first_admins SET temp_password = v_pw, outcome = 'new account: give them this password'
         WHERE email = r.email;
      ELSIF v_reset THEN
        UPDATE auth.users
           SET encrypted_password = extensions.crypt(v_pw, extensions.gen_salt('bf')), updated_at = now()
         WHERE id = v_id;
        UPDATE first_admins SET temp_password = v_pw, outcome = 'password reset: give them this password'
         WHERE email = r.email;
      ELSE
        UPDATE first_admins SET outcome = 'already had an account: password unchanged'
         WHERE email = r.email;
      END IF;
  
      -- Anyone just given a temporary password must choose their own on sign-in.
      INSERT INTO public.profiles (id, email, display_name, must_change_password)
      VALUES (v_id, lower(r.email), r.display_name,
              (SELECT temp_password IS NOT NULL FROM first_admins WHERE email = r.email))
      ON CONFLICT (id) DO UPDATE
        SET display_name = coalesce(public.profiles.display_name, excluded.display_name),
            must_change_password = public.profiles.must_change_password OR excluded.must_change_password,
            active = true;
  
      INSERT INTO public.user_roles (user_id, role) VALUES (v_id, 'admin')
      ON CONFLICT DO NOTHING;
    END LOOP;
  END $$;
  
  SELECT email, temp_password, outcome FROM first_admins ORDER BY email;
