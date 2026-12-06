import { CLARITY_PROJECT_ID } from '@/lib/constants/clarity'
import Script from 'next/script'

/**
 * Microsoft Clarity (heatmaps + session recordings) for the website.
 *
 * Unlike the Meta Pixel, nothing has to be re-fired on route changes: Clarity
 * watches the History API itself, so every App Router navigation is recorded
 * as a new page in the same session.
 */
export default function Clarity() {
  // Production builds only, so `next dev` sessions stay out of the recordings.
  if (process.env.NODE_ENV !== 'production') return null

  return (
    <Script id="microsoft-clarity" strategy="afterInteractive">
      {`
(function(c,l,a,r,i,t,y){
c[a]=c[a]||function(){(c[a].q=c[a].q||[]).push(arguments)};
t=l.createElement(r);t.async=1;t.src="https://www.clarity.ms/tag/"+i;
y=l.getElementsByTagName(r)[0];y.parentNode.insertBefore(t,y);
})(window, document, "clarity", "script", "${CLARITY_PROJECT_ID}");
      `}
    </Script>
  )
}
