import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BRAND, LOCALE } from './brand'
import { setOfficePhone } from './utils/documents'
import { setCurrency } from './utils/money'
import { setTimezone, setTimeLocale } from './utils/phTime'
import { setDistanceUnit } from './utils/distance'

// The shared rule files take their configuration through setters, so that
// they can be copied to the server unchanged. They are handed theirs here,
// once, before anything renders.
setOfficePhone(BRAND.phone)
setCurrency(LOCALE)
setTimezone(LOCALE.timezone)
setTimeLocale(LOCALE.locale)
setDistanceUnit(LOCALE.distanceUnit)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
