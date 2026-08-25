import { Component, lazy, Suspense, useEffect, type ComponentType, type ReactNode } from 'react'
import { createBrowserRouter, useRouteError } from 'react-router-dom'
import { RootLayout } from './RootLayout'
import { AntLoadingScreen } from '@/shared/ui/AntLoadingScreen'

const RELOAD_KEY = 'elevatecv:chunk-reload'

async function withRetry<T>(fn: () => Promise<T>, times: number, delayMs: number): Promise<T> {
  let lastErr: unknown
  for (let i = 0; i <= times; i++) {
    try {
      return await fn()
    } catch (e) {
      lastErr = e
      if (i < times) await new Promise((r) => setTimeout(r, delayMs * (i + 1)))
    }
  }
  throw lastErr
}

/**
 * Code-split a route, but survive a failed chunk fetch — the #1 "white screen /
 * JS error" new users hit. It happens when a dynamic import can't be retrieved:
 * a flaky mobile network, or (most often) a fresh deploy that renamed the hashed
 * chunks the already-loaded page is still asking for. We retry briefly, then do
 * ONE hard reload to pick up the new asset manifest. The session guard prevents
 * a reload loop; if it still fails, the error boundary shows a friendly retry.
 */
function lazyRoute<T extends { default: ComponentType<unknown> }>(factory: () => Promise<T>) {
  return lazy(async () => {
    try {
      const mod = await withRetry(factory, 2, 350)
      sessionStorage.removeItem(RELOAD_KEY)
      return mod
    } catch (err) {
      if (!sessionStorage.getItem(RELOAD_KEY)) {
        sessionStorage.setItem(RELOAD_KEY, '1')
        window.location.reload()
        return new Promise<T>(() => {}) // never resolves — the page is reloading
      }
      throw err
    }
  })
}

// Heavy routes are code-split so the homepage and app load instantly.
const Landing = lazyRoute(() => import('@/routes/landing/LandingPage').then((m) => ({ default: m.LandingPage })))
const Dashboard = lazyRoute(() => import('@/routes/dashboard/DashboardPage').then((m) => ({ default: m.DashboardPage })))
const EditorRoute = lazyRoute(() => import('@/routes/editor/EditorPage').then((m) => ({ default: m.EditorPage })))
const Tracker = lazyRoute(() => import('@/routes/tracker/TrackerPage').then((m) => ({ default: m.TrackerPage })))
const PrintPage = lazyRoute(() => import('@/routes/print/PrintPage').then((m) => ({ default: m.PrintPage })))
const ShareReceive = lazyRoute(() => import('@/routes/share/ShareReceivePage').then((m) => ({ default: m.ShareReceivePage })))

function Loader() {
  return (
    <AntLoadingScreen
      tip="Loading page…"
      description="Preparing resume canvas and components"
      fullScreen={true}
    />
  )
}

function FailedToLoad() {
  const reload = () => {
    sessionStorage.removeItem(RELOAD_KEY)
    window.location.reload()
  }
  return (
    <div className="flex h-screen flex-col items-center justify-center gap-4 bg-white dark:bg-[#141414] px-6 text-center text-[#000000e0] dark:text-[#ffffffd9] font-sans">
      <div className="flex h-12 w-12 items-center justify-center rounded-full bg-[#fff2f0] dark:bg-[#2a1215] text-[#ff4d4f] border border-[#ffccc7] dark:border-[#5b1a1d]">
        <svg className="h-6 w-6" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
          <circle cx="12" cy="12" r="10" />
          <line x1="12" y1="8" x2="12" y2="12" />
          <line x1="12" y1="16" x2="12.01" y2="16" />
        </svg>
      </div>
      <h1 className="text-base font-semibold text-[#000000e0] dark:text-[#ffffffd9]">Resource Failed to Load</h1>
      <p className="max-w-sm text-xs text-[#00000073] dark:text-[#ffffff73] leading-relaxed">
        A network glitch or recent update interrupted asset retrieval. Reloading will fetch the latest assets safely without losing your local data.
      </p>
      <button
        className="mt-2 inline-flex items-center justify-center rounded-md bg-[#1677ff] hover:bg-[#4096ff] px-4 py-2 text-xs font-medium text-white shadow-sm transition"
        onClick={reload}
      >
        Reload Application
      </button>
    </div>
  )
}

/** Catches render/chunk errors under a route and offers a clean reload instead
 *  of a blank screen. */
class RouteErrorBoundary extends Component<{ children: ReactNode }, { failed: boolean }> {
  state = { failed: false }
  static getDerivedStateFromError() {
    return { failed: true }
  }
  componentDidCatch(error: unknown) {
    console.error('Route failed to load:', error)
  }
  render() {
    return this.state.failed ? <FailedToLoad /> : this.props.children
  }
}

const s = (el: ReactNode) => (
  <RouteErrorBoundary>
    <Suspense fallback={<Loader />}>{el}</Suspense>
  </RouteErrorBoundary>
)

/** Router-level catch-all. If anything escapes to React Router (so it would
 *  otherwise show its raw "Unexpected Application Error!"), auto-reload once on
 *  a chunk-load failure, else show the friendly fallback. */
function RouteError() {
  const err = useRouteError()
  const msg = err instanceof Error ? err.message : String(err ?? '')
  const isChunk = /dynamically imported module|importing a module|failed to fetch|loading chunk|\.js/i.test(msg)
  useEffect(() => {
    if (isChunk && !sessionStorage.getItem(RELOAD_KEY)) {
      sessionStorage.setItem(RELOAD_KEY, '1')
      window.location.reload()
    }
  }, [isChunk])
  return <FailedToLoad />
}

export const router = createBrowserRouter([
  {
    element: <RootLayout />,
    errorElement: <RouteError />,
    children: [
      { path: '/', element: s(<Landing />) },
      { path: '/app', element: s(<Dashboard />) },
      { path: '/resume/:id', element: s(<EditorRoute />) },
      { path: '/tracker', element: s(<Tracker />) },
      { path: '/r', element: s(<ShareReceive />) },
    ],
  },
  // Standalone, chrome-free page used for native "Save as PDF".
  { path: '/print/:id', element: s(<PrintPage />), errorElement: <RouteError /> },
], {
  future: {
    v7_relativeSplatPath: true,
  },
})
