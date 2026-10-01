export interface StoreHomeHeaderProps {
  firstName: string;
  /** The store's @handle without the "@"; the store name shows when there is none. */
  handle: string | null;
  storeName: string;
  avatarUrl: string | null;
  hasUnreadNotifications: boolean;
  onPressNotifications: () => void;
}
