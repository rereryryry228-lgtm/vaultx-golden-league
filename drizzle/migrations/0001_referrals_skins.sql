ALTER TABLE public.players
  ADD COLUMN IF NOT EXISTS inviter_id bigint,
  ADD COLUMN IF NOT EXISTS referral_counted boolean NOT NULL DEFAULT false,
  ADD COLUMN IF NOT EXISTS friends_count integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS ref_rewards text[] NOT NULL DEFAULT '{}'::text[],
  ADD COLUMN IF NOT EXISTS total_earned_xp integer NOT NULL DEFAULT 0,
  ADD COLUMN IF NOT EXISTS active_card_skin text,
  ADD COLUMN IF NOT EXISTS active_status_skin text;
UPDATE public.players SET total_earned_xp = xp WHERE total_earned_xp = 0;
CREATE UNIQUE INDEX IF NOT EXISTS players_tg_id_key2 ON public.players(tg_id);