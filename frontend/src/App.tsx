import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { ProtectedRoute } from './components/ProtectedRoute';
import { YearlyProvider } from './context/YearlyContext';
import { ChatPage } from './pages/ChatPage';
import { DashboardPage } from './pages/DashboardPage';
import { FuturePlanningPage } from './pages/FuturePlanningPage';
import { LandingPage } from './pages/LandingPage';
import { LoginPage } from './pages/LoginPage';
import { MonthlyInsightsPage } from './pages/MonthlyInsightsPage';
import { PrivacyPage } from './pages/PrivacyPage';
import { ReportPage } from './pages/ReportPage';
import { UploadPage } from './pages/UploadPage';
import { YearAnalysisPage } from './pages/YearAnalysisPage';

export function App() {
  return (
    <YearlyProvider>
      <BrowserRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/login" element={<LoginPage />} />
          <Route
            element={
              <ProtectedRoute>
                <Layout />
              </ProtectedRoute>
            }
          >
            <Route path="/dashboard" element={<DashboardPage />} />
            <Route path="/upload" element={<UploadPage />} />
            <Route path="/analysis" element={<YearAnalysisPage />} />
            <Route path="/monthly" element={<MonthlyInsightsPage />} />
            <Route path="/chat" element={<ChatPage />} />
            <Route path="/planning" element={<FuturePlanningPage />} />
            <Route path="/report" element={<ReportPage />} />
            <Route path="/privacy" element={<PrivacyPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </BrowserRouter>
    </YearlyProvider>
  );
}

export default App;
