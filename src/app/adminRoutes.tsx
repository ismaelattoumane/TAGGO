import { Navigate, type RouteObject } from 'react-router-dom'
import { AuthProvider } from '../context/AuthContext'
import { AdminPage } from '../pages/AdminPage'

/**
 * Routes de l'hôte d'administration : rien d'autre n'existe (ni accueil, ni
 * boutique, ni tableau de bord, ni mesure d'audience).
 */
export const adminRoutes: RouteObject[] = [
  { path: '/', element: <AuthProvider><AdminPage /></AuthProvider> },
  { path: '*', element: <Navigate to="/" replace /> },
]
