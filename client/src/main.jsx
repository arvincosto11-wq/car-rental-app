import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { applyLocale } from './brandRuntime'
import { BrandProvider } from './context/BrandContext.jsx'

// The shared rule files take their configuration through setters, so that
// they can be copied to the server unchanged. They are handed the
// compiled-in values here, once, before anything renders.
//
// The operator's own values — their name, number, currency and timezone —
// come from the settings document and arrive a moment later, through
// BrandProvider below. The page draws with the defaults first because the
// server can take thirty seconds to wake up on a free instance, and a
// blank page for thirty seconds is worse than the right name a second
// late. See brandRuntime.js.
applyLocale()

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <BrandProvider>
      <App />
    </BrandProvider>
  </StrictMode>,
)
