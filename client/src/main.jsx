import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.jsx'
import { BRAND } from './brand'
import { setOfficePhone } from './utils/documents'

// The shared rule files import nothing, so the ones that print the office
// number are handed it here, once, before anything renders.
setOfficePhone(BRAND.phone)

createRoot(document.getElementById('root')).render(
  <StrictMode>
    <App />
  </StrictMode>,
)
