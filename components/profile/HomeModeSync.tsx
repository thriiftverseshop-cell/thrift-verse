import { hydrateHomeMode } from '@/store';
import { useAppDispatch, useAppSelector } from '@/store/hooks';
import { useEffect } from 'react';

// Renders nothing — loads the signed-in account's own Buyer/Seller view
// whenever the account changes (launch, sign-in, sign-out), so a store owner
// never inherits the view another account picked on this device.
export function HomeModeSync() {
  const dispatch = useAppDispatch();
  const userId = useAppSelector((state) => state.auth.user?.id ?? null);

  useEffect(() => {
    dispatch(hydrateHomeMode(userId));
  }, [userId, dispatch]);

  return null;
}
