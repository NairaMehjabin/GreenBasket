'use client';

import React, { useEffect, useMemo, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { motion } from 'framer-motion';
import {
  ArrowUp,
  Lock,
  LogOut,
  ShieldCheck,
  Sparkles,
  Store,
} from 'lucide-react';
import { authClient } from '../../lib/authClient';
import type { NavbarUser, UserRole } from './GreenBasketNavbar';

interface GreenBasketFooterProps {
  user?: NavbarUser | null;
  onLogout?: () => Promise<void> | void;
}

const API_BASE = (process.env.NEXT_PUBLIC_API_URL || 'http://localhost:5000').replace(
  /\/+$/,
  ''
);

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

function getRoleProfileHref(role: UserRole, userId?: string): string {
  if (role === 'admin') return '/profile/admin';
  if (role === 'manager') {
    return userId ? `/profile/manager/${encodeURIComponent(userId)}` : '/dashboard/manager';
  }
  return '/profile/customer';
}

function normalizeRole(role?: string): UserRole {
  const val = (role || '').toLowerCase();
  if (val === 'admin') return 'admin';
  if (val === 'manager' || val === 'store_manager' || val === 'vendor') return 'manager';
  return 'customer';
}

function XBrandIcon({ className = 'h-3.5 w-3.5' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M18.244 2.25h3.308l-7.227 8.26 8.502 11.24H16.17l-5.214-6.817L4.99 21.75H1.68l7.73-8.835L1.254 2.25H8.08l4.713 6.231zm-1.161 17.52h1.833L7.084 4.126H5.117z" />
    </svg>
  );
}

function InstagramBrandIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="none"
      stroke="currentColor"
      strokeWidth="2"
      strokeLinecap="round"
      strokeLinejoin="round"
      aria-hidden="true"
      className={className}
    >
      <rect width="20" height="20" x="2" y="2" rx="5" ry="5" />
      <path d="M16 11.37A4 4 0 1 1 12.63 8 4 4 0 0 1 16 11.37z" />
      <line x1="17.5" x2="17.51" y1="6.5" y2="6.5" />
    </svg>
  );
}

function FacebookBrandIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M13.5 22v-8.2h2.76l.41-3.2H13.5V8.56c0-.93.26-1.56 1.59-1.56h1.7V4.14A22.7 22.7 0 0 0 14.32 4c-2.45 0-4.13 1.5-4.13 4.24v2.36H7.42v3.2h2.77V22h3.31Z" />
    </svg>
  );
}

function YoutubeBrandIcon({ className = 'h-4 w-4' }: { className?: string }) {
  return (
    <svg
      viewBox="0 0 24 24"
      fill="currentColor"
      aria-hidden="true"
      className={className}
    >
      <path d="M21.58 7.19a2.75 2.75 0 0 0-1.94-1.95C17.93 4.78 12 4.78 12 4.78s-5.93 0-7.64.46A2.75 2.75 0 0 0 2.42 7.19 28.8 28.8 0 0 0 1.96 12a28.8 28.8 0 0 0 .46 4.81 2.75 2.75 0 0 0 1.94 1.95c1.71.46 7.64.46 7.64.46s5.93 0 7.64-.46a2.75 2.75 0 0 0 1.94-1.95A28.8 28.8 0 0 0 22.04 12a28.8 28.8 0 0 0-.46-4.81ZM10 15.02V8.98L15.2 12 10 15.02Z" />
    </svg>
  );
}

interface SnakyTomatoConfig {
  id: string;
  label: string;
  href: string;
  variant: 'tomato' | 'olive';
  phase: number;
  locked?: boolean;
  wide?: boolean;
  authMode?: 'sign-in' | 'sign-up';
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
  const sizeClass = cfg.wide
    ? 'h-[50px] min-w-[152px] px-5 sm:h-[54px] sm:min-w-[172px] sm:px-6'
    : 'h-[48px] min-w-[104px] px-3.5 sm:h-[52px] sm:min-w-[116px]';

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
      <div className={`relative flex ${sizeClass} items-center justify-center`}>
        <svg
          viewBox="0 0 156 76"
          preserveAspectRatio="none"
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
            vectorEffect="non-scaling-stroke"
            className="transition-colors duration-200 group-hover:fill-[#394d22]"
          />
          <polygon
            points="28,22 64,20 45,47 16,42"
            fill="#FFFDF5"
            fillOpacity="0.16"
          />
        </svg>

