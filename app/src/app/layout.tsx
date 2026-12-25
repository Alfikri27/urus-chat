import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Urus Chat — Platform Omnichannel Chat & CRM',
  description:
    'Platform Omnichannel Chat & Sales CRM terpadu untuk WhatsApp, WhatsApp API, Instagram DM, Facebook Messenger, dan Webchat dengan AI Copilot Gemini.',
  manifest: '/manifest.json',
  icons: {
    icon: [
      { url: '/favicon.svg', type: 'image/svg+xml' },
      { url: '/icon-192.png', sizes: '192x192', type: 'image/png' },
    ],
    apple: [{ url: '/apple-touch-icon.png', sizes: '180x180', type: 'image/png' }],
  },
  appleWebApp: {
    capable: true,
    title: 'Urus Chat',
    statusBarStyle: 'black-translucent',
  },
};

export const viewport: Viewport = {
  themeColor: '#3E2723',
  width: 'device-width',
  initialScale: 1,
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-cream-50 text-cocoa-900 antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
