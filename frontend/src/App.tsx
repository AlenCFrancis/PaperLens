import { BrowserRouter as Router, Routes, Route, Navigate } from 'react-router-dom';
import { Layout } from './components/Layout';
import { Login } from './pages/Login';
import { DashboardPro } from './pages/DashboardPro';
import { UploadPaper } from './pages/UploadPaper';
import { AskPaperRag } from './pages/AskPaperRag';
import { HistoryPro } from './pages/HistoryPro';
import { SettingsPro } from './pages/SettingsPro';
import { Profile } from './pages/Profile';
import { AuthProvider, useAuth } from './contexts/AuthContext';
import { ProtectedRoute } from './components/ProtectedRoute';

const PublicRoute = ({ children }: { children: React.ReactNode }) => {
  const { session, loading } = useAuth();
  if (loading) return null;
  if (session) return <Navigate to="/dashboard" replace />;
  return <>{children}</>;
};

function App() {
  return (
    <AuthProvider>
      <Router>
        <Routes>
          <Route 
            path="/login" 
            element={
              <PublicRoute>
                <Login />
              </PublicRoute>
            } 
          />

          <Route
            path="/*"
            element={
              <ProtectedRoute>
                <Layout>
                  <Routes>
                    <Route path="dashboard" element={<DashboardPro />} />
                    <Route path="upload" element={<UploadPaper />} />
                    <Route path="ask" element={<AskPaperRag />} />
                    <Route path="history" element={<HistoryPro />} />
                    <Route path="settings" element={<SettingsPro />} />
                    <Route path="profile" element={<Profile />} />
                    <Route path="*" element={<Navigate to="/dashboard" replace />} />
                  </Routes>
                </Layout>
              </ProtectedRoute>
            }
          />
        </Routes>
      </Router>
    </AuthProvider>
  );
}

export default App;
