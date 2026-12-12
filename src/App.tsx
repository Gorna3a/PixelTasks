import { useEffect, useState } from "react";
import { AppShell } from "./components/layout/AppShell";
import { useNavigation } from "./hooks/useNavigation";
import { useReminderScheduler } from "./hooks/useReminderScheduler";
import { AuthProvider, useAuth } from "./hooks/useAuth";
import { CloudSyncProvider } from "./hooks/useCloudSync";
import { CalendarPage } from "./pages/CalendarPage";
import { HomePage } from "./pages/HomePage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TasksPage } from "./pages/TasksPage";
import { WelcomePage } from "./pages/WelcomePage";
import { LoginPage } from "./pages/LoginPage";
import { SignupPage } from "./pages/SignupPage";
import { ProfilePage } from "./pages/ProfilePage";
import { loadAccountMode, saveAccountMode, type AccountMode } from "./services/accountModeService";

function LoadingScreen() {
  return (
    <div className="flex min-h-screen items-center justify-center bg-page px-4 text-fg">
      <div className="border-[3px] border-line bg-surface px-6 py-5 shadow-pixel">
        <p className="font-pixel text-[11px] uppercase tracking-[0.06em]">PixelTasks</p>
        <p className="mt-3 font-display text-[9px] uppercase tracking-wider text-muted">Loading workspace...</p>
      </div>
    </div>
  );
}

function RoutedApp() {
  const { route, navigate, navigateToAuth, navigateToProject } = useNavigation();
  const { user, loading: authLoading } = useAuth();
  const [accountMode, setAccountMode] = useState<AccountMode | null>(null);
  useReminderScheduler();

  useEffect(() => {
    void loadAccountMode().then(setAccountMode).catch(() => setAccountMode("unset"));
  }, []);

  useEffect(() => {
    if (user && accountMode !== "cloud") {
      setAccountMode("cloud");
      void saveAccountMode("cloud");
    }
  }, [user, accountMode]);

  if (authLoading || accountMode === null) return <LoadingScreen />;

  const inAuth = route.kind === "auth";
  const isAuthed = !!user;
  const canEnterApp = isAuthed || accountMode === "local";

  // Unauthenticated users may visit auth screens (welcome/login/signup) even in local mode.
  if (!isAuthed && inAuth) {
    if (route.page === "login") {
      return <LoginPage onNavigateAuth={navigateToAuth} onNavigateApp={navigate} onLocal={() => { void saveAccountMode("local"); setAccountMode("local"); navigate("home"); }} />;
    }
    if (route.page === "signup") {
      return <SignupPage onNavigateAuth={navigateToAuth} onNavigateApp={navigate} />;
    }
    return <WelcomePage onNavigateAuth={navigateToAuth} onContinueLocal={async () => { await saveAccountMode("local"); setAccountMode("local"); navigate("home"); }} />;
  }

  // Signed out users with no local mode must see welcome.
  if (!canEnterApp) {
    window.location.hash = "#/welcome";
    return <LoadingScreen />;
  }

  // Authenticated users should not stay on auth screens.
  if (isAuthed && inAuth) {
    window.location.hash = "#/home";
    return <LoadingScreen />;
  }

  if (route.kind !== "app") {
    window.location.hash = "#/home";
    return <LoadingScreen />;
  }

  let pageContent;
  switch (route.page) {
    case "tasks":
      pageContent = <TasksPage onNavigate={navigate} />;
      break;
    case "projects":
      pageContent = <ProjectsPage onNavigate={navigate} navigateToProject={navigateToProject} projectId={route.projectId} />;
      break;
    case "calendar":
      pageContent = <CalendarPage navigateToProject={navigateToProject} />;
      break;
    case "settings":
      pageContent = <SettingsPage />;
      break;
    case "profile":
      pageContent = <ProfilePage onNavigate={navigate} onNavigateAuth={navigateToAuth} onSignedOut={async () => { await saveAccountMode("unset"); setAccountMode("unset"); navigateToAuth("welcome"); }} />;
      break;
    default:
      pageContent = <HomePage onNavigate={navigate} />;
  }

  return (
    <AppShell currentPage={route.page} onNavigate={navigate}>
      {pageContent}
    </AppShell>
  );
}

function App() {
  return (
    <AuthProvider>
      <CloudSyncProvider>
        <RoutedApp />
      </CloudSyncProvider>
    </AuthProvider>
  );
}

export default App;
