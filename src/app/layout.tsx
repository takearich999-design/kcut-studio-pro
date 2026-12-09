import type { Metadata, Viewport } from 'next';
import { Kanit, Noto_Sans_Thai } from 'next/font/google';
import './globals.css';

const kanit = Kanit({
  subsets: ['thai', 'latin'],
  weight: ['500', '700', '900'],
  variable: '--font-kanit',
  display: 'swap',
});

const notoThai = Noto_Sans_Thai({
  subsets: ['thai', 'latin'],
  weight: ['500', '700', '900'],
  variable: '--font-noto-thai',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'KCUT STUDIO PRO — 100% Offline Android Edition',
  description: 'สตูดิโอตัดต่อคลิปสั้น 9:16 และป้ายยา Shopee 100% ออฟไลน์บนมือถือ Android',
  manifest: '/manifest.json',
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
    <html lang="th" className={`${kanit.variable} ${notoThai.variable}`}>
      <body className="font-sans bg-zinc-950 text-white antialiased min-h-screen">
        <div className="max-w-[480px] mx-auto min-h-screen bg-zinc-950 text-white relative flex flex-col">
          {children}
        </div>
      </body>
    </html>
  );
}
