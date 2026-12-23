import { useEffect, useState } from 'react'
import { Link, useLocation, useNavigate } from 'react-router-dom'
import { Menu, X, LogOut } from 'lucide-react'
import Logo from '@/components/brand/Logo'
import Button from '@/components/ui/Button'
import useStore from '@/stores/useStore'
import api from '@/services/api'
import { cn } from '@/lib/cn'

const NAV = [
  { to: '/', label: 'Home' },
  { to: '/demo', label: 'Demo' },
  { to: '/about', label: 'About' },
]

export default function Header() {
  const location = useLocation()
  const navigate = useNavigate()
  const { isAuthenticated, user, logout, setError } = useStore()
  const [menuOpen, setMenuOpen] = useState(false)

  useEffect(() => setMenuOpen(false), [location.pathname])

  const avatarUrl = user?.images?.[0]?.url

  async function disconnect() {
    const { authVersion } = useStore.getState()
    try {
      await api.logout()
      logout()
      navigate('/')
    } catch (err) {
      if (useStore.getState().authVersion === authVersion) setError(err.message)
    }
  }

  const links = isAuthenticated ? [...NAV, { to: '/choice', label: 'Create' }] : NAV

  return (
    <header className="glass sticky top-0 z-50 w-full border-b border-line">
      <div className="mx-auto flex h-header max-w-content items-center justify-between px-5 sm:px-6">
        <Link to="/" aria-label="Sound Sculptor home" className="flex rounded-sm"><Logo /></Link>

        <nav aria-label="Main" className="hidden items-center gap-1 md:flex">
          {links.map(({ to, label }) => (
            <Link
              key={to}
              to={to}
              aria-current={location.pathname === to ? 'page' : undefined}
              className={cn('rounded-pill px-3.5 py-2 text-body-sm transition-colors', location.pathname === to ? 'font-semibold text-text-1' : 'text-text-2 hover:text-text-1')}
            >
              {label}
            </Link>
          ))}
          {isAuthenticated ? (
            <div className="ml-3 flex items-center gap-2 rounded-pill bg-surface-2 py-1 pl-1 pr-1">
              {avatarUrl ? (
                <img src={avatarUrl} alt="" className="h-8 w-8 rounded-pill object-cover" />
              ) : (
                <span aria-hidden="true" className="flex h-8 w-8 items-center justify-center rounded-pill bg-primary text-caption font-semibold text-white">
                  {(user?.display_name || 'U').charAt(0).toUpperCase()}
                </span>
              )}
              <span className="max-w-[12ch] truncate text-body-sm text-text-1">{user?.display_name || 'Connected'}</span>
              <button
                onClick={disconnect}
                aria-label="Disconnect Spotify"
                title="Disconnect Spotify"
                className="flex h-8 w-8 items-center justify-center rounded-pill text-text-3 transition-colors hover:bg-surface-3 hover:text-text-1"
              >
                <LogOut className="h-4 w-4" />
              </button>
            </div>
          ) : (
            <Button size="sm" className="ml-3 min-h-9" onClick={() => navigate('/connect')}>Connect Spotify</Button>
          )}
        </nav>

        <button
          className="-mr-2 flex h-11 w-11 items-center justify-center rounded-pill text-text-1 md:hidden"
          onClick={() => setMenuOpen((o) => !o)}
          aria-label={menuOpen ? 'Close menu' : 'Open menu'}
          aria-expanded={menuOpen}
        >
          {menuOpen ? <X className="h-5 w-5" /> : <Menu className="h-5 w-5" />}
        </button>
      </div>

      {menuOpen && (
        <nav aria-label="Main" className="border-t border-line bg-bg px-5 pb-6 pt-3 md:hidden">
          {links.map(({ to, label }) => (
            <Link key={to} to={to} aria-current={location.pathname === to ? 'page' : undefined} className="block py-3 text-h3 text-text-1">{label}</Link>
          ))}
          {isAuthenticated ? (
            <Button className="mt-4 w-full" variant="secondary" onClick={disconnect}><LogOut className="h-4 w-4" /> Disconnect Spotify</Button>
          ) : (
            <Button className="mt-4 w-full" onClick={() => navigate('/connect')}>Connect Spotify</Button>
          )}
        </nav>
      )}
    </header>
  )
}
