import { Suspense, lazy } from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Layout } from './components/Layout';
import { LoadingState } from './components/LoadingState';
import { ProtectedRoute } from './components/ProtectedRoute';
import { YearlyProvider } from './context/YearlyContext';

const LandingPage = lazy(() => import('./pages/LandingPage').then((m) => ({ default: m.LandingPage })));
const LoginPage = lazy(() => import('./pages/LoginPage').then((m) => ({ default: m.LoginPage })));
const DashboardPage = lazy(() => import('./pages/DashboardPage').then((m) => ({ default: m.DashboardPage })));
const UploadPage = lazy(() => import('./pages/UploadPage').then((m) => ({ default: m.UploadPage })));
const YearAnalysisPage = lazy(() => import('./pages/YearAnalysisPage').then((m) => ({ default: m.YearAnalysisPage })));
const MonthlyInsightsPage = lazy(() => import('./pages/MonthlyInsightsPage').then((m) => ({ default: m.MonthlyInsightsPage })));
const ChatPage = lazy(() => import('./pages/ChatPage').then((m) => ({ default: m.ChatPage })));
const FuturePlanningPage = lazy(() => import('./pages/FuturePlanningPage').then((m) => ({ default: m.FuturePlanningPage })));
const ReportPage = lazy(() => import('./pages/ReportPage').then((m) => ({ default: m.ReportPage })));
const PrivacyPage = lazy(() => import('./pages/PrivacyPage').then((m) => ({ default: m.PrivacyPage })));

export function App() {
  return (
    <YearlyProvider>
      <BrowserRouter>
        <Suspense fallback={<LoadingState message="Loading page..." />}>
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
        </Suspense>
      </BrowserRouter>
    </YearlyProvider>
  );
}

export default App;
