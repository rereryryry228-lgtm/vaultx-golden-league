CREATE SEQUENCE public.players_card_seq;
CREATE TABLE public.players (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  tg_id bigint NOT NULL UNIQUE,
  username text NOT NULL,
  first_name text,
  card_no integer NOT NULL UNIQUE DEFAULT nextval('public.players_card_seq'),
  xp integer NOT NULL DEFAULT 0,
  level integer NOT NULL DEFAULT 1,
  used_codes text[] NOT NULL DEFAULT '{}',
  tasks_done text[] NOT NULL DEFAULT '{}',
  daily_streak integer NOT NULL DEFAULT 0,
  last_daily timestamptz,
  created_at timestamptz NOT NULL DEFAULT now()
);
GRANT ALL ON public.players TO service_role;
GRANT USAGE ON SEQUENCE public.players_card_seq TO service_role;
ALTER TABLE public.players ENABLE ROW LEVEL SECURITY;