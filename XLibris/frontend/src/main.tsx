import { useCallback, useEffect, useState } from 'react'
import { createRoot } from 'react-dom/client'
import { Account } from './features/auth/Account'
import type { Session } from './features/auth/api'
import { Catalog } from './features/books/Catalog'
import './styles.css'

function App() {
  const [session, setSession] = useState<Session | null>(null)
  const [sessionNotice, setSessionNotice] = useState('')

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

  return (
    <Catalog
      accessToken={session.accessToken}
      onLogout={() => {
        setSessionNotice('')
        setSession(null)
      }}
      onUnauthorized={endExpiredSession}
    />
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<App />)
