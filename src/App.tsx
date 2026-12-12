import { AppShell } from "./components/layout/AppShell";
import { useNavigation } from "./hooks/useNavigation";
import { useReminderScheduler } from "./hooks/useReminderScheduler";
import { AuthProvider } from "./hooks/useAuth";
import { CloudSyncProvider } from "./hooks/useCloudSync";
import { CalendarPage } from "./pages/CalendarPage";
import { HomePage } from "./pages/HomePage";
import { ProjectsPage } from "./pages/ProjectsPage";
import { SettingsPage } from "./pages/SettingsPage";
import { TasksPage } from "./pages/TasksPage";

function App() {
  const { activePage, projectId, navigate, navigateToProject } = useNavigation();
  useReminderScheduler();

  let pageContent;

  switch (activePage) {
    case "tasks":
      pageContent = <TasksPage onNavigate={navigate} />;
      break;
    case "projects":
      pageContent = <ProjectsPage onNavigate={navigate} navigateToProject={navigateToProject} projectId={projectId} />;
      break;
    case "calendar":
      pageContent = <CalendarPage navigateToProject={navigateToProject} />;
      break;
    case "settings":
      pageContent = <SettingsPage />;
      break;
    default:
      pageContent = <HomePage onNavigate={navigate} />;
  }

  return (
    <AuthProvider>
      <CloudSyncProvider>
        <AppShell currentPage={activePage} onNavigate={navigate}>
          {pageContent}
        </AppShell>
      </CloudSyncProvider>
    </AuthProvider>
  );
}

export default App;
