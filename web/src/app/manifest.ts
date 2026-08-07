import { SITE_DESCRIPTION } from '@/lib/seo/site'
import type { MetadataRoute } from 'next'

export default function manifest(): MetadataRoute.Manifest {
  return {
    name: 'Thriftverse - Online Thrift Store in Nepal',
    short_name: 'Thriftverse',
    description: SITE_DESCRIPTION,
    start_url: '/',
    scope: '/',
    display: 'standalone',
    background_color: '#FAF7F2',
    theme_color: '#3B2F2F',
    lang: 'en-NP',
    categories: ['shopping', 'lifestyle'],
    icons: [
      {
        src: '/images/fav-icon.png',
        sizes: '512x512',
        type: 'image/png',
        purpose: 'any',
      },
    ],
  }
}
