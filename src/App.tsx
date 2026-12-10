import { useState } from 'react';
import { ShieldAlert } from 'lucide-react';
import type { NavView } from './types/simulator';
import { useSimulations } from './hooks/useSimulations';
import { Sidebar } from './components/Sidebar';
import { HomeView } from './components/HomeView';
import { CaseStudyArds } from './components/CaseStudyArds';
import { CaseStudyBp } from './components/CaseStudyBp';
import { CaseStudyHeat } from './components/CaseStudyHeat';

export default function App() {
  const [activeView, setActiveView] = useState<NavView>('home');
  const [mobileMenuOpen, setMobileMenuOpen] = useState(false);

  const {
    ards,
    toggleArds,
    resetArds,
    bp,
    toggleBp,
    resetBp,
    heat,
    selectHeatPatient,
    toggleHeatPatient,
    resetHeatPatient,
    startBothHeatPatients,
    stopBothHeatPatients,
  } = useSimulations();

  const heatAnyRunning =
    heat.patients.P001.isRunning || heat.patients.P002.isRunning;

  return (
    <div className="min-h-screen bg-[#08101E] text-slate-100 flex flex-col">
      {/* Fixed Left Sidebar (Desktop) & Slim Mobile Navigation Drawer */}
      <Sidebar
        activeView={activeView}
        onNavigate={setActiveView}
        mobileOpen={mobileMenuOpen}
        onToggleMobile={() => setMobileMenuOpen((prev) => !prev)}
        onCloseMobile={() => setMobileMenuOpen(false)}
        runningFlags={{
          ards: ards.isRunning,
          bp: bp.isRunning,
          heat: heatAnyRunning,
        }}
      />

      {/* Main Content Area offset by fixed sidebar on desktop */}
      <div className="lg:pl-72 flex-1 flex flex-col min-w-0">
        <main className="flex-1 px-4 sm:px-6 lg:px-8 pt-6 pb-16">
          {activeView === 'home' && (
            <HomeView
              onSelectCaseStudy={setActiveView}
              ards={ards}
              bp={bp}
              heat={heat}
            />
          )}

          {activeView === 'ards' && (
            <CaseStudyArds
              state={ards}
              onToggle={toggleArds}
              onReset={resetArds}
            />
          )}

          {activeView === 'bp' && (
            <CaseStudyBp
              state={bp}
              onToggle={toggleBp}
              onReset={resetBp}
            />
          )}

          {activeView === 'heat' && (
            <CaseStudyHeat
              state={heat}
              onSelectPatient={selectHeatPatient}
              onTogglePatient={toggleHeatPatient}
              onResetPatient={resetHeatPatient}
              onStartBoth={startBothHeatPatients}
              onStopBoth={stopBothHeatPatients}
            />
          )}
        </main>

        {/* Persistent small educational disclaimer banner at the bottom of every view */}
        <footer
          role="contentinfo"
          className="fixed bottom-0 left-0 right-0 lg:left-72 z-20 bg-[#0A1426]/95 backdrop-blur-sm border-t border-slate-800/90 px-4 py-2"
        >
          <div className="max-w-6xl mx-auto flex items-center justify-center gap-2 text-center">
            <ShieldAlert
              className="w-3.5 h-3.5 text-amber-400 shrink-0 hidden sm:inline"
              aria-hidden="true"
            />
            <p className="text-[11px] sm:text-xs text-slate-300 leading-tight">
              Teaching simulation with virtual devices only. Not a medical device. Must not guide patient care.
            </p>
          </div>
        </footer>
      </div>
    </div>
  );
}
