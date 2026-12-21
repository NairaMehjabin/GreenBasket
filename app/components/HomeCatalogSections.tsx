'use client';

import React, { useEffect, useState } from 'react';
import Link from 'next/link';
import GroceryCard from './GroceryCard';
import type { Product } from '@/types/product';

interface HomeCatalogSectionsProps {
  onAddToCart?: (product: Product) => void;
}

function SkeletonGrid({ count = 3 }: { count?: number }) {
  return (
    <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
      {Array.from({ length: count }).map((_, i) => (
        <div
          key={i}
          className="h-[360px] animate-pulse rounded-[2.4rem] border-2 border-[#394d22]/20 bg-[#f4efe0] p-4"
        />
      ))}
    </div>
  );
}

export default function HomeCatalogSections({ onAddToCart }: HomeCatalogSectionsProps) {
  const [featured, setFeatured] = useState<Product[]>([]);
  const [offers, setOffers] = useState<Product[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    const baseUrl = process.env.NEXT_PUBLIC_API_URL;
    if (!baseUrl) {
      setError('NEXT_PUBLIC_API_URL is not configured.');
      setLoading(false);
      return;
    }

    let cancelled = false;

    async function loadCatalog() {
      try {
        setLoading(true);
        setError(null);

        const [featuredRes, offersRes] = await Promise.all([
          fetch(`${baseUrl}/api/products?featured=true&limit=6`),
          fetch(`${baseUrl}/api/products?discounted=true&limit=6`),
        ]);

        if (!featuredRes.ok || !offersRes.ok) {
          throw new Error('Could not load products from GreenBasket API.');
        }

        const [featuredData, offersData] = await Promise.all([
          featuredRes.json(),
          offersRes.json(),
        ]);

        if (!cancelled) {
          setFeatured(featuredData.products ?? []);
          setOffers(offersData.products ?? []);
        }
      } catch (err) {
        if (!cancelled) {
          setError(err instanceof Error ? err.message : 'Failed to fetch groceries.');
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    }

    loadCatalog();
    return () => {
      cancelled = true;
    };
  }, []);

  const firstFeaturedHref = featured[0] ? `/products/${featured[0]._id}` : '/';
  const firstOfferHref = offers[0] ? `/products/${offers[0]._id}` : '/';

  return (
    <div className="mx-auto max-w-6xl space-y-20 px-4 py-12 sm:px-6">
      {/* Featured Products */}
      <section aria-labelledby="featured-heading">
        <div className="mb-8 border-b-2 border-[#394d22] pb-3">
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#de5b2d] uppercase">
            Fresh Crate Selection
          </p>
          <h2
            id="featured-heading"
            className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
          >
            Featured Products
          </h2>
        </div>

        {loading ? (
          <SkeletonGrid count={6} />
        ) : error ? (
          <div className="rounded-3xl border-2 border-[#de5b2d] bg-[#FFFDF5] p-6 font-mono text-sm text-[#de5b2d]">
            {error}
          </div>
        ) : featured.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#FFFDF5] p-8 text-center font-mono text-sm text-[#556B2F]">
            No featured groceries available right now.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {featured.map((product, idx) => (
                <GroceryCard
                  key={product._id}
                  product={product}
                  index={idx}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center">
              <span aria-hidden="true" className="h-4 w-[2px] bg-[#394d22]" />
              <Link
                href={firstFeaturedHref}
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
                className="group inline-flex items-center gap-2.5 bg-[#556B2F] px-8 py-3 font-mono text-xs font-bold tracking-[0.18em] text-[#FFFDF5] uppercase transition-all duration-200 hover:-rotate-1 hover:bg-[#de5b2d]"
              >
                <span>Shop All Groceries</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </>
        )}
      </section>

      {/* Special Offers */}
      <section aria-labelledby="offers-heading">
        <div className="mb-8 border-b-2 border-[#de5b2d] pb-3">
          <p className="font-mono text-xs font-bold tracking-[0.22em] text-[#4f772d] uppercase">
            Marked Down Today
          </p>
          <h2
            id="offers-heading"
            className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
          >
            Special Offers
          </h2>
        </div>

        {loading ? (
          <SkeletonGrid count={3} />
        ) : error ? null : offers.length === 0 ? (
          <div className="rounded-3xl border-2 border-dashed border-[#394d22]/40 bg-[#FFFDF5] p-8 text-center font-mono text-sm text-[#556B2F]">
            No active discounts right now.
          </div>
        ) : (
          <>
            <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
              {offers.map((product, idx) => (
                <GroceryCard
                  key={product._id}
                  product={product}
                  index={idx}
                  onAddToCart={onAddToCart}
                />
              ))}
            </div>

            <div className="mt-10 flex flex-col items-center">
              <span aria-hidden="true" className="h-4 w-[2px] bg-[#394d22]" />
              <Link
                href={firstOfferHref}
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
                className="group inline-flex items-center gap-2.5 bg-[#de5b2d] px-8 py-3 font-mono text-xs font-bold tracking-[0.18em] text-[#FFFDF5] uppercase transition-all duration-200 hover:rotate-1 hover:bg-[#556B2F]"
              >
                <span>Shop Now</span>
                <span
                  aria-hidden="true"
                  className="transition-transform duration-200 group-hover:translate-x-1"
                >
                  →
                </span>
              </Link>
            </div>
          </>
        )}
      </section>
    </div>
  );
}