// ============================================================
// Mobile payment return bridge
// ============================================================
// Terminal URL for the app's eSewa flow. The Expo app's in-app WebView watches
// for "/payment/app-return", reads the status/orderId/reason from the query, and
// closes the payment modal - so this page barely renders. We keep it minimal and
// self-contained (no app chrome) and show a brief "returning" state in case it
// flashes on screen.

import type { Metadata } from 'next';

export const dynamic = 'force-dynamic';

export const metadata: Metadata = {
  title: 'Returning to the app',
  robots: { index: false, follow: false },
};

export default function PaymentAppReturnPage() {
  return (
    <html lang="en">
      <head>
        <meta name="viewport" content="width=device-width, initial-scale=1" />
        <title>Returning to app…</title>
      </head>
      <body
        style={{
          margin: 0,
          minHeight: '100vh',
          display: 'flex',
          flexDirection: 'column',
          alignItems: 'center',
          justifyContent: 'center',
          fontFamily:
            'system-ui, -apple-system, "Segoe UI", Roboto, sans-serif',
          background: '#FFFFFF',
          color: '#3B3030',
        }}
      >
        <div
          style={{
            width: 44,
            height: 44,
            border: '4px solid #E6F4E1',
            borderTopColor: '#60BB46',
            borderRadius: '50%',
            animation: 'spin 0.9s linear infinite',
          }}
        />
        <p style={{ marginTop: 16, fontSize: 16, fontWeight: 600 }}>
          Returning to the app…
        </p>
        <style>{`@keyframes spin { to { transform: rotate(360deg); } }`}</style>
      </body>
    </html>
  );
}
