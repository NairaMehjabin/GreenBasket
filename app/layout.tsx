import type { Metadata } from 'next';
import { Suspense } from 'react';
import localFont from 'next/font/local';
import { Toaster } from 'react-hot-toast';
import './globals.css';
import GreenBasketNavbar from './components/GreenBasketNavbar';
import GreenBasketFooter from './components/GreenBasketFooter';
import GreenBasketCartShell from './components/GreenBasketCartShell';

const zawijasyFont = localFont({
  src: './fonts/zawijasy.otf',
  variable: '--font-zawijasy',
  display: 'swap',
});

export const metadata: Metadata = {
  title: 'GreenBasket',
  description: 'Fresh groceries from local stores.',
};

export default function RootLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  return (
    <html lang="en" className={zawijasyFont.variable}>
      <body className="flex min-h-screen flex-col bg-[#FFFDF5] text-[#2a3518] antialiased">
        <Suspense fallback={<div className="h-24 w-full bg-[#FFFDF5]" />}>
          <GreenBasketNavbar />
        </Suspense>
        <main className="flex-1">{children}</main>
        <Suspense fallback={<div className="h-48 w-full bg-[#eef3e2]" />}>
          <GreenBasketFooter />
        </Suspense>
        <GreenBasketCartShell />
        <Toaster position="bottom-left" />
      </body>
    </html>
  );
}