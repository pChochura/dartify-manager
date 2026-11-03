-- Multi-Device Session Management and Revocation
-- Enables concurrent logins across devices, LRU active device pruning, and explicit session revocation

ALTER TABLE public.user_sessions
  ADD COLUMN IF NOT EXISTS device_type text DEFAULT 'desktop',
  ADD COLUMN IF NOT EXISTS os_name text,
  ADD COLUMN IF NOT EXISTS browser_name text,
  ADD COLUMN IF NOT EXISTS revoked_at timestamp with time zone,
  ADD COLUMN IF NOT EXISTS revoked_by text;

CREATE INDEX IF NOT EXISTS idx_user_sessions_lookup
  ON public.user_sessions (user_id, is_active, last_active_at DESC);

-- Drop previous single-session overloaded function
DROP FUNCTION IF EXISTS public.register_active_session(uuid, text, text, text);

-- Replace single-session deactivation with multi-session registration and LRU device pruning
CREATE OR REPLACE FUNCTION public.register_active_session(
  p_user_id uuid,
  p_session_token text,
  p_device_info text DEFAULT NULL::text,
  p_ip_address text DEFAULT NULL::text,
  p_device_type text DEFAULT 'desktop'::text,
  p_os_name text DEFAULT NULL::text,
  p_browser_name text DEFAULT NULL::text
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_active_count integer;
BEGIN
  -- Prune old deactivated sessions older than 30 days
  DELETE FROM public.user_sessions
  WHERE user_id = p_user_id
    AND is_active = false
    AND (revoked_at < now() - interval '30 days' OR created_at < now() - interval '30 days');

  -- Maximum active devices ceiling: if >= 10, deactivate the least recently active session
  SELECT COUNT(*) INTO v_active_count
  FROM public.user_sessions
  WHERE user_id = p_user_id AND is_active = true;

  IF v_active_count >= 10 THEN
    UPDATE public.user_sessions
    SET is_active = false,
        revoked_at = now(),
        revoked_by = 'limit_exceeded'
    WHERE id IN (
      SELECT id FROM public.user_sessions
      WHERE user_id = p_user_id AND is_active = true
      ORDER BY last_active_at ASC
      LIMIT (v_active_count - 9)
    );
  END IF;

  -- Insert new active session
  INSERT INTO public.user_sessions (
    user_id,
    session_token,
    device_info,
    ip_address,
    device_type,
    os_name,
    browser_name,
    is_active,
    last_active_at,
    created_at
  )
  VALUES (
    p_user_id,
    p_session_token,
    p_device_info,
    p_ip_address,
    COALESCE(p_device_type, 'desktop'),
    p_os_name,
    p_browser_name,
    true,
    now(),
    now()
  );
END;
$$;

-- Touch active session timestamp
CREATE OR REPLACE FUNCTION public.touch_session_activity(
  p_user_id uuid,
  p_session_token text,
  p_ip_address text DEFAULT NULL::text
) RETURNS void
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.user_sessions
  SET last_active_at = now(),
      ip_address = COALESCE(p_ip_address, ip_address)
  WHERE user_id = p_user_id
    AND session_token = p_session_token
    AND is_active = true;
END;
$$;

-- Revoke a single remote session for the authenticated user
CREATE OR REPLACE FUNCTION public.revoke_user_session(
  p_user_id uuid,
  p_session_id uuid
) RETURNS boolean
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
BEGIN
  UPDATE public.user_sessions
  SET is_active = false,
      revoked_at = now(),
      revoked_by = 'user'
  WHERE id = p_session_id
    AND user_id = p_user_id
    AND is_active = true;

  RETURN FOUND;
END;
$$;

-- Revoke all active sessions for a user EXCEPT the current session
CREATE OR REPLACE FUNCTION public.revoke_all_other_sessions(
  p_user_id uuid,
  p_current_session_token text
) RETURNS integer
    LANGUAGE plpgsql SECURITY DEFINER
    AS $$
DECLARE
  v_revoked_count integer;
BEGIN
  UPDATE public.user_sessions
  SET is_active = false,
      revoked_at = now(),
      revoked_by = 'user'
  WHERE user_id = p_user_id
    AND session_token <> p_current_session_token
    AND is_active = true;

  GET DIAGNOSTICS v_revoked_count = ROW_COUNT;
  RETURN v_revoked_count;
END;
$$;

GRANT EXECUTE ON FUNCTION public.register_active_session(uuid, text, text, text, text, text, text) TO authenticated, anon, service_role;
GRANT EXECUTE ON FUNCTION public.touch_session_activity(uuid, text, text) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_user_session(uuid, uuid) TO authenticated, service_role;
GRANT EXECUTE ON FUNCTION public.revoke_all_other_sessions(uuid, text) TO authenticated, service_role;
