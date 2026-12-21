'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import { ArrowUp, Lock, LogOut, ShieldCheck, Sparkles, Store } from 'lucide-react';
import { authClient } from '../../lib/authClient.ts';
import type { NavbarUser, UserRole } from './GreenBasketNavbar';

interface GreenBasketFooterProps {
  user?: NavbarUser | null;
  onLogout?: () => void;
}

const API_BASE = process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000';

const ROLE_DASHBOARD_HREF: Record<UserRole, string> = {
  admin: '/dashboard/admin',
  manager: '/dashboard/manager',
  customer: '/dashboard/customer',
};

const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin Hub',
  manager: 'Store Desk',
  customer: 'My Dashboard',
};

function normalizeRole(role?: string): UserRole {
  const val = (role || '').toLowerCase();
  if (val === 'admin') return 'admin';
  if (val === 'manager' || val === 'store_manager' || val === 'vendor') return 'manager';
  return 'customer';
}

interface SnakyTomatoConfig {
  id: string;
  label: string;
  href: string;
  variant: 'tomato' | 'olive';
  phase: number;
  locked?: boolean;
}

function SnakyTomatoPill({
  cfg,
  index,
  onLockedClick,
}: {
  cfg: SnakyTomatoConfig;
  index: number;
  onLockedClick: (href: string) => void;
}) {
  const fill = cfg.variant === 'olive' ? '#556B2F' : '#de5b2d';

  const body = (
    <motion.div
      animate={{
        y: [0, -10, 4, -8, 0],
        x: [0, 7, -6, 8, 0],
        rotate: [-4, 5, -5, 4, -4],
      }}
      transition={{
        duration: 4.8 + index * 0.4,
        delay: cfg.phase,
        repeat: Infinity,
        ease: 'easeInOut',
      }}
      whileHover={{ scale: 1.07, y: -13 }}
      whileTap={{ scale: 0.95 }}
      className="group relative flex flex-col items-center select-none"
    >
      <div className="relative flex h-[48px] min-w-[104px] items-center justify-center px-3.5 sm:h-[52px] sm:min-w-[116px]">
        <svg
          viewBox="0 0 156 76"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_6px_12px_rgba(58,49,38,0.18)]"
        >
          <polygon
            points="48,3 64,17 78,4 92,18 109,5 99,23 78,19 57,23"
            fill="#394d22"
          />
          <polygon
            points="24,17 124,13 149,38 134,68 30,73 5,48"
            fill={fill}
            stroke="#FFFDF5"
            strokeWidth="2.2"
            className="transition-colors duration-200 group-hover:fill-[#394d22]"
          />
          <polygon
            points="28,22 64,20 45,47 16,42"
            fill="#FFFDF5"
            fillOpacity="0.16"
          />
        </svg>

        <span className="relative z-10 flex items-center gap-1.5 pt-1.5 font-mono text-[11px] font-black tracking-wider text-[#FFFDF5] uppercase">
          {cfg.locked && <Lock className="h-3 w-3 shrink-0" />}
          <span>{cfg.label}</span>
        </span>
      </div>
    </motion.div>
  );

  if (cfg.locked) {
    return (
      <button
        type="button"
        onClick={() => onLockedClick(cfg.href)}
        aria-label={`${cfg.label} (sign in required)`}
        className="cursor-pointer focus:outline-none"
      >
        {body}
      </button>
    );
  }

  return (
    <Link href={cfg.href} aria-label={cfg.label} className="focus:outline-none">
      {body}
    </Link>
  );
}

