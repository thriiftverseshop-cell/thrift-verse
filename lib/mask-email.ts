/**
 * `rima@gmail.com` → `ri•••••@gmail.com`.
 *
 * Enough of the address to recognise as your own, without printing it in full
 * on a verification screen someone may be holding up in public. Addresses with
 * a very short local part are left alone — there is nothing to hide.
 */
export function maskEmail(address: string): string {
  const [user, domain] = address.split("@");
  if (!domain || user.length <= 2) return address;
  return `${user.slice(0, 2)}${"•".repeat(Math.min(6, user.length - 2))}@${domain}`;
}
