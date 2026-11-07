-- Nearby Wi-Fi Tournament Discovery RPC (SECURITY DEFINER)
-- Enables unauthenticated / incognito clients on the same Wi-Fi network to discover
-- active public tournaments by matching the organizer's active session egress IP.

CREATE OR REPLACE FUNCTION public.get_active_tournaments_by_ip(p_client_ip text)
RETURNS TABLE (
  id uuid,
  name text,
  public_slug text,
  organizer_id uuid,
  venue_name text,
  status text,
  boards_count integer,
  assigned_boards integer[],
  is_private boolean,
  has_password boolean
)
LANGUAGE plpgsql
SECURITY DEFINER
SET search_path = public
AS $$
DECLARE
  v_is_localhost boolean;
  v_organizer_ids uuid[];
BEGIN
  IF p_client_ip IS NULL OR p_client_ip = '' OR p_client_ip = 'Unknown IP' THEN
    RETURN;
  END IF;

  v_is_localhost := (p_client_ip = '127.0.0.1' OR p_client_ip = '::1' OR p_client_ip = 'localhost');

  IF v_is_localhost THEN
    -- Local Hub / developer loopback: find any currently active public tournaments
    RETURN QUERY
    SELECT
      t.id,
      t.name,
      t.public_slug,
      t.organizer_id,
      COALESCE(p.venue_name, p.full_name) AS venue_name,
      t.status,
      COALESCE(t.boards_count, 4) AS boards_count,
      t.assigned_boards,
      COALESCE(t.is_private, false) AS is_private,
      (t.password IS NOT NULL AND t.password <> '') AS has_password
    FROM public.tournaments t
    LEFT JOIN public.profiles p ON p.id = t.organizer_id
    WHERE t.deleted_at IS NULL
      AND t.status != 'trashed'
      AND t.status != 'completed'
      AND t.status IN ('in_progress', 'open')
      AND t.is_private = false
    ORDER BY t.created_at DESC
    LIMIT 10;
    RETURN;
  ELSE
    -- Match active sessions associated with this public egress IP
    SELECT ARRAY_AGG(DISTINCT s.user_id)
    INTO v_organizer_ids
    FROM public.user_sessions s
    WHERE s.ip_address = p_client_ip
      AND s.is_active = true
      AND s.last_active_at > now() - interval '24 hours';
  END IF;

  IF v_organizer_ids IS NULL OR array_length(v_organizer_ids, 1) IS NULL THEN
    RETURN;
  END IF;

  RETURN QUERY
  SELECT
    t.id,
    t.name,
    t.public_slug,
    t.organizer_id,
    COALESCE(p.venue_name, p.full_name) AS venue_name,
    t.status,
    COALESCE(t.boards_count, 4) AS boards_count,
    t.assigned_boards,
    COALESCE(t.is_private, false) AS is_private,
    (t.password IS NOT NULL AND t.password <> '') AS has_password
  FROM public.tournaments t
  LEFT JOIN public.profiles p ON p.id = t.organizer_id
  WHERE t.organizer_id = ANY(v_organizer_ids)
    AND t.deleted_at IS NULL
    AND t.status != 'trashed'
    AND t.status != 'completed'
    AND t.status IN ('in_progress', 'open')
    AND t.is_private = false
  ORDER BY t.created_at DESC
  LIMIT 10;
END;
$$;

GRANT EXECUTE ON FUNCTION public.get_active_tournaments_by_ip(text) TO anon, authenticated, service_role;