export default function GreenBasketFooter({
  user: propUser,
  onLogout,
}: GreenBasketFooterProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();

  const [fetchedUser, setFetchedUser] = useState<NavbarUser | null>(null);
  const [year, setYear] = useState<number>(2026);

  useEffect(() => {
    setYear(new Date().getFullYear());
  }, []);

  useEffect(() => {
    let active = true;

    async function loadUser() {
      try {
        const res = await fetch(`${API_BASE}/api/auth/me`, {
          cache: 'no-store',
          credentials: 'include',
        });
        if (!res.ok) {
          if (active) setFetchedUser(null);
          return;
        }
        const data = await res.json().catch(() => null);
        if (active && data?.user) {
          setFetchedUser({
            name: data.user.name || 'Member',
            email: data.user.email || '',
            role: normalizeRole(data.user.role),
            avatarUrl: data.user.photoUrl || data.user.image || undefined,
          });
        }
      } catch {
        if (active) setFetchedUser(null);
      }
    }

    loadUser();

    const onAuthChanged = () => loadUser();
    window.addEventListener('greenbasket-auth-changed', onAuthChanged);
    return () => {
      active = false;
      window.removeEventListener('greenbasket-auth-changed', onAuthChanged);
    };
  }, [pathname, sessionData?.user?.id]);

  const activeUser: NavbarUser | null =
    propUser !== undefined
      ? propUser
      : fetchedUser ??
        (sessionData?.user
          ? {
              name: sessionData.user.name || 'Member',
              email: sessionData.user.email || '',
              role: normalizeRole((sessionData.user as { role?: string }).role),
              avatarUrl: sessionData.user.image || undefined,
            }
          : null);

  const isAuthenticated = Boolean(activeUser);
  const dashboardHref = activeUser ? ROLE_DASHBOARD_HREF[activeUser.role] : '/dashboard/customer';

  const handleProtectedNav = (targetHref: string) => {
    router.push(`/sign-in?redirect=${encodeURIComponent(targetHref)}`);
  };

  const handleLogoutClick = async () => {
    if (onLogout) {
      onLogout();
      return;
    }
    try {
      await fetch(`${API_BASE}/api/auth/logout`, {
        method: 'POST',
        credentials: 'include',
      });
      await authClient.signOut();
    } catch {
      // Fallback to dedicated sign-out route
    } finally {
      setFetchedUser(null);
      window.dispatchEvent(new Event('greenbasket-auth-changed'));
      router.replace('/sign-out');
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const publicRoutes = useMemo(
    () => [
      { label: 'Home', href: '/' },
      { label: 'Shop All Groceries', href: '/shop' },
      ...(!isAuthenticated
        ? [
            { label: 'Sign In', href: '/sign-in' },
            { label: 'Create Account', href: '/sign-up' },
          ]
        : []),
    ],
    [isAuthenticated]
  );

  const privateRoutes = useMemo(
    () => [
      {
        label: activeUser ? ROLE_LABEL[activeUser.role] : 'Dashboard',
        href: dashboardHref,
      },
      {
        label: 'Profile Settings',
        href: `${dashboardHref}/profile`,
      },
    ],
    [activeUser, dashboardHref]
  );

  const snakyTomatoes: SnakyTomatoConfig[] = useMemo(() => {
    const items: SnakyTomatoConfig[] = [
      { id: 'home', label: 'Home', href: '/', variant: 'tomato', phase: 0 },
      { id: 'shop', label: 'Shop', href: '/shop', variant: 'olive', phase: 0.65 },
      {
        id: 'dash',
        label: isAuthenticated && activeUser ? ROLE_LABEL[activeUser.role] : 'Dashboard',
        href: dashboardHref,
        variant: 'tomato',
        phase: 1.3,
        locked: !isAuthenticated,
      },
    ];

    if (!isAuthenticated) {
      items.push(
        { id: 'signin', label: 'Sign In', href: '/sign-in', variant: 'olive', phase: 1.95 },
        { id: 'signup', label: 'Sign Up', href: '/sign-up', variant: 'tomato', phase: 2.6 }
      );
    } else {
      items.push({
        id: 'profile',
        label: 'Profile',
        href: `${dashboardHref}/profile`,
        variant: 'olive',
        phase: 1.95,
      });
    }

    return items;
  }, [activeUser, dashboardHref, isAuthenticated]);

  return (
    <footer className="relative mt-8 w-full overflow-visible bg-[#eef3e2] pt-10 pb-8 text-[#2b2a16] select-none">
      {/* Sealed Wavy Ridge (#FFFDF5 fills above the wave so no gap stays above it) */}
      <div className="pointer-events-none absolute top-0 left-0 h-[112px] w-full -translate-y-[108px] overflow-hidden bg-[#FFFDF5] leading-none">
        <motion.div
          animate={{ x: ['-2%', '2%', '-2%'] }}
          transition={{ duration: 9, repeat: Infinity, ease: 'easeInOut' }}
          className="h-full w-[112%] -ml-[6%]"
        >
          <svg
            viewBox="0 0 1200 120"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="block h-full w-full"
          >
            <rect x="0" y="0" width="1200" height="120" fill="#FFFDF5" />
            <path
              d="M0,36 C180,96 340,4 520,52 C700,100 880,10 1050,56 C1140,80 1175,38 1200,44 L1200,120 L0,120 Z"
              fill="#eef3e2"
            />
          </svg>
        </motion.div>
      </div>

      {/* Soft Decorative Accents */}
      <motion.div
        animate={{ y: [0, -6, 0], scale: [1, 1.05, 1] }}
        transition={{ duration: 4, repeat: Infinity, ease: 'easeInOut' }}
        className="pointer-events-none absolute -top-24 left-[12%] hidden h-8 w-8 rounded-full bg-[#556B2F]/15 sm:block"
      />
      <motion.div
        animate={{ y: [0, -10, 0], scale: [1, 0.95, 1] }}
        transition={{ duration: 5, repeat: Infinity, ease: 'easeInOut', delay: 1 }}
        className="pointer-events-none absolute -top-28 right-[15%] hidden h-12 w-12 rounded-full bg-[#de5b2d]/12 sm:block"
      />

      <div className="relative z-10 -mt-px mx-auto max-w-6xl px-4 sm:px-6">
        <div className="grid gap-10 border-b border-[#394d22]/15 pb-10 md:grid-cols-[1.35fr_1fr_1fr_1fr]">
          {/* Brand Column */}
          <div className="space-y-3">
            <div className="flex items-center gap-3">
              <img
                src="/assets/logo.png"
                alt="GreenBasket"
                className="h-11 w-11 rounded-full border-2 border-[#556B2F] bg-[#FFFDF5] p-1 object-contain"
              />
              <div>
                <p className="text-lg font-black tracking-tight text-[#2b2a16]">GreenBasket</p>
                <p className="font-mono text-[11px] font-bold tracking-wider text-[#556B2F] uppercase">
                  Neo-Vintage Crate Market
                </p>
              </div>
            </div>
            <p className="max-w-sm text-sm leading-relaxed text-[#2b2a16]/80">
              Farm-stand groceries, seasonal bakery loaves, and local store drops delivered with care.
            </p>
            <div className="inline-flex items-center gap-2 rounded-full border border-[#394d22]/25 bg-[#FFFDF5] px-3 py-1 font-mono text-[11px] font-semibold text-[#394d22]">
              <Sparkles className="h-3.5 w-3.5 text-[#de5b2d]" />
              <span>
                {isAuthenticated && activeUser
                  ? `Signed in · ${activeUser.name} (${ROLE_LABEL[activeUser.role]})`
                  : 'Guest Mode · Public Catalog'}
              </span>
            </div>
          </div>

          {/* Public Routes */}
          <div>
            <h3 className="mb-3 flex items-center gap-1.5 font-mono text-xs font-black tracking-[0.18em] text-[#394d22] uppercase">
              <Store className="h-3.5 w-3.5 text-[#556B2F]" />
              <span>Explore</span>
            </h3>
            <ul className="space-y-2 text-sm font-medium">
              {publicRoutes.map((item) => (
                <li key={item.href}>
                  <Link
                    href={item.href}
                    className="inline-flex items-center gap-1.5 text-[#2b2a16]/85 transition hover:text-[#de5b2d]"
                  >
                    <span>{item.label}</span>
                  </Link>
                </li>
              ))}
            </ul>
          </div>

          {/* Auth-Gated Private Routes */}
          <div>
            <h3 className="mb-3 flex items-center gap-1.5 font-mono text-xs font-black tracking-[0.18em] text-[#394d22] uppercase">
              {isAuthenticated ? (
                <ShieldCheck className="h-3.5 w-3.5 text-[#556B2F]" />
              ) : (
                <Lock className="h-3.5 w-3.5 text-[#de5b2d]" />
              )}
              <span>Member Area</span>
            </h3>
            <ul className="space-y-2 text-sm font-medium">
              {privateRoutes.map((item) =>
                isAuthenticated ? (
                  <li key={item.href}>
                    <Link
                      href={item.href}
                      className="inline-flex items-center gap-1.5 text-[#2b2a16]/85 transition hover:text-[#556B2F]"
                    >
                      <span>{item.label}</span>
                    </Link>
                  </li>
                ) : (
                  <li key={item.href}>
                    <button
                      type="button"
                      onClick={() => handleProtectedNav(item.href)}
                      className="inline-flex cursor-pointer items-center gap-1.5 text-[#2b2a16]/55 transition hover:text-[#de5b2d]"
                    >
                      <Lock className="h-3.5 w-3.5" />
                      <span>{item.label}</span>
                    </button>
                  </li>
                )
              )}
            </ul>
          </div>

          {/* Session Actions */}
          <div className="space-y-3">
            <h3 className="font-mono text-xs font-black tracking-[0.18em] text-[#394d22] uppercase">
              Session
            </h3>
            {isAuthenticated && activeUser ? (
              <div className="space-y-2.5 rounded-2xl border border-[#394d22]/20 bg-[#FFFDF5] p-3.5">
                <p className="truncate text-xs font-bold text-[#2b2a16]">
                  {activeUser.email || activeUser.name}
                </p>
                <button
                  type="button"
                  onClick={handleLogoutClick}
                  className="inline-flex w-full cursor-pointer items-center justify-center gap-1.5 rounded-full border border-[#9b2c2c]/30 bg-[#fef2f2] px-3 py-1.5 font-mono text-[11px] font-bold text-[#9b2c2c] uppercase transition hover:bg-[#9b2c2c] hover:text-[#FFFDF5]"
                >
                  <LogOut className="h-3.5 w-3.5" />
                  <span>Logout</span>
                </button>
              </div>
            ) : (
              <div className="flex flex-wrap gap-2">
                <Link
                  href="/sign-in"
                  className="rounded-full border-2 border-[#394d22] bg-[#FFFDF5] px-4 py-1.5 font-mono text-xs font-bold text-[#394d22] uppercase transition hover:bg-[#556B2F] hover:text-[#FFFDF5]"
                >
                  Sign In
                </Link>
                <Link
                  href="/sign-up"
                  className="rounded-full bg-[#de5b2d] px-4 py-1.5 font-mono text-xs font-bold text-[#FFFDF5] uppercase transition hover:bg-[#556B2F]"
                >
                  Sign Up
                </Link>
              </div>
            )}
          </div>
        </div>

        {/* Bottom Snaky Tomato Strip */}
        <div className="relative mt-8 rounded-[2rem] border-2 border-[#394d22]/20 bg-[#FFFDF5] px-4 pt-6 pb-4">
          <svg
            viewBox="0 0 1200 72"
            preserveAspectRatio="none"
            aria-hidden="true"
            className="pointer-events-none absolute inset-x-0 bottom-2 h-12 w-full opacity-45"
            fill="none"
          >
            <path
              d="M 0 36 Q 150 6, 300 36 T 600 36 T 900 36 T 1200 36"
              stroke="#556B2F"
              strokeWidth="2.5"
              strokeDasharray="6 6"
            />
          </svg>

          <div className="relative z-10 flex flex-wrap items-center justify-around gap-3">
            {snakyTomatoes.map((cfg, idx) => (
              <SnakyTomatoPill
                key={cfg.id}
                cfg={cfg}
                index={idx}
                onLockedClick={handleProtectedNav}
              />
            ))}
          </div>

          <div className="relative z-10 mt-6 flex flex-col items-center justify-between gap-3 border-t border-dashed border-[#394d22]/20 pt-3 font-mono text-[11px] text-[#556B2F] sm:flex-row">
            <span>© {year} GreenBasket. All rights reserved.</span>
            <div className="flex items-center gap-3">
              <span>
                {isAuthenticated
                  ? 'Private routes unlocked for your session.'
                  : 'Sign in to unlock Dashboard & Profile.'}
              </span>
              <motion.button
                type="button"
                onClick={scrollToTop}
                whileHover={{ scale: 1.05, y: -2 }}
                whileTap={{ scale: 0.95 }}
                className="group inline-flex cursor-pointer items-center gap-1 rounded-full bg-[#394d22] px-3 py-1 text-[10px] font-black text-[#FFFDF5] uppercase"
              >
                <span>Top</span>
                <ArrowUp className="h-3 w-3 stroke-[3] transition-transform group-hover:-translate-y-0.5" />
              </motion.button>
            </div>
          </div>
        </div>
      </div>
    </footer>
  );
}