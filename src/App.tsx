import { HashRouter, Navigate, Route, Routes } from 'react-router-dom';
import { Toaster } from 'sonner';
import { AppStoreProvider } from '@/store/AppStoreContext';
import WorkspaceLayout from '@/components/layout/WorkspaceLayout';
import LandingPage from '@/pages/LandingPage';
import ScrmInboxPage from '@/pages/ScrmInboxPage';
import LeadsArchivePage from '@/pages/LeadsArchivePage';
import VibeSopPage from '@/pages/VibeSopPage';
import ChannelsStickersPage from '@/pages/ChannelsStickersPage';
import SalesOverviewPage from '@/pages/SalesOverviewPage';

export default function App() {
  return (
    <AppStoreProvider>
      <HashRouter>
        <Routes>
          <Route path="/" element={<LandingPage />} />
          <Route path="/app" element={<WorkspaceLayout />}>
            <Route index element={<Navigate to="/app/scrm" replace />} />
            <Route path="scrm" element={<ScrmInboxPage />} />
            <Route path="leads" element={<LeadsArchivePage />} />
            <Route path="vibe-sop" element={<VibeSopPage />} />
            <Route path="channels" element={<ChannelsStickersPage />} />
            <Route path="sales" element={<SalesOverviewPage />} />
          </Route>
          <Route path="*" element={<Navigate to="/" replace />} />
        </Routes>
      </HashRouter>
      <Toaster richColors position="top-right" />
    </AppStoreProvider>
  );
}
