import { Outlet, useLocation } from 'react-router-dom'
import { useEffect, useState } from 'react'
import { Analytics } from '@vercel/analytics/react'
import { AuthProvider } from './context/AuthContext'
import { CartProvider } from './context/CartContext'
import { filterVercelEvent } from './features/cookies/vercelAnalytics'
import { AnnouncementBar } from './components/AnnouncementBar'
import { getAnnouncement, refreshCatalog } from './features/shop/liveCatalog'
import { recordCurrentAppPath } from './lib/navigation'
import './styles/tokens.css'
import './components/Alert.css'
import './components/ui/Button/Button.css'
import './components/ui/Field/Field.css'
import './components/ui/Card/Card.css'
import './components/ui/Badge/Badge.css'
import './components/ui/Layout/Layout.css'
import './components/ui/State/State.css'
import './components/ui/Typography/Typography.css'
import './App.css'

function App() {
  const location = useLocation()

  useEffect(() => {
    recordCurrentAppPath(location.pathname)
  }, [location.pathname])

  const [catalogVersion, setCatalogVersion] = useState(0)
  useEffect(() => {
    void refreshCatalog().then((changed) => {
      if (changed) setCatalogVersion((version) => version + 1)
    })
  }, [])

  return (
    <AuthProvider>
      <CartProvider key={catalogVersion}>
        {getAnnouncement() ? <AnnouncementBar text={getAnnouncement()} /> : null}
        <Outlet />
        <Analytics beforeSend={filterVercelEvent} />
      </CartProvider>
    </AuthProvider>
  )
}

export default App
