import { lazy, Suspense, useEffect, useState } from 'react';
import { ConfigProvider } from 'antd';
import { LandingPage } from './landing/landing-page';
import { createAntdTheme } from './landing/antd-theme';
import { ThemeProvider } from './landing/theme';
import { copy, LocaleProvider, useLocale } from './landing/locale';
import { trackRoute } from './analytics';
import './App.css';

const WorkbenchPage = lazy(() => import('./demo/workbench-page'));

function AppContent() {
  const [locale] = useLocale();
  const [hash, setHash] = useState(() => {
    const initial = window.location.hash;
    if (initial === '#/benchmark' || initial.startsWith('#/benchmark')) {
      return '#features';
    }
    return initial;
  });
  useEffect(() => {
    if (window.location.hash.startsWith('#/benchmark')) {
      window.location.hash = '#features';
    }
    const onHashChange = () => {
      const nextHash = window.location.hash;
      if (nextHash.startsWith('#/benchmark')) {
        window.location.hash = '#features';
        return;
      }
      setHash(nextHash);
      if (nextHash.startsWith('#/')) window.scrollTo(0, 0);
    };
    window.addEventListener('hashchange', onHashChange);
    return () => window.removeEventListener('hashchange', onHashChange);
  }, []);
  useEffect(() => {
    trackRoute(hash);
  }, [hash]);

  return hash.startsWith('#/playground') ? (
    <Suspense fallback={<div className="page-loading" role="status">{copy[locale].openingWorkbench}</div>}>
      <WorkbenchPage />
    </Suspense>
  ) : <LandingPage />;
}

function App() {
  return (
    <LocaleProvider>
      <ThemeProvider>
        <ConfigProvider theme={createAntdTheme()}>
          <AppContent />
        </ConfigProvider>
      </ThemeProvider>
    </LocaleProvider>
  );
}

export default App;
