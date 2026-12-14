import React from 'react'
import ReactDOM from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import App from './App'
import { AuthProvider } from './context/AuthContext'
import { verifyUiAttribution } from './utils/branding'
import './index.css'

const brand = verifyUiAttribution()
if (typeof console !== 'undefined' && console.info) {
  console.info(`[${brand.product}] Engineered by ${brand.author} (${brand.email}) · Sig ${brand.sha256.slice(0, 16)}`)
}

ReactDOM.createRoot(document.getElementById('root')).render(
  <React.StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <App />
      </AuthProvider>
    </BrowserRouter>
  </React.StrictMode>
)