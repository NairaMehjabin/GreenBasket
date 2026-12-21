'use client';

import Link from 'next/link';
import HomeCatalogSections from '../components/HomeCatalogSections';

export default function ShopPage() {
  return (
    <main className="min-h-screen bg-[#FFFDF5] pt-32 pb-20 text-[#2b2a16]">
      <div className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-4 flex items-center justify-between">
          <h1 className="text-3xl font-black">GreenBasket Shop</h1>
          <Link href="/" className="font-mono text-xs font-bold text-[#556B2F] underline">
            Home
          </Link>
        </div>
      </div>
      <HomeCatalogSections />
    </main>
  );
}