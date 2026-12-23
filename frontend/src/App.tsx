import { useEffect } from "react";
import './App.css'
import { closeChats } from "@/components/conversation-view/open-chats.ts";
import { ApplicationContextProvider } from "@/components/util/application-context-provider.tsx";
import { AppShell } from "@/components/navigation/app-shell.tsx";

function App() {
  useEffect(() => closeChats, []);

  return (
    <ApplicationContextProvider>
      <AppShell />
    </ApplicationContextProvider>
  )
}

export default App
