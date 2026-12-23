import './App.css'
import { ApplicationContextProvider } from "@/components/util/application-context-provider.tsx";
import { AppShell } from "@/components/navigation/app-shell.tsx";

function App() {
  return (
    <ApplicationContextProvider>
      <AppShell />
    </ApplicationContextProvider>
  )
}

export default App
