import type { Metadata } from 'next'
import './globals.css'
import { SITE_NAME, SITE_DESCRIPTION } from '@/lib/constants'
import AnalyticsConsent from '@/components/analytics/AnalyticsConsent'

const socialImage = {
  url: '/illustrations/wedly-reception.png',
  width: 1024,
  height: 936,
  alt: 'Couple dancing at their wedding reception',
}

export const metadata: Metadata = {
  title: {
    default: `${SITE_NAME} — Love. Plan. Celebrate.`,
    template: `%s | ${SITE_NAME}`,
  },
  description: SITE_DESCRIPTION,
  metadataBase: new URL('https://www.planwedly.com'),
  icons: {
    icon: [{ url: '/brand/planwedly-logo.png', type: 'image/png', sizes: '120x120' }],
    shortcut: '/brand/planwedly-logo.png',
    apple: '/brand/planwedly-logo.png',
  },
  openGraph: {
    siteName: SITE_NAME,
    type: 'website',
    images: [socialImage],
  },
  twitter: {
    card: 'summary_large_image',
    images: [socialImage],
  },
}

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode
}>) {
  return (
    <html
      lang="en"
      className="h-full antialiased"
    >
      <head>
        {/* Google-hosted stylesheet avoids an intermittent Next.js build-time
            font fetch failure. CSS keeps local fallback families when offline. */}
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          rel="stylesheet"
          href="https://fonts.googleapis.com/css2?family=Cormorant+Garamond:ital,wght@0,300;0,400;0,600;1,300;1,400;1,600&family=Inter:wght@400;500;600;700&family=Playfair+Display:wght@400;500;600;700&display=swap"
        />
      </head>
      <body className="min-h-full flex flex-col">{children}<AnalyticsConsent /></body>
    </html>
  )
}
