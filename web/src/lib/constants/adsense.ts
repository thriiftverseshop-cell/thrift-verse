// Google AdSense publisher account. Public by design — it ships in the page
// source — so it lives here rather than in an env var.
//
// Also hardcoded in /public/ads.txt, which takes the bare 'pub-' form (no
// 'ca-' prefix). If this ID ever changes, update that file too or AdSense
// drops back to "Ads.txt status: Not found".
export const ADSENSE_CLIENT_ID = 'ca-pub-4964199562888515'

export const ADSENSE_SCRIPT_URL = `https://pagead2.googlesyndication.com/pagead/js/adsbygoogle.js?client=${ADSENSE_CLIENT_ID}`
