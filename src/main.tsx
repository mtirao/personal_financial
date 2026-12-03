import { QueryClient, QueryClientProvider } from '@tanstack/react-query'
import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import App from './App'
import { signOutLocally } from './features/auth/useAuth'
import { http } from './lib/http'
import './index.css'

const queryClient = new QueryClient({
  defaultOptions: {
    queries: { refetchOnWindowFocus: false },
  },
})

// A 401 from any data call means the BFF session is gone (expired, or ended because the token
// expired): mark the user signed out so the route guards send them to /login. The /auth calls
// handle their own 401s (wrong password, not signed in yet).
http.interceptors.response.use(undefined, (error) => {
  const url: string = error?.config?.url ?? ''
  if (error?.response?.status === 401 && !url.startsWith('/auth/')) {
    signOutLocally(queryClient)
  }
  return Promise.reject(error)
})

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <QueryClientProvider client={queryClient}>
      <App />
    </QueryClientProvider>
  </StrictMode>,
)