        <span className="relative z-10 flex items-center gap-1.5 pt-1.5 font-mono text-[11px] font-black tracking-wider whitespace-nowrap text-[#FFFDF5] uppercase">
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
  const [fetchedUserId, setFetchedUserId] = useState<string | undefined>(undefined);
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
          if (active) {
            setFetchedUser(null);
            setFetchedUserId(undefined);
          }
          return;
        }
        const data = await res.json().catch(() => null);
        if (active && data?.user) {
          const id = data.user.id || data.user._id || data.user.authUserId;
          setFetchedUserId(id ? String(id) : undefined);
          setFetchedUser({
            name: data.user.name || 'Member',
            email: data.user.email || '',
            role: normalizeRole(data.user.role),
            avatarUrl: data.user.photoUrl || data.user.image || undefined,
          });
        }
      } catch {
        if (active) {
          setFetchedUser(null);
          setFetchedUserId(undefined);
        }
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
  const sessionUserId =
    fetchedUserId ?? (sessionData?.user as { id?: string } | undefined)?.id;
  const profileHref = activeUser
    ? getRoleProfileHref(activeUser.role, sessionUserId)
    : '/profile/customer';

  const getAuthHref = (mode: 'sign-in' | 'sign-up', redirect?: string) => {
    const target = mode === 'sign-in' ? '/sign-in' : '/sign-up';
    return redirect ? `${target}?redirect=${encodeURIComponent(redirect)}` : target;
  };

  const handleProtectedNav = (targetHref: string) => {
    router.push(getAuthHref('sign-in', targetHref));
  };

  const handleLogoutClick = async () => {
    try {
      if (onLogout) {
        await onLogout();
      } else {
        await fetch(`${API_BASE}/api/auth/logout`, {
          method: 'POST',
          credentials: 'include',
        });
        await authClient.signOut();
      }
    } catch {
      // Still clear local UI state and route to /sign-in
    } finally {
      setFetchedUser(null);
      setFetchedUserId(undefined);
      window.dispatchEvent(new Event('greenbasket-auth-changed'));
      router.replace('/sign-in');
      router.refresh();
    }
  };

  const scrollToTop = () => {
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  const publicRoutes = useMemo(
    () => [
      { id: 'home', label: 'Home', href: '/' },
      { id: 'shop', label: 'Shop All Groceries', href: '/shop' },
      ...(!isAuthenticated
        ? [
            { id: 'signin', label: 'Sign In', href: '/sign-in' },
            { id: 'signup', label: 'Create Account', href: '/sign-up' },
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
        href: profileHref,
      },
    ],
    [activeUser, dashboardHref, profileHref]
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
        wide: true,
      },
    ];

    if (!isAuthenticated) {
      items.push(
        {
          id: 'signin',
          label: 'Sign In',
          href: '/sign-in',
          variant: 'olive',
          phase: 1.95,
          authMode: 'sign-in',
        },
        {
          id: 'signup',
          label: 'Sign Up',
          href: '/sign-up',
          variant: 'tomato',
          phase: 2.6,
          authMode: 'sign-up',
        }
      );
    } else {
      items.push({
        id: 'profile',
        label: 'Profile',
        href: profileHref,
        variant: 'olive',
        phase: 1.95,
      });
    }

    return items;
  }, [activeUser, dashboardHref, isAuthenticated, profileHref]);

  const socialItems = [
    {
      id: 'x',
      label: 'X',
      hoverClass: 'hover:border-[#394d22] hover:bg-[#394d22] hover:text-[#FFFDF5]',
      icon: <XBrandIcon className="h-3.5 w-3.5" />,
    },
    {
      id: 'instagram',
      label: 'Instagram',
      hoverClass: 'hover:border-[#de5b2d] hover:bg-[#de5b2d] hover:text-[#FFFDF5]',
      icon: <InstagramBrandIcon className="h-4 w-4" />,
    },
    {
      id: 'facebook',
      label: 'Facebook',
      hoverClass: 'hover:border-[#556B2F] hover:bg-[#556B2F] hover:text-[#FFFDF5]',
      icon: <FacebookBrandIcon className="h-4 w-4" />,
    },
    {
      id: 'youtube',
      label: 'YouTube',
      hoverClass: 'hover:border-[#de5b2d] hover:bg-[#de5b2d] hover:text-[#FFFDF5]',
      icon: <YoutubeBrandIcon className="h-4 w-4" />,
    },
  ];

  return (
    <footer className="relative mt-24 w-full overflow-visible bg-[#eef3e2] pt-10 pb-8 text-[#2b2a16] select-none">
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
            <div className="flex items-center gap-2 pt-1" aria-label="Social links">
              {socialItems.map((item) => (
                <button
                  key={item.id}
                  type="button"
                  aria-label={item.label}
                  title={item.label}
                  className={`inline-flex h-9 w-9 cursor-default items-center justify-center rounded-full border border-[#394d22]/25 bg-[#FFFDF5] text-[#394d22] transition ${item.hoverClass}`}
                >
                  {item.icon}
                </button>
              ))}
            </div>
          </div>

          <div>
            <h3 className="mb-3 flex items-center gap-1.5 font-mono text-xs font-black tracking-[0.18em] text-[#394d22] uppercase">
              <Store className="h-3.5 w-3.5 text-[#556B2F]" />
              <span>Explore</span>
            </h3>
            <ul className="space-y-2 text-sm font-medium">
              {publicRoutes.map((item) => (
                <li key={item.id}>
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