import React, { useEffect, useState } from 'react';
import { AnimatePresence, motion } from 'motion/react';
import {
  BookOpen,
  LayoutDashboard,
  LogOut,
  Menu,
  Moon,
  ShieldCheck,
  ShoppingBag,
  Sun,
  User as UserIcon,
  X,
} from 'lucide-react';
import { useApp } from '../context/AppContext';
import { BRAND_LOGO_IMG } from '../data/defaults';
import { resolveProductByParam } from '../utils/routing';
import { PREMIUM_EASE } from './MotionPrimitives';

export const Navbar: React.FC = () => {
  const { user, isAdmin, authReady, siteLoaded, products, theme, toggleTheme, route, navigate, site, setAuthPromptOpen, logout } = useApp();
  const [mobileOpen, setMobileOpen] = useState(false);
  const hadAuthHint = (() => {
    try {
      return localStorage.getItem('lb_had_auth') === '1';
    } catch {
      return false;
    }
  })();

  useEffect(() => {
    setMobileOpen(false);
  }, [route]);

  // Dedicated workspace routes (Admin Panel & logged-in Student Dashboard) use their own SaaS topbar/sidebar
  if (route.name === 'admin' || (route.name === 'dashboard' && user)) return null;

  const detailProduct =
    route.name === 'detail' ? resolveProductByParam(route.id, products) : undefined;
  const pathnameLower =
    typeof window !== 'undefined' ? window.location.pathname.toLowerCase() : '';

  const currentKey =
    route.name === 'detail'
      ? detailProduct?.type === 'ebook' || pathnameLower.startsWith('/ebook')
        ? 'ebooks'
        : detailProduct?.type === 'template' || pathnameLower.startsWith('/shop')
          ? 'shop'
          : 'courses'
      : route.name === 'home' || route.name === 'courses' || route.name === 'ebooks' || route.name === 'shop'
        ? route.name
        : '';

  const navItems = [
    { key: 'home', label: 'Home', href: '/' },
    { key: 'courses', label: 'Courses', href: '/courses' },
    { key: 'ebooks', label: 'eBooks', href: '/ebooks' },
    { key: 'shop', label: 'Shop', href: '/shop' },
  ];

  const rawBrand = (site.sn || 'LearnBiz').trim();
  const brandTitle = rawBrand.toLowerCase().includes('academy') ? rawBrand : `${rawBrand} Academy`;
  const brandLogo = site.logo || BRAND_LOGO_IMG;

  return (
    <>
      {siteLoaded && site.ann?.on && site.ann?.text && (
        <div className="bg-[var(--red)] text-white text-center text-xs sm:text-sm py-2 px-3 sm:px-4 font-medium leading-snug">
          <div className="max-w-[1360px] mx-auto break-words">
            {site.ann.link ? (
              <a
                href={site.ann.link}
                onClick={(e) => {
                  if (site.ann.link.startsWith('#') || site.ann.link.startsWith('/')) {
                    e.preventDefault();
                    navigate(site.ann.link);
                  }
                }}
                className="underline underline-offset-4 hover:opacity-90"
              >
                {site.ann.text}
              </a>
            ) : (
              <span>{site.ann.text}</span>
            )}
          </div>
        </div>
      )}

      {/* 4-Side Margin Floating Glassmorphic Header */}
      <div className="sticky top-2.5 sm:top-3 z-40 px-2.5 sm:px-5 md:px-7 pt-2.5 sm:pt-3 pb-1 pointer-events-none">
        <header className="pointer-events-auto max-w-[1320px] mx-auto rounded-2xl bg-[var(--card)]/80 dark:bg-[var(--card)]/82 backdrop-blur-xl border border-[var(--line)] shadow-[0_14px_38px_-16px_rgba(15,23,42,0.16)] overflow-hidden transition-colors">
          <div className="px-2.5 min-[400px]:px-3.5 sm:px-5 md:px-6 h-13.5 sm:h-[62px] flex items-center justify-between gap-1.5 min-[400px]:gap-2.5 md:gap-8 relative z-10">
            {/* Zone 1: Mobile Menu (far left) + Logo + Brand Wordmark */}
            <div className="flex items-center gap-1.5 min-[400px]:gap-2.5 min-w-0 md:shrink-0">
              <button
                type="button"
                onClick={() => setMobileOpen((prev) => !prev)}
                aria-label={mobileOpen ? 'Close navigation menu' : 'Open navigation menu'}
                aria-expanded={mobileOpen}
                className="lb-press md:hidden w-8 h-8 min-[400px]:w-9 min-[400px]:h-9 rounded-lg min-[400px]:rounded-xl border border-[var(--line)] bg-[var(--bg)]/60 text-[var(--ink)] grid place-items-center cursor-pointer shrink-0"
              >
                {mobileOpen ? <X className="w-4 h-4 min-[400px]:w-5 min-[400px]:h-5" /> : <Menu className="w-4 h-4 min-[400px]:w-5 min-[400px]:h-5" />}
              </button>

              <a
                href="/"
                onClick={(e) => {
                  e.preventDefault();
                  navigate('/');
                }}
                className="group lb-press flex items-center gap-1.5 min-[400px]:gap-2 sm:gap-2.5 font-display font-bold text-[13.5px] min-[400px]:text-[15px] sm:text-lg tracking-tight text-[var(--ink)] min-w-0"
              >
                <span className="w-7 h-7 min-[400px]:w-8 min-[400px]:h-8 sm:w-9 sm:h-9 rounded-lg min-[400px]:rounded-xl overflow-hidden shrink-0 bg-[#ff3b00] ring-1 ring-black/10 dark:ring-white/15 shadow-[0_6px_16px_-4px_rgba(255,59,0,0.45)] transition-transform duration-200 group-hover:scale-105">
                  <img
                    src={brandLogo}
                    alt={brandTitle}
                    referrerPolicy="no-referrer"
                    className="w-full h-full object-cover"
                  />
                </span>
                <span className="truncate">{brandTitle}</span>
              </a>
            </div>

            {/* Zone 2: Clean Single-Line Nav Links with Sliding Active Bar */}
            <nav aria-label="Primary Navigation" className="hidden md:flex items-center gap-7 text-[15px] font-medium text-[var(--mute)]">
              {navItems.map((item) => {
                const active = currentKey === item.key;
                return (
                  <a
                    key={item.key}
                    href={item.href}
                    onClick={(e) => {
                      e.preventDefault();
                      navigate(item.href);
                    }}
                    className={`relative whitespace-nowrap shrink-0 py-1.5 transition-colors hover:text-[var(--ink)] ${
                      active ? 'text-[var(--ink)] font-semibold' : ''
                    }`}
                  >
                    <span>{item.label}</span>
                    {active && (
                      <motion.span
                        layoutId="nav-active-underline"
                        transition={{ type: 'spring', stiffness: 420, damping: 34 }}
                        className="absolute left-0 right-0 bottom-0 h-[2px] rounded-full bg-[var(--red)]"
                      />
                    )}
                  </a>
                );
              })}
              {isAdmin && (
                <a
                  href="/admin"
                  onClick={(e) => {
                    e.preventDefault();
                    navigate('/admin');
                  }}
                  className="whitespace-nowrap shrink-0 py-1.5 text-[var(--red)] font-semibold hover:opacity-80 transition-opacity"
                >
                  Admin
                </a>
              )}
            </nav>

            {/* Zone 3: Theme Toggle + Register / Dashboard (Far Right on Desktop & Mobile) */}
            <div className="flex items-center gap-1.5 sm:gap-2.5 shrink-0">
              <button
                type="button"
                onClick={toggleTheme}
                aria-label="Toggle dark mode"
                className="lb-press hidden sm:grid w-9 h-9 rounded-xl border border-[var(--line)] bg-transparent text-[var(--ink)] place-items-center hover:border-[var(--red)] transition-colors cursor-pointer"
              >
                {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
              </button>

              {!authReady && hadAuthHint ? (
                <div className="w-24 sm:w-28 h-8 sm:h-9 rounded-xl bg-[var(--soft)] animate-pulse" />
              ) : user ? (
                <button
                  type="button"
                  onClick={() => navigate('/dashboard')}
                  className="lb-btn-shine inline-flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-2 px-2.5 min-[400px]:px-3.5 sm:px-4.5 py-1.5 sm:py-2 rounded-lg min-[400px]:rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white text-[11.5px] min-[400px]:text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow-[0_8px_18px_-6px_rgba(255,59,0,0.5)] cursor-pointer"
                >
                  <LayoutDashboard className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Dashboard</span>
                </button>
              ) : (
                <button
                  type="button"
                  onClick={() => setAuthPromptOpen(true)}
                  className="lb-btn-shine inline-flex items-center gap-1 min-[400px]:gap-1.5 sm:gap-2 px-2.5 min-[400px]:px-3.5 sm:px-5 py-1.5 sm:py-2 rounded-lg min-[400px]:rounded-xl bg-gradient-to-r from-[var(--red)] to-[#ff5c1a] text-white text-[11.5px] min-[400px]:text-xs sm:text-sm font-semibold whitespace-nowrap shrink-0 shadow-[0_8px_18px_-6px_rgba(255,59,0,0.5)] cursor-pointer"
                >
                  <UserIcon className="w-3.5 h-3.5 sm:w-4 sm:h-4 shrink-0" />
                  <span>Register</span>
                </button>
              )}
            </div>
          </div>

          {/* Animated Responsive Mobile Drawer Menu */}
          <AnimatePresence>
            {mobileOpen && (
              <motion.div
                initial={{ opacity: 0, height: 0 }}
                animate={{ opacity: 1, height: 'auto' }}
                exit={{ opacity: 0, height: 0 }}
                transition={{ duration: 0.24, ease: PREMIUM_EASE }}
                className="md:hidden overflow-hidden border-t border-[var(--line)] bg-[var(--card)]/95"
              >
                <div className="px-4 py-4 space-y-2 max-h-[calc(100vh-5rem)] overflow-y-auto">
                  <div className="grid gap-1">
                    {navItems.map((item) => {
                      const active = currentKey === item.key;
                      return (
                        <a
                          key={item.key}
                          href={item.href}
                          onClick={(e) => {
                            e.preventDefault();
                            navigate(item.href);
                          }}
                          className={`lb-press flex items-center justify-between px-4 py-3 rounded-xl text-base font-medium transition-colors ${
                            active
                              ? 'bg-[var(--soft)] text-[var(--red)] font-semibold'
                              : 'text-[var(--ink)] hover:bg-[var(--bg)]'
                          }`}
                        >
                          <span>{item.label}</span>
                          {item.key === 'courses' && <BookOpen className="w-4 h-4 opacity-70" />}
                          {item.key === 'shop' && <ShoppingBag className="w-4 h-4 opacity-70" />}
                        </a>
                      );
                    })}

                    {user && (
                      <button
                        type="button"
                        onClick={() => navigate('/dashboard')}
                        className="lb-press flex items-center justify-between w-full px-4 py-3 rounded-xl text-base font-medium text-[var(--ink)] hover:bg-[var(--bg)] cursor-pointer text-left"
                      >
                        <span>Student Dashboard</span>
                        <LayoutDashboard className="w-4 h-4 text-[var(--red)]" />
                      </button>
                    )}

                    {isAdmin && (
                      <button
                        type="button"
                        onClick={() => navigate('/admin')}
                        className="lb-press flex items-center justify-between w-full px-4 py-3 rounded-xl text-base font-semibold text-[var(--red)] bg-[var(--soft)] cursor-pointer text-left"
                      >
                        <span>Admin Panel</span>
                        <ShieldCheck className="w-4 h-4" />
                      </button>
                    )}
                  </div>

                  <div className="pt-3 mt-2 border-t border-[var(--line)] flex items-center justify-between gap-3">
                    <button
                      type="button"
                      onClick={toggleTheme}
                      className="lb-press flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--ink)] cursor-pointer"
                    >
                      {theme === 'dark' ? <Sun className="w-4 h-4" /> : <Moon className="w-4 h-4" />}
                      <span>{theme === 'dark' ? 'Light Mode' : 'Dark Mode'}</span>
                    </button>

                    {user ? (
                      <button
                        type="button"
                        onClick={logout}
                        className="lb-press flex items-center gap-2 px-4 py-2.5 rounded-xl border border-[var(--line)] text-sm font-medium text-[var(--red)] cursor-pointer"
                      >
                        <LogOut className="w-4 h-4" />
                        <span>Logout</span>
                      </button>
                    ) : (
                      <button
                        type="button"
                        onClick={() => {
                          setMobileOpen(false);
                          setAuthPromptOpen(true);
                        }}
                        className="lb-btn-shine flex items-center gap-2 px-5 py-2.5 rounded-xl bg-[var(--red)] text-white text-sm font-semibold cursor-pointer"
                      >
                        <UserIcon className="w-4 h-4" />
                        <span>Register</span>
                      </button>
                    )}
                  </div>
                </div>
              </motion.div>
            )}
          </AnimatePresence>
        </header>
      </div>
    </>
  );
};
