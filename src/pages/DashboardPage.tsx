import { LogOut } from 'lucide-react'
import { useNavigate } from 'react-router-dom'
import { Logo } from '@/components/Logo'
import { Button } from '@/components/ui/Button'
import { useCurrentUser, useLogout } from '@/features/auth/useAuth'

/** Placeholder home screen shown after login. */
export function DashboardPage() {
  const { data: user } = useCurrentUser()
  const logout = useLogout()
  const navigate = useNavigate()

  return (
    <div className="min-h-full bg-slate-50 dark:bg-slate-950">
      <header className="border-b border-slate-200 bg-white dark:border-slate-800 dark:bg-slate-900">
        <div className="mx-auto flex h-16 max-w-6xl items-center justify-between px-4 sm:px-6">
          <Logo />
          <Button
            variant="ghost"
            loading={logout.isPending}
            onClick={() => logout.mutate(undefined, { onSettled: () => navigate('/login') })}
          >
            {!logout.isPending && <LogOut className="size-4" />}
            Sign out
          </Button>
        </div>
      </header>
      <main className="mx-auto max-w-6xl px-4 py-10 sm:px-6">
        <h1 className="text-2xl font-bold tracking-tight">Hi, {user?.name} 👋</h1>
        <p className="mt-2 text-slate-500 dark:text-slate-400">
          The dashboard is coming soon.
        </p>
      </main>
    </div>
  )
}
