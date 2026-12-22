import { ArrowUpRightIcon, BookOpenIcon, CircleHelpIcon, CodeIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { SidebarMenuButton } from "@/components/ui/sidebar.tsx";

const LINKS = [
  { title: "Suvereo docs", href: "https://upsidelab.io/suvereo/docs", icon: BookOpenIcon },
  { title: "API reference", href: `${import.meta.env.VITE_API_BASE}/api/docs`, icon: CodeIcon },
];

export function HelpMenu() {
  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton tooltip="Help & docs">
          <CircleHelpIcon />
          <span className="truncate">Help & docs</span>
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-52">
        {LINKS.map(({ title, href, icon: Icon }) => (
          <DropdownMenuItem key={title} asChild>
            <a href={href} target="_blank" rel="noopener noreferrer">
              <Icon />
              <span className="flex-1">{title}</span>
              <ArrowUpRightIcon className="size-3.5" />
            </a>
          </DropdownMenuItem>
        ))}
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
