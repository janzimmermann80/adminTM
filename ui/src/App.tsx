import { HashRouter, Routes, Route, Navigate } from 'react-router-dom'
import { AuthProvider, useAuth } from './context/AuthContext'
import { Login } from './pages/Login'
import { Overview } from './pages/Overview'
import { Vyhledavani } from './pages/Vyhledavani'
import { Search } from './pages/Search'
import { CompanyDetail } from './pages/company/CompanyDetail'
import { WorkerDetail } from './pages/WorkerDetail'
import { InvoicePrint } from './pages/InvoicePrint'
import { Diary } from './pages/Diary'
import { Notes } from './pages/Notes'
import { Bank } from './pages/Bank'
import { Statistics } from './pages/Statistics'
import { Queries } from './pages/Queries'
import { Fakturace } from './pages/Fakturace'
import { Imports } from './pages/Imports'
import { OrderCheck } from './pages/OrderCheck'
import { Spinner } from './components/Spinner'

const ProtectedRoute = ({ children }: { children: React.ReactNode }) => {
  const { user, loading } = useAuth()
  if (loading) return (
    <div className="min-h-screen flex items-center justify-center">
      <Spinner size={10} />
    </div>
  )
  return user ? <>{children}</> : <Navigate to="/login" replace />
}

const AppRoutes = () => (
  <Routes>
    <Route path="/login" element={<Login />} />
    <Route path="/overview" element={<ProtectedRoute><Overview /></ProtectedRoute>} />
    <Route path="/search" element={<ProtectedRoute><Vyhledavani /></ProtectedRoute>} />
    <Route path="/company/:id" element={<ProtectedRoute><CompanyDetail /></ProtectedRoute>} />
    <Route path="/worker/:initials" element={<ProtectedRoute><WorkerDetail /></ProtectedRoute>} />
    <Route path="/invoicing/:id/print" element={<InvoicePrint />} />
    <Route path="/diary" element={<ProtectedRoute><Diary /></ProtectedRoute>} />
    <Route path="/notes" element={<ProtectedRoute><Notes /></ProtectedRoute>} />
    <Route path="/bank" element={<ProtectedRoute><Bank /></ProtectedRoute>} />
    <Route path="/statistics" element={<ProtectedRoute><Statistics /></ProtectedRoute>} />
    <Route path="/invoicing" element={<ProtectedRoute><Fakturace /></ProtectedRoute>} />
    <Route path="/queries" element={<ProtectedRoute><Queries /></ProtectedRoute>} />
    <Route path="/imports" element={<ProtectedRoute><Imports /></ProtectedRoute>} />
    <Route path="/order-check" element={<ProtectedRoute><OrderCheck /></ProtectedRoute>} />
    <Route path="/" element={<Navigate to="/overview" replace />} />
    <Route path="*" element={<Navigate to="/overview" replace />} />
  </Routes>
)

export default function App() {
  return (
    <AuthProvider>
      <HashRouter>
        <AppRoutes />
      </HashRouter>
    </AuthProvider>
  )
}
