import React from 'react';
import { BrowserRouter, Navigate, Route, Routes } from 'react-router-dom';
import { TimeWiseProvider } from './context/TimeWiseContext.tsx';
import { AppLayout } from './components/layout/AppLayout.tsx';
import { Dashboard } from './pages/Dashboard.tsx';
import { InstitutionalData } from './pages/InstitutionalData.tsx';
import { SubjectManagement } from './pages/SubjectManagement.tsx';
import { FacultyAvailability } from './pages/FacultyAvailability.tsx';
import { TimetableGenerator } from './pages/TimetableGenerator.tsx';
import { TimetableViewer } from './pages/TimetableViewer.tsx';
import { ConflictResolution } from './pages/ConflictResolution.tsx';
import { AIAssistant } from './pages/AIAssistant.tsx';
import { Reports } from './pages/Reports.tsx';
import { Settings } from './pages/Settings.tsx';

export default function App() {
  return (
    <BrowserRouter>
      <TimeWiseProvider>
        <Routes>
          <Route element={<AppLayout />}>
            <Route path="/" element={<Dashboard />} />
            <Route path="/institutional-data" element={<InstitutionalData />} />
            <Route path="/subjects" element={<SubjectManagement />} />
            <Route path="/faculty-availability" element={<FacultyAvailability />} />
            <Route path="/generator" element={<TimetableGenerator />} />
            <Route path="/timetable-viewer" element={<TimetableViewer />} />
            <Route path="/conflicts" element={<ConflictResolution />} />
            <Route path="/assistant" element={<AIAssistant />} />
            <Route path="/reports" element={<Reports />} />
            <Route path="/settings" element={<Settings />} />
            <Route path="*" element={<Navigate to="/" replace />} />
          </Route>
        </Routes>
      </TimeWiseProvider>
    </BrowserRouter>
  );
}
