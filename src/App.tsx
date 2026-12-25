import { useEffect } from 'react';
import { HashRouter, Route, Routes } from 'react-router-dom';
import { AppShell } from '@/components/layout/AppShell';
import { DailyChallengesPage } from '@/pages/DailyChallengesPage';
import { DashboardPage } from '@/pages/DashboardPage';
import { GrammarLabPage } from '@/pages/GrammarLabPage';
import { InterviewPrepPage } from '@/pages/InterviewPrepPage';
import { LearningProgressPage } from '@/pages/LearningProgressPage';
import { ModelManagerPage } from '@/pages/ModelManagerPage';
import { PronunciationCoachPage } from '@/pages/PronunciationCoachPage';
import { SettingsPage } from '@/pages/SettingsPage';
import { SpeakingPracticePage } from '@/pages/SpeakingPracticePage';
import { VocabularyBuilderPage } from '@/pages/VocabularyBuilderPage';
import { useAppStore } from '@/store/useAppStore';

export function App() {
  const bootstrap = useAppStore((s) => s.bootstrap);

  useEffect(() => {
    void bootstrap();
  }, [bootstrap]);

  return (
    <HashRouter>
      <AppShell>
        <Routes>
          <Route path="/" element={<DashboardPage />} />
          <Route path="/speaking" element={<SpeakingPracticePage />} />
          <Route path="/grammar" element={<GrammarLabPage />} />
          <Route path="/pronunciation" element={<PronunciationCoachPage />} />
          <Route path="/vocabulary" element={<VocabularyBuilderPage />} />
          <Route path="/interview" element={<InterviewPrepPage />} />
          <Route path="/challenges" element={<DailyChallengesPage />} />
          <Route path="/progress" element={<LearningProgressPage />} />
          <Route path="/models" element={<ModelManagerPage />} />
          <Route path="/settings" element={<SettingsPage />} />
        </Routes>
      </AppShell>
    </HashRouter>
  );
}

export default App;
