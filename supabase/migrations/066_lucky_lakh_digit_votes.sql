-- =====================================================
-- Migration 066: Lucky Lakh final-digit vote
-- =====================================================
-- The Lucky Lakh winning code is 6003X2: five digits are fixed and entrants
-- vote for the missing one (X, the second-last digit) on the web page
-- /discover-thriftverse/vote during a fixed window. The most-voted digit
-- completes the winning code.
--
-- Rules (enforced by the web server action, which writes with the
-- service-role key):
--   * only a valid, non-disqualified Lucky Lakh participation code may vote
--   * one vote per participation code (UNIQUE below), no changes afterwards
--   * only inside the voting window
--
-- Reads: lucky_lakh_digit_vote_tally() is callable by anon so the page can
-- poll live counts straight from Supabase. It returns counts only — never a
-- code, entry or voter. The votes table itself has RLS on and no policies.
-- =====================================================

CREATE TABLE IF NOT EXISTS public.lucky_lakh_digit_votes (
  id uuid PRIMARY KEY DEFAULT gen_random_uuid(),
  entry_id uuid NOT NULL
    REFERENCES public.discover_thriftverse_entries(id) ON DELETE CASCADE,
  participation_code text NOT NULL,
  digit smallint NOT NULL CHECK (digit BETWEEN 0 AND 9),
  created_at timestamptz NOT NULL DEFAULT now(),
  CONSTRAINT lucky_lakh_digit_votes_entry_key UNIQUE (entry_id),
  CONSTRAINT lucky_lakh_digit_votes_code_key UNIQUE (participation_code)
);

ALTER TABLE public.lucky_lakh_digit_votes ENABLE ROW LEVEL SECURITY;

-- One row per digit 0-9, zero-filled. last_vote_at breaks ties: among digits
-- with the same count, the one that reached it first wins.
CREATE OR REPLACE FUNCTION public.lucky_lakh_digit_vote_tally()
RETURNS TABLE (digit integer, votes bigint, last_vote_at timestamptz)
LANGUAGE sql
STABLE
SECURITY DEFINER
SET search_path = public
AS $$
  SELECT d.digit, count(v.id) AS votes, max(v.created_at) AS last_vote_at
    FROM generate_series(0, 9) AS d(digit)
    LEFT JOIN public.lucky_lakh_digit_votes v ON v.digit = d.digit
   GROUP BY d.digit
   ORDER BY d.digit;
$$;

REVOKE ALL ON FUNCTION public.lucky_lakh_digit_vote_tally() FROM PUBLIC;
GRANT EXECUTE ON FUNCTION public.lucky_lakh_digit_vote_tally() TO anon, authenticated, service_role;

-- =====================================================
-- Verify (SQL Editor):
--   SELECT * FROM public.lucky_lakh_digit_vote_tally();  -- 10 rows, zeros
-- =====================================================
