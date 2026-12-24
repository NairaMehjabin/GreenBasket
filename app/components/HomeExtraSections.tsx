'use client';

import React, { useState } from 'react';
import Link from 'next/link';
import { AnimatePresence, motion } from 'framer-motion';
import {
  ArrowRight,
  Clock,
  Flame,
  Leaf,
  ShieldCheck,
  Sparkles,
  Tag,
  Truck,
} from 'lucide-react';

interface PromiseCard {
  id: string;
  badge: string;
  title: string;
  tagline: string;
  detail: string;
  seal: string;
  tint: string;
  icon: React.ComponentType<{ className?: string }>;
}

const PROMISES: PromiseCard[] = [
  {
    id: 'fresh',
    badge: 'Field-Picked',
    title: 'Fresh and Quality Products',
    tagline: 'Crates that still smell like morning.',
    detail: 'Partner stalls log live stock before dispatch—no wilted leftovers hiding at the bottom.',
    seal: 'Dew Check ✓',
    tint: 'from-[#eef3e2]/80 via-[#FFFDF5]/70 to-[#dce8c8]/60',
    icon: Leaf,
  },
  {
    id: 'price',
    badge: 'Fair Bazaar',
    title: 'Affordable Prices',
    tagline: 'Honest rates, zero math traps.',
    detail: 'Compare regular vs. markdown prices at a glance with clear per-unit tags.',
    seal: 'No Markup',
    tint: 'from-[#fff1ea]/85 via-[#FFFDF5]/70 to-[#fad8c8]/55',
    icon: Tag,
  },
  {
    id: 'speed',
    badge: 'Quick Run',
    title: 'Fast Home Delivery',
    tagline: 'From stall to doorstep without drama.',
    detail: 'Store managers pack your exact basket and move statuses live while your rider rolls.',
    seal: 'Live Track',
    tint: 'from-[#f4f1de]/85 via-[#FFFDF5]/70 to-[#e3e8cf]/65',
    icon: Truck,
  },
  {
    id: 'pay',
    badge: 'Sealed Vault',
    title: 'Secure Payment System',
    tagline: 'Lock the total, keep the receipt.',
    detail: 'Stripe, SSLCommerz, or Cash on Delivery with transaction IDs stored cleanly.',
    seal: 'Verified',
    tint: 'from-[#e9efe6]/85 via-[#FFFDF5]/70 to-[#f7e6dc]/60',
    icon: ShieldCheck,
  },
];

const STATIONS = [
  {
    step: '01',
    name: 'Forage',
    caption: 'Browse stores & ask Sokhina',
    note: 'Filter categories, check real stock, or swap out-of-stock picks before your cart fills.',
    meter: '25%',
  },
  {
    step: '02',
    name: 'Weigh',
    caption: 'Units in kg, g, L & packs',
    note: 'Adjust quantities with live subtotal & discount math so nothing surprises you at checkout.',
    meter: '50%',
  },
  {
    step: '03',
    name: 'Settle',
    caption: 'Address + gateway callback',
    note: 'Confirm delivery details and pay via Stripe, SSLCommerz, or Cash on Delivery.',
    meter: '75%',
  },
  {
    step: '04',
    name: 'Arrive',
    caption: 'Manager packs → doorstep',
    note: 'Track every stage from pending to delivered in My Orders without refreshing blind.',
    meter: '100%',
  },
];

const MOODS = [
  {
    id: 'khichuri',
    label: '🌧️ Rainy Khichuri',
    picks: ['Gobindobhog Rice', 'Moong Dal', 'Mustard Oil', 'Green Chilies'],
    tip: '1:1 rice-to-dal for soft comfort; finish with a raw mustard-oil drizzle.',
    query: 'rice',
  },
  {
    id: 'chai',
    label: '🫖 Evening Chai',
    picks: ['Tea Leaves', 'Fresh Milk', 'Cardamom', 'Rusks'],
    tip: 'Simmer spices first, then add milk so the aroma stays bright.',
    query: 'milk',
  },
  {
    id: 'salad',
    label: '🍒 Crisp Bowl',
    picks: ['Cherries', 'Baby Spinach', 'Pears', 'Lemon'],
    tip: 'Rinse leafy greens in cold water and dress right before serving.',
    query: 'fruit',
  },
  {
    id: 'feast',
    label: '✨ Sunday Table',
    picks: ['Whole Spices', 'Onions', 'Tomatoes', 'Yogurt'],
    tip: 'Toast whole spices dry for 30 seconds before building your gravy base.',
    query: 'spices',
  },
];

