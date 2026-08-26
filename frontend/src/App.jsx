import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { ThemeProvider } from './themes/ThemeContext';
import { AuthProvider } from './auth/AuthContext';
import { SidebarProvider } from './contexts/SidebarContext';
import ProtectedRoute from './components/ProtectedRoute';
import HomePage from './pages/HomePage';
import LearnPage from './pages/LearnPage';
import PersonalizedLearningPage from './pages/PersonalizedLearningPage';
import JourneyPage from './pages/JourneyPage';
import RoadmapPage from './pages/RoadmapPage';
import LiveClassPage from './components/LiveClass/LiveClassPage';
import QuizIntelligencePage from './pages/QuizIntelligencePage';
import SubjectChaptersPage from './pages/SubjectChaptersPage';
import LoginPage from './pages/LoginPage';
import SignupPage from './pages/SignupPage';

export default function App() {
  return (
    <ThemeProvider defaultTheme="infinity">
      <AuthProvider>
        <BrowserRouter>
          <SidebarProvider>
            <Routes>
              <Route path="/login" element={<LoginPage />} />
              <Route path="/signup" element={<SignupPage />} />
              <Route
                path="/"
                element={
                  <ProtectedRoute>
                    <HomePage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/learn/personalized-learning"
                element={
                  <ProtectedRoute>
                    <PersonalizedLearningPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/learn/:subjectSlug/chapters"
                element={
                  <ProtectedRoute>
                    <SubjectChaptersPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/learn"
                element={
                  <ProtectedRoute>
                    <LearnPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/journey"
                element={
                  <ProtectedRoute>
                    <JourneyPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/roadmap"
                element={
                  <ProtectedRoute>
                    <RoadmapPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/live-classes"
                element={
                  <ProtectedRoute>
                    <LiveClassPage />
                  </ProtectedRoute>
                }
              />
              <Route
                path="/quiz"
                element={
                  <ProtectedRoute>
                    <QuizIntelligencePage />
                  </ProtectedRoute>
                }
              />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </SidebarProvider>
        </BrowserRouter>
      </AuthProvider>
    </ThemeProvider>
  );
}
