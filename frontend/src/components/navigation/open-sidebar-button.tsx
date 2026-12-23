import { PanelLeftOpenIcon } from "lucide-react";
import { Button } from "@/components/ui/button.tsx";
import { useSidebar } from "@/components/ui/sidebar.tsx";

/** On a phone the sidebar is a sheet, which every header has to open. */
export function OpenSidebarButton() {
  const { isMobile, toggleSidebar } = useSidebar();
  if (!isMobile) return null;

  return (
    <Button variant="ghost" size="icon-sm" onClick={toggleSidebar} aria-label="Open sidebar" className="text-icon">
      <PanelLeftOpenIcon />
    </Button>
  );
}