export default function HomeExtraSections() {
  const [activePromise, setActivePromise] = useState<string>('fresh');
  const [activeStation, setActiveStation] = useState<number>(0);
  const [activeMood, setActiveMood] = useState<string>('khichuri');

  const currentStation = STATIONS[activeStation];
  const currentMood = MOODS.find((m) => m.id === activeMood) ?? MOODS[0];

  return (
    <div className="relative z-10 space-y-24 overflow-x-clip py-14">
      {/* 1. MANDATORY: Why Choose GreenBasket? — Frosted Folk-Glass Stamp Deck */}
      <section aria-labelledby="why-greenbasket-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-8 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#394d22] pb-3">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#de5b2d] uppercase">
              Folk-Glass Guarantee
            </p>
            <h2
              id="why-greenbasket-heading"
              className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
            >
              Why Choose GreenBasket?
            </h2>
          </div>
          <span className="rounded-full border border-[#394d22]/25 bg-[#FFFDF5]/70 px-3.5 py-1 font-mono text-[11px] font-bold text-[#556B2F] backdrop-blur-md">
            Tap a stamp to inspect
          </span>
        </div>

        <div className="grid grid-cols-1 gap-5 sm:grid-cols-2 lg:grid-cols-4">
          {PROMISES.map((item) => {
            const Icon = item.icon;
            const selected = activePromise === item.id;
            return (
              <motion.button
                key={item.id}
                type="button"
                onClick={() => setActivePromise(item.id)}
                whileHover={{ y: -5, rotate: selected ? 0 : -0.8 }}
                whileTap={{ scale: 0.98 }}
                className={`relative flex h-full cursor-pointer flex-col justify-between rounded-[1.85rem] border bg-gradient-to-br p-5 text-left backdrop-blur-md transition-all ${
                  item.tint
                } ${
                  selected
                    ? 'border-[#de5b2d] ring-2 ring-[#de5b2d]/30 shadow-[0_14px_30px_-14px_rgba(57,77,34,0.45)]'
                    : 'border-[#394d22]/25 shadow-[0_10px_24px_-18px_rgba(57,77,34,0.35)] hover:border-[#556B2F]/60'
                }`}
              >
                <div>
                  <div className="mb-4 flex items-center justify-between gap-2">
                    <span className="rounded-full border border-[#394d22]/20 bg-[#FFFDF5]/75 px-2.5 py-0.5 font-mono text-[10px] font-black tracking-wider text-[#394d22] uppercase">
                      {item.badge}
                    </span>
                    <div className="flex h-9 w-9 items-center justify-center rounded-2xl border border-[#394d22]/20 bg-[#FFFDF5]/80 text-[#de5b2d]">
                      <Icon className="h-4 w-4" />
                    </div>
                  </div>

                  <h3 className="text-lg leading-snug font-black text-[#2b2a16]">
                    {item.title}
                  </h3>
                  <p className="mt-1.5 text-xs font-semibold text-[#556B2F]">
                    {item.tagline}
                  </p>

                  <AnimatePresence mode="wait">
                    <motion.p
                      key={selected ? 'open' : 'closed'}
                      initial={{ opacity: 0, y: 4 }}
                      animate={{ opacity: 1, y: 0 }}
                      exit={{ opacity: 0, y: -4 }}
                      transition={{ duration: 0.18 }}
                      className="mt-3 text-xs leading-relaxed text-[#394d22]/90"
                    >
                      {selected ? item.detail : 'Tap to read the shelf rule & dispatch note.'}
                    </motion.p>
                  </AnimatePresence>
                </div>

                <div className="mt-5 flex items-center justify-between border-t border-dashed border-[#394d22]/20 pt-3 font-mono text-[10px] font-black tracking-widest text-[#2b2a16]/75 uppercase">
                  <span>{item.seal}</span>
                  {selected && (
                    <motion.span
                      layoutId="stamp-dot"
                      className="h-2 w-2 rounded-full bg-[#de5b2d]"
                    />
                  )}
                </div>
              </motion.button>
            );
          })}
        </div>
      </section>

      {/* 2. EXTRA SECTION A: Interactive Dispatch Loom */}
      <section aria-labelledby="loom-heading" className="relative w-full py-4">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute -top-10 left-1/2 h-56 w-[min(92vw,920px)] -translate-x-1/2 rounded-full bg-[radial-gradient(circle,rgba(85,107,47,0.16)_0%,rgba(222,91,45,0.1)_48%,transparent_72%)] blur-2xl"
        />

        <div className="relative mx-auto max-w-6xl px-4 sm:px-6">
          <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#556B2F] pb-3">
            <div>
              <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#556B2F] uppercase">
                Route Loom
              </p>
              <h2
                id="loom-heading"
                className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
              >
                How Your Basket Travels
              </h2>
            </div>
            <div className="flex items-center gap-2 font-mono text-xs font-bold text-[#394d22]">
              <Clock className="h-4 w-4 text-[#de5b2d]" />
              <span>Progress: {currentStation.meter}</span>
            </div>
          </div>

          {/* Interactive Vine Track */}
          <div className="relative mb-6 grid grid-cols-2 gap-3 sm:grid-cols-4">
            {STATIONS.map((st, idx) => {
              const isActive = idx === activeStation;
              return (
                <button
                  key={st.step}
                  type="button"
                  onClick={() => setActiveStation(idx)}
                  className={`relative cursor-pointer overflow-hidden rounded-2xl border px-4 py-3 text-left backdrop-blur-md transition ${
                    isActive
                      ? 'border-[#394d22] bg-[#FFFDF5]/90 text-[#2b2a16] shadow-[0_8px_20px_-12px_rgba(57,77,34,0.5)]'
                      : 'border-[#394d22]/20 bg-[#eef3e2]/45 text-[#46532c] hover:bg-[#FFFDF5]/70'
                  }`}
                >
                  {isActive && (
                    <motion.div
                      layoutId="loom-pill"
                      className="absolute inset-x-0 bottom-0 h-1 bg-gradient-to-r from-[#556B2F] via-[#de5b2d] to-[#556B2F]"
                    />
                  )}
                  <span className="font-mono text-[10px] font-black text-[#de5b2d]">
                    {st.step}
                  </span>
                  <p className="text-sm font-black">{st.name}</p>
                  <p className="truncate text-[11px] opacity-80">{st.caption}</p>
                </button>
              );
            })}
          </div>

          <AnimatePresence mode="wait">
            <motion.div
              key={currentStation.step}
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -10 }}
              transition={{ duration: 0.22 }}
              className="flex flex-col justify-between gap-5 rounded-[2rem] border border-[#394d22]/25 bg-[#FFFDF5]/72 p-6 backdrop-blur-xl sm:flex-row sm:items-center"
            >
              <div className="max-w-2xl">
                <div className="mb-1.5 inline-flex items-center gap-2 font-mono text-[11px] font-black tracking-widest text-[#de5b2d] uppercase">
                  <Sparkles className="h-3.5 w-3.5" />
                  <span>
                    Station {currentStation.step} · {currentStation.name}
                  </span>
                </div>
                <p className="text-base leading-relaxed font-medium text-[#2b2a16]">
                  {currentStation.note}
                </p>
              </div>

              <Link
                href="/shop"
                style={{
                  clipPath: 'polygon(10% 0%, 90% 0%, 100% 50%, 90% 100%, 10% 100%, 0% 50%)',
                }}
                className="group inline-flex shrink-0 items-center gap-2 bg-[#556B2F] px-7 py-3 font-mono text-xs font-bold tracking-[0.18em] text-[#FFFDF5] uppercase transition hover:-rotate-1 hover:bg-[#de5b2d]"
              >
                <span>Shop Now</span>
                <ArrowRight className="h-3.5 w-3.5 transition-transform group-hover:translate-x-1" />
              </Link>
            </motion.div>
          </AnimatePresence>
        </div>
      </section>

      {/* 3. EXTRA SECTION B: Kitchen Mood Mixer (Playable Pantry Pairing) */}
      <section aria-labelledby="mixer-heading" className="mx-auto max-w-6xl px-4 sm:px-6">
        <div className="mb-7 flex flex-wrap items-end justify-between gap-4 border-b-2 border-[#de5b2d] pb-3">
          <div>
            <p className="font-mono text-xs font-bold tracking-[0.24em] text-[#de5b2d] uppercase">
              Pantry Alchemy
            </p>
            <h2
              id="mixer-heading"
              className="text-3xl font-black tracking-tight text-[#2b2a16] sm:text-4xl"
            >
              What&apos;s Cooking Tonight?
            </h2>
          </div>
          <div className="flex flex-wrap gap-2">
            {MOODS.map((mood) => {
              const active = mood.id === activeMood;
              return (
                <button
                  key={mood.id}
                  type="button"
                  onClick={() => setActiveMood(mood.id)}
                  className={`cursor-pointer rounded-full border px-3.5 py-1.5 font-mono text-xs font-bold transition ${
                    active
                      ? 'border-[#394d22] bg-[#de5b2d] text-[#FFFDF5] shadow-[0_6px_16px_-8px_rgba(222,91,45,0.8)]'
                      : 'border-[#394d22]/25 bg-[#eef3e2]/65 text-[#2b2a16] backdrop-blur-md hover:bg-[#FFFDF5]'
                  }`}
                >
                  {mood.label}
                </button>
              );
            })}
          </div>
        </div>

        <AnimatePresence mode="wait">
          <motion.div
            key={currentMood.id}
            initial={{ opacity: 0, scale: 0.985 }}
            animate={{ opacity: 1, scale: 1 }}
            exit={{ opacity: 0, scale: 0.985 }}
            transition={{ duration: 0.2 }}
            className="rounded-[2.1rem] border border-[#394d22]/25 bg-gradient-to-br from-[#fff5ef]/80 via-[#FFFDF5]/70 to-[#eef3e2]/75 p-6 backdrop-blur-xl sm:p-7"
          >
            <div className="flex flex-wrap items-center justify-between gap-4">
              <div className="flex items-center gap-2.5">
                <Flame className="h-5 w-5 text-[#de5b2d]" />
                <h3 className="text-xl font-black text-[#2b2a16]">{currentMood.label}</h3>
              </div>
              <Link
                href={`/shop?search=${encodeURIComponent(currentMood.query)}`}
                className="inline-flex items-center gap-1.5 rounded-full border border-[#394d22]/30 bg-[#FFFDF5]/85 px-4 py-1.5 font-mono text-xs font-black text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
              >
                <span>Find Matching Items</span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </div>

            <div className="mt-5 flex flex-wrap gap-2.5">
              {currentMood.picks.map((pick) => (
                <span
                  key={pick}
                  className="rounded-2xl border border-[#394d22]/20 bg-[#FFFDF5]/80 px-3.5 py-2 text-xs font-bold text-[#2b2a16] shadow-xs"
                >
                  ✦ {pick}
                </span>
              ))}
            </div>

            <p className="mt-4 border-t border-dashed border-[#394d22]/20 pt-3.5 font-mono text-xs text-[#46532c]">
              Note: {currentMood.tip}
            </p>
          </motion.div>
        </AnimatePresence>
      </section>
    </div>
  );
}