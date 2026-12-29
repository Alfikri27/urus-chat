import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'Urus Chat — Platform Omnichannel Chat & CRM',
  description:
    'Platform Omnichannel Chat & Sales CRM terpadu untuk WhatsApp, WhatsApp API, Instagram DM, Facebook Messenger, Telegram, Gmail, Linkchat, dan Webchat dengan AI Gemini.',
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
    statusBarStyle: 'default',
  },
};

export const viewport: Viewport = {
  themeColor: '#16A34A',
  width: 'device-width',
  initialScale: 1,
  interactiveWidget: 'resizes-content',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="id">
      <body className="min-h-screen bg-[#F3F4F6] text-[#111827] antialiased overflow-x-hidden">
        {children}
      </body>
    </html>
  );
}
