'use client';

import React, { useEffect, useRef, useState } from 'react';
import Link from 'next/link';
import { usePathname, useRouter } from 'next/navigation';
import { AnimatePresence, motion } from 'framer-motion';
import { authClient } from '../../lib/authClient.ts';

export type UserRole = 'admin' | 'manager' | 'customer';

export interface NavbarUser {
  name: string;
  email: string;
  role: UserRole;
  avatarUrl?: string;
}

interface GreenBasketNavbarProps {
  user?: NavbarUser | null;
  cartCount?: number;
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
  customer: 'My Basket',
};

function normalizeRole(role?: string): UserRole {
  const val = (role || '').toLowerCase();
  if (val === 'admin') return 'admin';
  if (val === 'manager' || val === 'store_manager' || val === 'vendor') return 'manager';
  return 'customer';
}

interface HangingTomatoProps {
  children: React.ReactNode;
  stemHeight: number;
  dropY: number;
  tilt: number;
  active?: boolean;
  variant?: 'tomato' | 'olive';
  sizeClass?: string;
  ariaLabel?: string;
  href?: string;
  onClick?: () => void;
  asButton?: boolean;
}

function HangingTomatoNode({
  children,
  stemHeight,
  dropY,
  tilt,
  active = false,
  variant = 'tomato',
  sizeClass = 'h-[58px] min-w-[96px] sm:h-[62px] sm:min-w-[106px]',
  ariaLabel,
  href,
  onClick,
  asButton = false,
}: HangingTomatoProps) {
  const bodyFill =
    variant === 'olive'
      ? active
        ? '#435722'
        : '#556B2F'
      : active
        ? '#bc3a16'
        : '#de5b2d';

  const content = (
    <motion.div
      initial={{ rotate: tilt, opacity: 0, y: -14 }}
      animate={{
        rotate: [tilt - 1.4, tilt + 1.6, tilt - 1.4],
        opacity: 1,
        y: 0,
      }}
      exit={{ rotate: 0, opacity: 0, y: -16 }}
      transition={{
        opacity: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
        y: { duration: 0.32, ease: [0.22, 1, 0.36, 1] },
        rotate: {
          duration: 4.8 + Math.abs(tilt) * 0.35,
          repeat: Infinity,
          ease: 'easeInOut',
        },
      }}
      whileHover={{
        rotate: [tilt - 5, tilt + 5, tilt],
        transition: { duration: 0.45 },
      }}
      style={{ transformOrigin: 'top center' }}
      className="group relative flex flex-col items-center select-none"
    >
      <span
        style={{ height: `${stemHeight}px` }}
        className="w-[2.25px] rounded-full bg-[#4a3928]"
      />

      <div
        className={`relative -mt-1.5 flex ${sizeClass} items-center justify-center px-3 sm:px-4`}
      >
        <svg
          viewBox="0 0 156 76"
          aria-hidden="true"
          className="pointer-events-none absolute inset-0 h-full w-full overflow-visible drop-shadow-[0_8px_14px_rgba(58,49,38,0.18)]"
        >
          <polygon
            points="48,3 64,17 78,4 92,18 109,5 99,23 78,19 57,23"
            fill="#394d22"
          />
          <polygon
            points="24,17 124,13 149,38 134,68 30,73 5,48"
            fill={bodyFill}
            stroke="#FFFDF5"
            strokeWidth="2.2"
          />
          <polygon
            points="28,22 64,20 45,47 16,42"
            fill="#FFFDF5"
            fillOpacity="0.14"
          />
        </svg>

        <span className="relative z-10 flex items-center gap-1.5 pt-2">
          {children}
        </span>

        {active && (
          <span className="absolute -bottom-1.5 h-1.5 w-1.5 rounded-full bg-[#394d22]" />
        )}
      </div>
    </motion.div>
  );

  const wrapperStyle: React.CSSProperties = {
    transform: `translateY(${dropY}px)`,
  };

  if (asButton) {
    return (
      <button
        type="button"
        onClick={onClick}
        aria-label={ariaLabel}
        style={wrapperStyle}
        className="focus:outline-none"
      >
        {content}
      </button>
    );
  }

  return (
    <Link
      href={href ?? '/'}
      onClick={onClick}
      aria-label={ariaLabel}
      style={wrapperStyle}
      className="focus:outline-none"
    >
      {content}
    </Link>
  );
}

