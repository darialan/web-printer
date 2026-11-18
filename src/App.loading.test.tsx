jest.mock('jspdf', () => jest.fn());
jest.mock('./landing/product-preview', () => ({ ProductPreview: () => <div aria-label="preview" /> }));

function mockMatchMedia() {
  Object.defineProperty(window, 'matchMedia', {
    writable: true,
    value: jest.fn().mockImplementation(query => ({
      matches: false,
      media: query,
      onchange: null,
      addListener: jest.fn(),
      removeListener: jest.fn(),
      addEventListener: jest.fn(),
      removeEventListener: jest.fn(),
      dispatchEvent: jest.fn(),
    })),
  });
}

function setupIsolatedApp() {
  jest.resetModules();
  const actualReact = jest.requireActual('react');
  const lazyGates: Array<{ resolve: () => void }> = [];

  // Gate each React.lazy import so both Suspense fallback stages can be asserted deterministically.
  jest.doMock('react', () => ({
    ...actualReact,
    lazy: (factory: () => Promise<{ default: unknown }>) =>
      actualReact.lazy(() => new Promise<void>(resolve => {
        lazyGates.push({ resolve });
      }).then(factory)),
  }));

  const rtl = require('@testing-library/react/pure') as typeof import('@testing-library/react/pure');
  const App = require('./App').default as typeof import('./App').default;
  return { actualReact, rtl, App, lazyGates };
}

interface TransitionCase {
  initialUrl: string;
  storedLocale: 'en' | 'zh' | null;
  toggleFromZhToEn?: boolean;
  expectedLandingHeading: string;
  targetUrl: string;
  expectedPageLoading: string;
  forbiddenPageLoading: string;
  expectedWorkbenchLoading: string;
  forbiddenWorkbenchLoading: string;
  expectedTab: string;
}

async function verifyPlaygroundTransition(options: TransitionCase) {
  window.history.replaceState(null, '', options.initialUrl);
  if (options.storedLocale) localStorage.setItem('web-printer-locale', options.storedLocale);
  else localStorage.removeItem('web-printer-locale');
  mockMatchMedia();
  const scrollTo = jest.spyOn(window, 'scrollTo').mockImplementation(() => {});
  const { actualReact, rtl, App, lazyGates } = setupIsolatedApp();

  try {
    rtl.render(actualReact.createElement(App));
    expect(rtl.screen.getByRole('heading', { level: 1 })).toHaveTextContent(options.expectedLandingHeading);

    if (options.toggleFromZhToEn) {
      rtl.fireEvent.click(rtl.screen.getByRole('button', { name: '切换到英文' }));
    }

    window.history.pushState(null, '', options.targetUrl);
    rtl.fireEvent(window, new HashChangeEvent('hashchange'));

    expect(rtl.screen.getByRole('status')).toHaveTextContent(options.expectedPageLoading);
    expect(rtl.screen.queryByText(options.forbiddenPageLoading)).not.toBeInTheDocument();

    lazyGates[0].resolve();
    expect(await rtl.screen.findByText(options.expectedWorkbenchLoading, {}, { timeout: 4000 })).toBeInTheDocument();
    expect(rtl.screen.queryByText(options.forbiddenWorkbenchLoading)).not.toBeInTheDocument();

    lazyGates[1].resolve();
    expect(await rtl.screen.findByRole('tab', { name: options.expectedTab }, { timeout: 4000 })).toBeInTheDocument();
  } finally {
    rtl.cleanup();
    scrollTo.mockRestore();
    window.history.replaceState(null, '', '/');
  }
}

test('Switching from default English landing page to playground keeps all loading prompts in English', async () => {
  await verifyPlaygroundTransition({
    initialUrl: '/',
    storedLocale: null,
    expectedLandingHeading: 'Print what you see.',
    targetUrl: '/#/playground',
    expectedPageLoading: 'Opening Print Workbench…',
    forbiddenPageLoading: '正在打开打印工作台…',
    expectedWorkbenchLoading: 'Loading scenario and print tools…',
    forbiddenWorkbenchLoading: '正在加载场景与打印工具…',
    expectedTab: 'Purchase Order Table',
  });
});

test('Switching language to English on landing page before opening playground updates all loading prompts', async () => {
  await verifyPlaygroundTransition({
    initialUrl: '/',
    storedLocale: 'zh',
    toggleFromZhToEn: true,
    expectedLandingHeading: '让网页保持原貌',
    targetUrl: '/?lang=en#/playground',
    expectedPageLoading: 'Opening Print Workbench…',
    forbiddenPageLoading: '正在打开打印工作台…',
    expectedWorkbenchLoading: 'Loading scenario and print tools…',
    forbiddenWorkbenchLoading: '正在加载场景与打印工具…',
    expectedTab: 'Purchase Order Table',
  });
});

test('Switching from Chinese landing page to playground keeps all loading prompts in Chinese', async () => {
  await verifyPlaygroundTransition({
    initialUrl: '/?lang=zh',
    storedLocale: 'zh',
    expectedLandingHeading: '让网页保持原貌',
    targetUrl: '/?lang=zh#/playground',
    expectedPageLoading: '正在打开打印工作台…',
    forbiddenPageLoading: 'Opening Print Workbench…',
    expectedWorkbenchLoading: '正在加载场景与打印工具…',
    forbiddenWorkbenchLoading: 'Loading scenario and print tools…',
    expectedTab: '长表格',
  });
});
