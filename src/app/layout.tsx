import type { Metadata, Viewport } from 'next';
import './globals.css';

export const metadata: Metadata = {
  title: 'KCUT STUDIO PRO — 100% Offline Mobile Edition',
  description: 'สตูดิโอตัดต่อคลิปสั้น 9:16 และป้ายยา Shopee/TikTok ใช้งานบนมือถือได้ 100%',
  manifest: './manifest.json',
  icons: {
    icon: './icon-192.svg',
    apple: './icon-192.svg',
  },
  appleWebApp: {
    capable: true,
    statusBarStyle: 'black-translucent',
    title: 'KCUT PRO',
  },
};

export const viewport: Viewport = {
  width: 'device-width',
  initialScale: 1,
  maximumScale: 1,
  userScalable: false,
  viewportFit: 'cover',
  themeColor: '#09090b',
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="th">
      <head>
        <link rel="preconnect" href="https://fonts.googleapis.com" />
        <link rel="preconnect" href="https://fonts.gstatic.com" crossOrigin="anonymous" />
        <link
          href="https://fonts.googleapis.com/css2?family=Kanit:wght@500;700;900&family=Noto+Sans+Thai:wght@500;700;900&display=swap"
          rel="stylesheet"
        />
      </head>
      <body className="font-sans bg-zinc-950 text-white antialiased min-h-screen">
        <div className="max-w-[480px] mx-auto min-h-screen bg-zinc-950 text-white relative flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