export default function GreenBasketNavbar({
  user: propUser,
  cartCount = 0,
  onLogout,
}: GreenBasketNavbarProps) {
  const pathname = usePathname();
  const router = useRouter();
  const { data: sessionData } = authClient.useSession();

  const [fetchedUser, setFetchedUser] = useState<NavbarUser | null>(null);
  const [menuOpen, setMenuOpen] = useState(false);
  const [profileOpen, setProfileOpen] = useState(false);
  const dropdownRef = useRef<HTMLDivElement | null>(null);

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

  useEffect(() => {
    setMenuOpen(false);
    setProfileOpen(false);
  }, [pathname]);

  useEffect(() => {
    const onDocClick = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setProfileOpen(false);
      }
    };
    document.addEventListener('mousedown', onDocClick);
    return () => document.removeEventListener('mousedown', onDocClick);
  }, []);

  const handleLogoutClick = async () => {
    setProfileOpen(false);
    setMenuOpen(false);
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

  const isActive = (href: string) =>
    href === '/' ? pathname === '/' : pathname?.startsWith(href);

  const dashboardHref = activeUser ? ROLE_DASHBOARD_HREF[activeUser.role] : '/dashboard';

  const navLinks = [
    { label: 'Home', href: '/' },
    { label: 'Shop', href: '/shop' },
    ...(activeUser ? [{ label: 'Dashboard', href: dashboardHref }] : []),
  ];

  const centerBrandCircle = (sizeClass = 'h-16 w-16 sm:h-20 sm:w-20') => (
    <Link
      href="/"
      aria-label="GreenBasket Home"
      className={`group relative z-30 flex ${sizeClass} shrink-0 items-center justify-center overflow-hidden rounded-full border-[2.5px] border-[#556B2F] bg-[#FFFDF5] p-1.5 shadow-[0_10px_24px_rgba(58,49,38,0.18)] transition-transform duration-300 hover:scale-105 focus:outline-none`}
    >
      <img
        src="/assets/logo.png"
        alt="GreenBasket logo"
        className="h-full w-full object-contain transition-transform duration-300 group-hover:-rotate-6"
      />
    </Link>
  );

  const renderProfileMenu = () => (
    <AnimatePresence>
      {profileOpen && (
        <motion.div
          role="menu"
          initial={{ opacity: 0, y: 8, scale: 0.97 }}
          animate={{ opacity: 1, y: 0, scale: 1 }}
          exit={{ opacity: 0, y: 6, scale: 0.97 }}
          transition={{ duration: 0.16 }}
          className="absolute top-[98px] right-0 z-50 w-56 rounded-2xl border border-[#556B2F]/25 bg-[#FFFDF5] p-2 shadow-xl"
        >
          <div className="border-b border-[#556B2F]/12 px-3 py-2">
            <p className="truncate text-sm font-bold text-[#2a3518]">{activeUser?.name}</p>
            <p className="truncate font-mono text-[11px] text-[#556B2F]">
              {activeUser ? ROLE_LABEL[activeUser.role] : ''}
            </p>
          </div>
          <Link
            href={dashboardHref}
            role="menuitem"
            className="mt-1 block rounded-xl px-3 py-2 text-sm font-medium text-[#2a3518] transition hover:bg-[#eef3e2]"
          >
            Dashboard
          </Link>
          <Link
            href={`${dashboardHref}/profile`}
            role="menuitem"
            className="block rounded-xl px-3 py-2 text-sm font-medium text-[#2a3518] transition hover:bg-[#eef3e2]"
          >
            Profile Settings
          </Link>
          <button
            type="button"
            role="menuitem"
            onClick={handleLogoutClick}
            className="mt-1 block w-full rounded-xl px-3 py-2 text-left text-sm font-semibold text-[#9b2c2c] transition hover:bg-[#fef2f2]"
          >
            Logout
          </button>
        </motion.div>
      )}
    </AnimatePresence>
  );

  return (
    <header className="fixed inset-x-0 top-0 z-50 px-2.5 pt-2 sm:px-6 sm:pt-2.5">
      <div className="relative mx-auto max-w-[1380px]">
        <div className="relative">
          <svg
            viewBox="0 0 1380 112"
            aria-hidden="true"
            className="pointer-events-none h-[84px] w-full overflow-visible sm:h-[108px]"
            fill="none"
          >
            <path
              d="M 10 26 C 170 16, 310 42, 480 28 C 565 21, 635 38, 690 36 C 745 38, 825 18, 920 30 C 1095 50, 1235 16, 1370 28"
              stroke="#3b2d20"
              strokeWidth="7"
              strokeLinecap="round"
            />
            <path
              d="M 90 23 C 250 18, 410 38, 575 30"
              stroke="#5c432b"
              strokeWidth="2.2"
              strokeLinecap="round"
              opacity="0.55"
            />
            <path
              d="M 275 29 C 345 48, 415 62, 495 72"
              stroke="#4a3928"
              strokeWidth="4"
              strokeLinecap="round"
            />
            <path
              d="M 985 35 C 1055 54, 1125 66, 1210 74"
              stroke="#4a3928"
              strokeWidth="3.8"
              strokeLinecap="round"
            />
            <path
              d="M 1165 34 L 1238 14"
              stroke="#4a3928"
              strokeWidth="3"
              strokeLinecap="round"
            />
            <circle cx="275" cy="29" r="7" fill="#6b4e34" stroke="#3b2d20" strokeWidth="2.2" />
            <circle cx="480" cy="28" r="6.5" fill="#5c432b" stroke="#3b2d20" strokeWidth="2" />
            <circle cx="920" cy="30" r="6.5" fill="#5c432b" stroke="#3b2d20" strokeWidth="2" />
            <circle cx="985" cy="35" r="7" fill="#6b4e34" stroke="#3b2d20" strokeWidth="2.2" />
          </svg>

          <nav
            aria-label="Primary"
            className="pointer-events-none -mt-[88px] hidden grid-cols-[1fr_auto_1fr] items-start gap-4 px-4 pb-3 md:grid lg:px-8"
          >
            <div className="pointer-events-auto flex items-start justify-end gap-2.5 pr-4 lg:gap-4 lg:pr-6">
              <HangingTomatoNode
                href="/"
                stemHeight={30}
                dropY={14}
                tilt={-5.5}
                active={pathname === '/'}
                variant="tomato"
              >
                <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                  Home
                </span>
              </HangingTomatoNode>

              <HangingTomatoNode
                href="/shop"
                stemHeight={18}
                dropY={2}
                tilt={5}
                active={isActive('/shop')}
                variant="olive"
              >
                <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                  Shop
                </span>
              </HangingTomatoNode>

              {activeUser && (
                <HangingTomatoNode
                  href={dashboardHref}
                  stemHeight={38}
                  dropY={20}
                  tilt={-4}
                  active={isActive('/dashboard')}
                  variant="tomato"
                  sizeClass="h-[62px] min-w-[122px]"
                >
                  <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                    Dashboard
                  </span>
                </HangingTomatoNode>
              )}
            </div>

            <div className="pointer-events-auto mt-1">
              {centerBrandCircle('h-16 w-16 sm:h-20 sm:w-20')}
            </div>

            <div className="pointer-events-auto flex items-start justify-start gap-2.5 pl-4 lg:gap-4 lg:pl-6">
              <HangingTomatoNode
                href="/dashboard/customer/cart"
                stemHeight={24}
                dropY={8}
                tilt={4}
                active={isActive('/dashboard/customer/cart')}
                variant="tomato"
                sizeClass="h-[62px] min-w-[110px]"
                ariaLabel={`Shopping cart with ${cartCount} items`}
              >
                <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                  Cart
                </span>
                <motion.span
                  key={cartCount}
                  initial={{ scale: 0.7 }}
                  animate={{ scale: 1 }}
                  className="inline-flex min-w-[1.25rem] items-center justify-center rounded-full bg-[#FFFDF5] px-1.5 py-0.5 font-mono text-[10px] font-black text-[#556B2F]"
                >
                  {cartCount}
                </motion.span>
              </HangingTomatoNode>

              {!activeUser ? (
                <>
                  <HangingTomatoNode
                    href="/sign-in"
                    stemHeight={36}
                    dropY={18}
                    tilt={-5}
                    active={isActive('/sign-in')}
                    variant="olive"
                  >
                    <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                      Sign In
                    </span>
                  </HangingTomatoNode>

                  <HangingTomatoNode
                    href="/sign-up"
                    stemHeight={20}
                    dropY={4}
                    tilt={5.5}
                    active={isActive('/sign-up')}
                    variant="tomato"
                    sizeClass="h-[62px] min-w-[112px]"
                  >
                    <span className="text-xs font-extrabold tracking-wider text-[#FFFDF5] uppercase">
                      Sign Up
                    </span>
                  </HangingTomatoNode>
                </>
              ) : (
                <div ref={dropdownRef} className="relative">
                  <HangingTomatoNode
                    asButton
                    onClick={() => setProfileOpen((prev) => !prev)}
                    stemHeight={28}
                    dropY={12}
                    tilt={-3}
                    variant="olive"
                    sizeClass="h-[62px] min-w-[132px]"
                    ariaLabel="Open profile menu"
                  >
                    {activeUser.avatarUrl ? (
                      <img
                        src={activeUser.avatarUrl}
                        alt={activeUser.name}
                        className="h-5 w-5 rounded-full border border-[#FFFDF5] object-cover"
                      />
                    ) : (
                      <span className="flex h-5 w-5 items-center justify-center rounded-full bg-[#FFFDF5] text-[10px] font-black text-[#556B2F]">
                        {activeUser.name.slice(0, 1).toUpperCase()}
                      </span>
                    )}
                    <span className="max-w-[82px] truncate text-xs font-extrabold tracking-wide text-[#FFFDF5]">
                      {activeUser.name}
                    </span>
                  </HangingTomatoNode>
                  {renderProfileMenu()}
                </div>
              )}
            </div>
          </nav>

          <nav
            aria-label="Mobile Primary"
            className="pointer-events-none -mt-[68px] flex items-start justify-between gap-1 px-1 pb-2 md:hidden"
          >
            <div className="pointer-events-auto flex items-start gap-1">
              <HangingTomatoNode
                href="/"
                stemHeight={24}
                dropY={10}
                tilt={-5}
                active={pathname === '/'}
                variant="tomato"
                sizeClass="h-[48px] min-w-[68px]"
              >
                <span className="text-[10px] font-extrabold text-[#FFFDF5] uppercase">
                  Home
                </span>
              </HangingTomatoNode>

              <HangingTomatoNode
                href="/shop"
                stemHeight={14}
                dropY={1}
                tilt={4.5}
                active={isActive('/shop')}
                variant="olive"
                sizeClass="h-[48px] min-w-[68px]"
              >
                <span className="text-[10px] font-extrabold text-[#FFFDF5] uppercase">
                  Shop
                </span>
              </HangingTomatoNode>
            </div>

            <div className="pointer-events-auto mt-0.5">
              {centerBrandCircle('h-14 w-14')}
            </div>

            <div className="pointer-events-auto flex items-start gap-1">
              <HangingTomatoNode
                href="/dashboard/customer/cart"
                stemHeight={20}
                dropY={6}
                tilt={3.5}
                active={isActive('/dashboard/customer/cart')}
                variant="tomato"
                sizeClass="h-[48px] min-w-[68px]"
                ariaLabel={`Shopping cart with ${cartCount} items`}
              >
                <span className="text-[10px] font-extrabold text-[#FFFDF5] uppercase">
                  {cartCount}
                </span>
              </HangingTomatoNode>

              <HangingTomatoNode
                asButton
                onClick={() => setMenuOpen((prev) => !prev)}
                stemHeight={28}
                dropY={13}
                tilt={-4.5}
                variant="olive"
                sizeClass="h-[48px] min-w-[66px]"
                ariaLabel="Open navigation menu"
              >
                <span className="text-[10px] font-extrabold text-[#FFFDF5] uppercase">
                  {menuOpen ? 'Close' : 'More'}
                </span>
              </HangingTomatoNode>
            </div>
          </nav>
        </div>

        <AnimatePresence>
          {menuOpen && (
            <motion.div
              initial={{ opacity: 0, y: -8 }}
              animate={{ opacity: 1, y: 0 }}
              exit={{ opacity: 0, y: -8 }}
              transition={{ duration: 0.18 }}
              className="mt-3 rounded-2xl border border-[#556B2F]/25 bg-[#FFFDF5]/98 p-3 shadow-lg backdrop-blur-md md:hidden"
            >
              <div className="flex flex-col gap-1.5">
                {navLinks.map((item) => (
                  <Link
                    key={item.href}
                    href={item.href}
                    className={`rounded-xl px-3.5 py-2.5 text-sm font-semibold ${
                      isActive(item.href) ? 'bg-[#de5b2d] text-[#FFFDF5]' : 'text-[#2a3518] hover:bg-[#eef3e2]'
                    }`}
                  >
                    {item.label}
                  </Link>
                ))}
                {!activeUser ? (
                  <div className="mt-2 grid grid-cols-2 gap-2 border-t border-[#556B2F]/15 pt-2">
                    <Link
                      href="/sign-in"
                      className="rounded-xl border border-[#556B2F]/25 py-2 text-center text-sm font-semibold text-[#556B2F]"
                    >
                      Sign In
                    </Link>
                    <Link
                      href="/sign-up"
                      className="rounded-xl bg-[#556B2F] py-2 text-center text-sm font-semibold text-[#FFFDF5]"
                    >
                      Sign Up
                    </Link>
                  </div>
                ) : (
                  <div className="mt-2 border-t border-[#556B2F]/15 pt-2">
                    <p className="px-3.5 py-1 text-xs font-medium text-[#556B2F]">
                      {activeUser.name} · {ROLE_LABEL[activeUser.role]}
                    </p>
                    <button
                      type="button"
                      onClick={handleLogoutClick}
                      className="mt-1 w-full rounded-xl px-3.5 py-2 text-left text-sm font-semibold text-[#9b2c2c] hover:bg-[#fef2f2]"
                    >
                      Logout
                    </button>
                  </div>
                )}
              </div>
            </motion.div>
          )}
        </AnimatePresence>
      </div>
    </header>
  );
}