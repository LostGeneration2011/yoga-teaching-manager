import { StrictMode } from 'react'
import { BrowserRouter } from 'react-router-dom'
import { createRoot } from 'react-dom/client'
import './index.css'
import App from './App.tsx'
import { AuthProvider } from './features/auth/AuthProvider'
import { AuthGuard } from './features/auth/AuthGuard'
import { ScheduleProvider } from './features/schedule/hooks/useSchedule'

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <BrowserRouter>
      <AuthProvider>
        <AuthGuard>
          <ScheduleProvider>
            <App />
          </ScheduleProvider>
        </AuthGuard>
      </AuthProvider>
    </BrowserRouter>
  </StrictMode>,
)