import React from 'react';
import { AnimatePresence, MotionConfig, motion } from 'motion/react';
import { AppProvider, useApp } from './context/AppContext';
import { ErrorBoundary } from './components/ErrorBoundary';
import { Navbar } from './components/Navbar';
import { Footer } from './components/Footer';
import { HomePage } from './components/HomePage';
import { CatalogPage } from './components/CatalogPage';
import { ProductDetailPage } from './components/ProductDetailPage';
import { StudentDashboard } from './components/StudentDashboard';
import { AdminDashboard } from './components/AdminDashboard';
import { PaymentCheckoutModal } from './components/PaymentCheckoutModal';
import { AuthModal } from './components/AuthModal';
import { LegalPage } from './components/LegalPage';
import { PREMIUM_EASE, ScrollProgressBar } from './components/MotionPrimitives';
import { BRAND_LOGO_IMG } from './data/defaults';

const AppShell: React.FC = () => {
  const { route, toastMsg, products, site } = useApp();

  React.useEffect(() => {
    const rawBrand = (site.sn || 'LearnBiz').trim();
    const brandTitle = rawBrand.toLowerCase().includes('academy') ? rawBrand : `${rawBrand} Academy`;

    let pageTitle = site.seo || `${brandTitle} — প্রিমিয়াম অনলাইন কোর্স ও ডিজিটাল রিসোর্স`;
    if (route.name === 'courses') pageTitle = `কোর্স ও মাস্টারক্লাস — ${brandTitle}`;
    else if (route.name === 'ebooks') pageTitle = `eBooks ও গাইডবুক — ${brandTitle}`;
    else if (route.name === 'shop') pageTitle = `ডিজিটাল শপ ও টেমপ্লেট — ${brandTitle}`;
    else if (route.name === 'search') pageTitle = `সার্চ রেজাল্ট — ${brandTitle}`;
    else if (route.name === 'dashboard') pageTitle = `স্টুডেন্ট ড্যাশবোর্ড — ${brandTitle}`;
    else if (route.name === 'admin') pageTitle = `অ্যাডমিন প্যানেল — ${brandTitle}`;
    else if (route.name === 'detail') {
      const prod = products.find((p) => p.id === route.id);
      pageTitle = prod ? `${prod.title} — ${brandTitle}` : `প্রোগ্রাম বিস্তারিত — ${brandTitle}`;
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
            subtitle="বিজনেস টেমপ্লেট, চেকলিস্ট এবং প্রোডাক্টিভিটি রিসোর্স"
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
      case 'dashboard':
        return <StudentDashboard initialTab={route.tab} initialPlayId={route.playId} />;
      case 'admin':
        return <AdminDashboard />;
      case 'legal':
        return <LegalPage pageKey={route.key} />;
      case 'home':
      default:
        return <HomePage />;
    }
  };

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
