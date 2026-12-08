import { createRoot } from 'react-dom/client'
import { Account } from './features/auth/Account'
import './styles.css'

function App() {
  return (
      <Account />
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<App />)
