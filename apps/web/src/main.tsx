import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './shared/base.css'
import './user/user.css'
import './admin/admin.css'
// Import the public luxury theme LAST so it can override legacy storefront rules.
// All selectors in this stylesheet are scoped to .user-app (admin remains unchanged).
import './user/brand-refresh.css'
// Refined home section layouts and inline contact form.
import './user/section-polish.css'
// Gift concierge overrides, loaded last to preserve existing storefront and admin styling.
import './user/gift-finder-premium.css'
// Customer sign in, register, email verification and account recovery theme.
import './user/auth-premium.css'
// Gift QR recipient page keeps its own isolated luxury styles.
import './user/gift-reveal.css'
// Session action styles loaded after the existing storefront theme.
import './user/sign-out.css'
// Signed-in customer dashboard, dropdown and account sections.
import './user/customer-portal.css'
// Atelier Edition: elevated signed-in pages, mobile header, and accessible settings.
import './user/customer-portal-luxe.css'
// Signature customer home, simplified navigation and account security.
import './user/customer-portal-next.css'
import App from './app/App'

createRoot(document.getElementById('root')!).render(<StrictMode><BrowserRouter><App/></BrowserRouter></StrictMode>)
