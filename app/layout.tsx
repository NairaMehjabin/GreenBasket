import type { Metadata } from 'next';
import localFont from 'next/font/local';
import './globals.css';
import GreenBasketNavbar from './components/GreenBasketNavbar';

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
      <body className="min-h-screen bg-[#FFFDF5] text-[#2a3518] antialiased">
        <GreenBasketNavbar />
        <main>{children}</main>
      </body>
    </html>
  );
}