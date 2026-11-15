'use client';

import {
  getDigitVoteResult,
  type DigitVoteResult,
} from '@/actions/lucky-lakh-vote';
import {
  DIGIT_VOTE_POLL_MS,
  getDigitVotePhase,
  msUntilNextPhase,
  normalizeTally,
  type DigitTallyRow,
  type DigitVotePhase,
} from '@/lib/campaigns/digit-vote';
import { createClient } from '@/lib/supabase/client';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';

export interface DigitVoteState {
  /** Null until the first server response, so nothing renders on a wrong clock. */
  phase: DigitVotePhase | null;
  /** Milliseconds to the next phase change; null once closed. */
  msLeft: number | null;
  tally: DigitTallyRow[];
  totalVotes: number;
  /** Re-read the tally now - e.g. right after this visitor votes. */
  refreshTally: () => void;
}

/**
 * Drives the vote page: a one-second clock (corrected to the server's), the
 * phase it implies, and the live tally.
 *
 * The tally is polled straight from Supabase with the anon key via
 * lucky_lakh_digit_vote_tally(), which returns counts only - so hundreds of
 * open tabs cost no Vercel function invocations. Polling pauses while the tab
 * is hidden. Nothing is fetched after voting closes: the final number is
 * announced on WhatsApp, not on the page.
 */
export function useDigitVote(): DigitVoteState {
  const supabase = useMemo(() => createClient(), []);
  const offsetRef = useRef(0);
  const [now, setNow] = useState<number | null>(null);
  const [tally, setTally] = useState<DigitTallyRow[]>(() =>
    normalizeTally(null)
  );

  const applyResult = useCallback((result: DigitVoteResult) => {
    offsetRef.current = result.serverNow - Date.now();
    setNow(result.serverNow);
    setTally(result.tally);
  }, []);

  // Initial load: phase, tally and clock offset in one round trip.
  useEffect(() => {
    getDigitVoteResult()
      .then(applyResult)
      .catch(() => setNow(Date.now()));
  }, [applyResult]);

  // One-second clock on server time.
  useEffect(() => {
    const id = setInterval(() => setNow(Date.now() + offsetRef.current), 1000);
    return () => clearInterval(id);
  }, []);

  const phase = now === null ? null : getDigitVotePhase(now);

  const refreshTally = useCallback(async () => {
    const { data, error } = await supabase.rpc('lucky_lakh_digit_vote_tally');
    if (!error) setTally(normalizeTally(data));
  }, [supabase]);

  // Live tally while voting is open and the tab is visible.
  useEffect(() => {
    if (phase !== 'open') return;
    const tick = () => {
      if (document.visibilityState === 'visible') void refreshTally();
    };
    const id = setInterval(tick, DIGIT_VOTE_POLL_MS);
    document.addEventListener('visibilitychange', tick);
    return () => {
      clearInterval(id);
      document.removeEventListener('visibilitychange', tick);
    };
  }, [phase, refreshTally]);

  return {
    phase,
    msLeft: now === null ? null : msUntilNextPhase(now),
    tally,
    totalVotes: tally.reduce((sum, row) => sum + row.votes, 0),
    refreshTally,
  };
}
