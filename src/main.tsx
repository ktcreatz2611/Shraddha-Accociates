import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { ErrorBoundary } from '@/app/ErrorBoundary'
import { Providers } from '@/app/providers'
import { App } from '@/app/App'
import '@/styles/globals.css'

// Validate env at startup — warns in dev, throws in production if vars are missing.
// The module-level validation runs on import; values used when creating Supabase/Cloudinary clients (Step 3).

const rootElement = document.getElementById('root')
if (!rootElement) throw new Error('Root element #root not found in index.html')

createRoot(rootElement).render(
  <StrictMode>
    <ErrorBoundary>
      <Providers>
        <App />
      </Providers>
    </ErrorBoundary>
  </StrictMode>,
)
