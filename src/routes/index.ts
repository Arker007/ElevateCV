/**
 * Navigation routes index module mapping all page views in the application.
 *
 * Navigation Structure:
 * - LandingPage (/): Explainer homepage & feature showcase
 * - DashboardPage (/app): Local resumes library & storage backup management
 * - EditorPage (/resume/:id): Full interactive resume editor & live preview
 * - TrackerPage (/tracker): Job application Kanban board
 * - ShareReceivePage (/r): Decrypts & imports URL-fragment shared resumes
 * - PrintPage (/print/:id): Chrome-free print & PDF export rendering stage
 */

export { LandingPage, Landing } from './landing/LandingPage'
export { DashboardPage, Dashboard } from './dashboard/DashboardPage'
export { EditorPage, EditorRoute } from './editor/EditorPage'
export { TrackerPage, Tracker } from './tracker/TrackerPage'
export { ShareReceivePage, ShareReceive } from './share/ShareReceivePage'
export { PrintPage } from './print/PrintPage'
