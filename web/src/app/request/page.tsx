import { redirect } from 'next/navigation'

// Old address for "request an item". The form now opens in a modal on the
// requests board, so anyone arriving here is sent there.
export default function RequestPage() {
  redirect('/requests')
}
