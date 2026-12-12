import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { CatalogPage } from './components/CatalogPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { CheckoutPage } from './components/CheckoutPage';
import { ThankYouPage } from './components/ThankYouPage';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { PaymentCheckoutModal } from './components/PaymentCheckoutModal';
import { AuthModal } from './components/AuthModal';
import { LegalPage } from './components/LegalPage';
import { AiChatWidget } from './components/AiChatWidget';
import { PREMIUM_EASE, ScrollProgressBar } from './components/MotionPrimitives';
import { BRAND_LOGO_IMG } from './data/defaults';
import { resolveProductByParam } from './utils/routing';

const AppShell: React.FC = () => {
  const { route, toastMsg, products, site, backendReady } = useApp();

  React.useEffect(() => {
    const isEditableTarget = (target: EventTarget | null) => {
      if (!(target instanceof HTMLElement)) return false;
      const tag = target.tagName;
      return tag === 'INPUT' || tag === 'TEXTAREA' || tag === 'SELECT' || target.isContentEditable;
    };

    const onContextMenu = (e: MouseEvent) => {
      e.preventDefault();
    };

    const onSelectStart = (e: Event) => {
      if (!isEditableTarget(e.target)) {
        e.preventDefault();
      }
    };

    const onCopyOrCut = (e: ClipboardEvent) => {
      if (!isEditableTarget(e.target) && !isEditableTarget(document.activeElement)) {
        e.preventDefault();
      }
    };

    const onDragStart = (e: DragEvent) => {
      e.preventDefault();
    };

    const onKeyDown = (e: KeyboardEvent) => {
      const key = e.key.toLowerCase();
      const mod = e.ctrlKey || e.metaKey;
      const inField = isEditableTarget(e.target) || isEditableTarget(document.activeElement);

      const isInspectOrSave =
        e.key === 'F12' ||
        (mod && e.shiftKey && ['i', 'j', 'c', 'k'].includes(key)) ||
        (mod && ['u', 's'].includes(key));

      if (isInspectOrSave) {
        e.preventDefault();
        e.stopPropagation();
        return;
      }

      if (!inField && mod && ['c', 'x', 'a'].includes(key)) {
        e.preventDefault();
        e.stopPropagation();
      }
    };

    document.addEventListener('contextmenu', onContextMenu, true);
    document.addEventListener('selectstart', onSelectStart, true);
    document.addEventListener('copy', onCopyOrCut, true);
    document.addEventListener('cut', onCopyOrCut, true);
    document.addEventListener('dragstart', onDragStart, true);
    window.addEventListener('keydown', onKeyDown, true);

    return () => {
      document.removeEventListener('contextmenu', onContextMenu, true);
      document.removeEventListener('selectstart', onSelectStart, true);
      document.removeEventListener('copy', onCopyOrCut, true);
      document.removeEventListener('cut', onCopyOrCut, true);
      document.removeEventListener('dragstart', onDragStart, true);
      window.removeEventListener('keydown', onKeyDown, true);
    };
  }, []);

  React.useEffect(() => {
    const rawBrand = (site.sn || 'LearnBiz').trim();
    const brandTitle = rawBrand.toLowerCase().includes('academy') ? rawBrand : `${rawBrand} Academy`;

    let pageTitle = site.seo || `${brandTitle} — প্রিমিয়াম অনলাইন কোর্স ও ডিজিটাল রিসোর্স`;
    if (route.name === 'courses') pageTitle = `কোর্স ও মাস্টারক্লাস — ${brandTitle}`;
    else if (route.name === 'ebooks') pageTitle = `eBooks ও গাইডবুক — ${brandTitle}`;
    else if (route.name === 'shop') pageTitle = `ডিজিটাল শপ — ${brandTitle}`;
    else if (route.name === 'search') pageTitle = `সার্চ রেজাল্ট — ${brandTitle}`;
    else if (route.name === 'dashboard') pageTitle = `স্টুডেন্ট ড্যাশবোর্ড — ${brandTitle}`;
    else if (route.name === 'admin') pageTitle = `অ্যাডমিন প্যানেল — ${brandTitle}`;
    else if (route.name === 'detail') {
      const prod = resolveProductByParam(route.id, products);
      pageTitle = prod ? `${prod.title} — ${brandTitle}` : `প্রোগ্রাম বিস্তারিত — ${brandTitle}`;
    } else if (route.name === 'checkout') {
      const prod = resolveProductByParam(route.id, products);
      pageTitle = prod ? `Checkout: ${prod.title} — ${brandTitle}` : `Checkout — ${brandTitle}`;
    } else if (route.name === 'thankyou') {
      pageTitle = `Order Confirmed — ${brandTitle}`;
    } else if (route.name === 'legal') {
      const labels = {
        privacy: 'Privacy Policy',
        terms: 'Terms of Service',
        refund: 'Refund Policy',
      };
      pageTitle = `${labels[route.key]} — ${brandTitle}`;
    }

    document.title = pageTitle;

    const currentFullUrl = `${window.location.origin}${window.location.pathname}${window.location.search}`;
    let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
    if (!canonical) {
      canonical = document.createElement('link');
      canonical.rel = 'canonical';
      document.head.appendChild(canonical);
    }
    canonical.href = currentFullUrl;

    let ogUrl = document.querySelector<HTMLMetaElement>('meta[property="og:url"]');
    if (!ogUrl) {
      ogUrl = document.createElement('meta');
      ogUrl.setAttribute('property', 'og:url');
      document.head.appendChild(ogUrl);
    }
    ogUrl.content = currentFullUrl;

    const iconHref = site.logo || BRAND_LOGO_IMG;
    let iconLink = document.querySelector<HTMLLinkElement>('link[rel="icon"]');
    if (!iconLink) {
      iconLink = document.createElement('link');
      iconLink.rel = 'icon';
      document.head.appendChild(iconLink);
    }
    iconLink.href = iconHref;
  }, [route, products, site.sn, site.seo, site.logo]);

  const routeKey =
    route.name === 'detail'
      ? `detail-${route.id}`
      : route.name === 'checkout'
        ? `checkout-${route.id}`
        : route.name === 'thankyou'
          ? `thankyou-${route.orderId}`
          : route.name === 'search'
            ? `search-${route.cat}`
            : route.name === 'legal'
              ? `legal-${route.key}`
              : route.name;

  const renderPage = () => {
    switch (route.name) {
      case 'courses':
        return (
          <CatalogPage
            title="আমাদের"
            highlight="কোর্স"
            subtitle="প্র্যাক্টিক্যাল রেকর্ডেড কোর্স এবং লাইভ মাস্টারক্লাস"
            types={['course', 'master']}
          />
        );
      case 'ebooks':
        return (
          <CatalogPage
            title="প্রিমিয়াম"
            highlight="eBooks"
            subtitle="ড্যাশবোর্ড থেকে সরাসরি পড়ুন বা ডাউনলোড করুন"
            types={['ebook']}
          />
        );
      case 'shop':
        return (
          <CatalogPage
            title="ডিজিটাল"
            highlight="শপ"
            subtitle="প্রিমিয়াম ডিজিটাল প্রোডাক্ট, টুলকিট এবং প্রোডাক্টিভিটি রিসোর্স"
            types={['template']}
          />
        );
      case 'search':
        return (
          <CatalogPage
            title="সার্চ"
            highlight="রেজাল্ট"
            subtitle={route.q ? `“${route.q}” এর ফলাফল` : 'সকল প্রোগ্রাম খুঁজুন'}
            initialQuery={route.q}
            initialCat={route.cat}
          />
        );
      case 'detail':
        return <ProductDetailPage id={route.id} />;
      case 'checkout':
        return <CheckoutPage id={route.id} />;
      case 'thankyou':
        return (
          <ThankYouPage
            orderId={route.orderId}
            itemId={route.itemId}
            amount={route.amount}
            method={route.method}
            manual={route.manual}
          />
        );
      case 'dashboard':
        return (
          <StudentDashboard
            initialTab={route.tab}
            initialSubTab={route.subTab}
            initialPlayId={route.playId}
            initialLessonParam={route.lessonParam}
          />
        );
      case 'admin':
        return <AdminDashboard />;
      case 'legal':
        return <LegalPage pageKey={route.key} />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

  if (!backendReady) {
    return (
      <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
        {route.name !== 'admin' && (
          <div className="sticky top-3 z-40 px-2.5 sm:px-5 md:px-7 pt-2.5 sm:pt-3 pb-1">
            <div className="max-w-[1320px] mx-auto rounded-2xl bg-[var(--card)]/80 border border-[var(--line)] px-3.5 sm:px-6 h-13.5 sm:h-[62px] flex items-center justify-between">
              <div className="flex items-center gap-2.5">
                <span className="w-8 h-8 sm:w-9 sm:h-9 rounded-xl overflow-hidden bg-[#ff3b00] ring-1 ring-black/10 dark:ring-white/15 shrink-0">
                  <img
                    src={BRAND_LOGO_IMG}
                    alt="LearnBiz Academy"
                    className="w-full h-full object-cover"
                  />
                </span>
                <span className="font-display font-bold text-[15px] sm:text-lg tracking-tight">
                  LearnBiz Academy
                </span>
              </div>
              <div className="w-24 h-8 rounded-xl bg-[var(--soft)] animate-pulse" />
            </div>
          </div>
        )}
        <div className="flex-1 grid place-items-center px-4">
          <div className="flex flex-col items-center gap-3 text-center">
            <div className="w-11 h-11 rounded-2xl border-2 border-[var(--red)]/25 border-t-[var(--red)] animate-spin" />
            <span className="text-xs font-medium text-[var(--mute)]">লোড হচ্ছে...</span>
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="min-h-screen flex flex-col bg-[var(--bg)] text-[var(--ink)]">
      <ScrollProgressBar />
      <Navbar />
      <main className="flex-1">
        <motion.div
          key={routeKey}
          initial={{ opacity: 0, y: 10 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.28, ease: PREMIUM_EASE }}
        >
          {renderPage()}
        </motion.div>
      </main>
      <Footer />
      <AiChatWidget />
      <PaymentCheckoutModal />
      <AuthModal />

      <AnimatePresence>
        {toastMsg && (
          <motion.div
            key={toastMsg}
            role="status"
            initial={{ opacity: 0, y: 16, scale: 0.96 }}
            animate={{ opacity: 1, y: 0, scale: 1 }}
            exit={{ opacity: 0, y: 12, scale: 0.96 }}
            transition={{ duration: 0.22, ease: PREMIUM_EASE }}
            className="fixed left-1/2 bottom-6 -translate-x-1/2 z-50 px-5 py-2.5 rounded-xl bg-[var(--ink)] text-[var(--bg)] text-sm font-medium shadow-2xl max-w-[90vw] text-center"
          >
            {toastMsg}
          </motion.div>
        )}
      </AnimatePresence>
    </div>
  );
};

export default function App() {
  return (
    <MotionConfig reducedMotion="user">
      <ErrorBoundary>
        <AppProvider>
          <AppShell />
        </AppProvider>
      </ErrorBoundary>
    </MotionConfig>
  );
}
