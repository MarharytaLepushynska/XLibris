import { createRoot } from 'react-dom/client'
import { Account } from './features/auth/Account'
import './styles.css'

function App() {
  return (
    <main>
      <h1>XLibris</h1>
      <Account />
    </main>
  )
}

const root = document.getElementById('root')
if (!root) throw new Error('Missing application root')
createRoot(root).render(<App />)
