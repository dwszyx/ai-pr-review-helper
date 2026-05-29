import { useState } from 'react'
import { useAuth } from './services/authContext'
import LoginPage from './pages/LoginPage'
import RegisterPage from './pages/RegisterPage'
import Layout from './components/Layout'
import Dashboard from './pages/Dashboard'

export default function App() {
  const { isLoggedIn, username } = useAuth()
  const [showRegister, setShowRegister] = useState(false)

  if (!isLoggedIn) {
    return showRegister
      ? <RegisterPage onSwitch={() => setShowRegister(false)} />
      : <LoginPage onSwitch={() => setShowRegister(true)} />
  }

  return (
    <Layout>
      <Dashboard username={username!} />
    </Layout>
  )
}
