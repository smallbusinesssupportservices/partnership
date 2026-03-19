import { BrowserRouter, Routes, Route } from 'react-router-dom';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ReactQueryDevtools } from '@tanstack/react-query-devtools';
import { AuthProvider } from './contexts/AuthContext';
import { ProtectedRoute } from './components/auth/ProtectedRoute';
import { DashboardLayout } from './components/layout/DashboardLayout';
import { Dashboard } from './pages/Dashboard';
import { BusinessProfiles } from './pages/BusinessProfiles';
import { Buckets } from './pages/Buckets';
import { BucketDetail } from './pages/BucketDetail';
import { ABTestWorkflow } from './pages/ABTestWorkflow';
import { ProfileDetail } from './pages/ProfileDetail';
import { Login } from './pages/Login';
import { Onboarding } from './pages/Onboarding';
import { Help } from './pages/Help';

const queryClient = new QueryClient({
  defaultOptions: {
    queries: {
      refetchOnWindowFocus: false,
      retry: 1,
      staleTime: 30000, // 30 seconds
    },
  },
});

function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <AuthProvider>
        <BrowserRouter>
          <Routes>
            <Route path="/login" element={<Login />} />
            <Route
              path="/onboarding"
              element={
                <ProtectedRoute>
                  <Onboarding />
                </ProtectedRoute>
              }
            />
            <Route
              path="/"
              element={
                <ProtectedRoute>
                  <DashboardLayout />
                </ProtectedRoute>
              }
            >
              <Route index element={<Dashboard />} />
              <Route path="profiles" element={<BusinessProfiles />} />
              <Route path="profiles/:profileId" element={<ProfileDetail />} />
              <Route path="buckets" element={<Buckets />} />
              <Route path="buckets/:bucketId" element={<BucketDetail />} />
              <Route path="buckets/:bucketId/ab-test/:retestId" element={<ABTestWorkflow />} />
              <Route path="help" element={<Help />} />
            </Route>
          </Routes>
        </BrowserRouter>
      </AuthProvider>
      <ReactQueryDevtools initialIsOpen={false} />
    </QueryClientProvider>
  );
}

export default App;
