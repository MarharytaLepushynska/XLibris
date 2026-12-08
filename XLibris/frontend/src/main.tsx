import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './features/auth/Account'
import { hasRole, type Session } from './features/auth/api'
import { Catalog } from './features/books/Catalog'
import './styles.css'
import { UsersPage } from './features/users/UserPage'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionNotice, setSessionNotice] = useState('')
  const [screen, setScreen] = useState<'catalog' | 'users'>('catalog')

  function logOut() {
  setScreen('catalog')
  setSessionNotice('')
  setSession(null)
}

  const endExpiredSession = useCallback(() => {
    setSessionNotice('Сесія завершилася. Увійдіть знову.')
    setSession(null)
  }, [])

  useEffect(() => {
    if (!session) return

    const timer = window.setTimeout(endExpiredSession, session.expiresIn * 1000)
    return () => window.clearTimeout(timer)
  }, [session, endExpiredSession])

  if (!session) {
    return <Account onLogin={setSession} sessionNotice={sessionNotice} />
  }

  const canOpenUsers = hasRole(session.accessToken, 'ADMIN') || hasRole(session.accessToken, 'MODERATOR')
  if (screen === 'users' && canOpenUsers) {
  return (
    <UsersPage
      accessToken={session.accessToken}
      onCatalog={() => setScreen('catalog')}
      onLogout={logOut}
      onUnauthorized={endExpiredSession}
    />
  )
}

return (
  <Catalog
    accessToken={session.accessToken}
    onUsers={() => setScreen('users')}
    onLogout={logOut}
    onUnauthorized={endExpiredSession}
  />
)
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<App />)
