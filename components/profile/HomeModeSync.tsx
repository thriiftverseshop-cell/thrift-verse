import { useHomeModeDefault } from '@/hooks/useHomeModeDefault';
import { hydrateHomeMode } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';

// Renders nothing — resets the Buyer/Seller view whenever the account changes
// (launch, sign-in, sign-out), then sets it from the profile's seller_type
// (store → seller, everyone else → buyer) on every screen, not just Home.
export function HomeModeSync() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);

  useEffect(() => {
    dispatch(hydrateHomeMode(userId));
  }, [userId, dispatch]);

  useHomeModeDefault();

  return null;
}
