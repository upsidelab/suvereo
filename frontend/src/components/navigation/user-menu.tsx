import { useState } from "react";
import { useNavigate } from "react-router-dom";
import { ChevronsUpDownIcon, LogOutIcon, LucideIcon, MonitorIcon, MoonIcon, SunIcon } from "lucide-react";
import {
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuItem,
  DropdownMenuLabel,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuSeparator,
  DropdownMenuSub,
  DropdownMenuSubContent,
  DropdownMenuSubTrigger,
  DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu.tsx";
import { Avatar, AvatarFallback } from "@/components/ui/avatar.tsx";
import { SidebarMenuButton } from "@/components/ui/sidebar.tsx";
import { ApiClient } from "@/lib/api.ts";
import { authenticationProviderInstance } from "@/lib/authentication-provider.ts";
import { displayName, initialsOf } from "@/lib/people.ts";
import { setThemePreference, ThemePreference, themePreference } from "@/lib/theme.ts";
import { Account } from "@/lib/types.ts";
import { useApplicationContext } from "@/lib/use-application-context.ts";

const api = new ApiClient(authenticationProviderInstance);

const THEMES: Record<ThemePreference, { label: string; icon: LucideIcon }> = {
  light: { label: "Light", icon: SunIcon },
  dark: { label: "Dark", icon: MoonIcon },
  system: { label: "System", icon: MonitorIcon },
};

function roleLine({ isAdmin, roles }: Account, dataSetId: number | null): string {
  if (isAdmin) {
    return "Admin";
  }
  const names = [
    ...roles.filter(({ dataSet }) => dataSet?.id === dataSetId),
    ...roles.filter(({ dataSet }) => dataSet === null),
  ].map(({ name }) => name);
  return [...new Set(names)].join(", ");
}

export function UserMenu() {
  const navigate = useNavigate();
  const { account, dataSetId } = useApplicationContext()!;
  const [theme, setTheme] = useState(themePreference);
  const ThemeIcon = THEMES[theme].icon;

  if (!account) {
    return null;
  }

  const name = displayName(account);
  const secondLine = roleLine(account, dataSetId) || (name === account.email ? null : account.email);

  const logOut = async () => {
    await api.logout();
    authenticationProviderInstance.logout();
    navigate("/login");
  };

  const chooseTheme = (preference: string) => {
    setThemePreference(preference as ThemePreference);
    setTheme(preference as ThemePreference);
  };

  return (
    <DropdownMenu onOpenChange={() => setTheme(themePreference())}>
      <DropdownMenuTrigger asChild>
        <SidebarMenuButton size="lg" tooltip={name}>
          <Avatar aria-hidden="true" tone={account.isAdmin ? "brand" : "neutral"}>
            <AvatarFallback>{initialsOf(account)}</AvatarFallback>
          </Avatar>
          <span className="flex min-w-0 flex-1 flex-col">
            <span className="truncate text-small font-medium text-fg-primary">{name}</span>
            {secondLine && <span className="truncate text-caption text-fg-tertiary">{secondLine}</span>}
          </span>
          <ChevronsUpDownIcon />
        </SidebarMenuButton>
      </DropdownMenuTrigger>
      <DropdownMenuContent side="top" align="start" className="w-52">
        <DropdownMenuLabel className="flex flex-col">
          <span className="truncate text-small text-fg-primary">{name}</span>
          {name !== account.email && <span className="truncate font-normal">{account.email}</span>}
        </DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuSub>
          <DropdownMenuSubTrigger>
            <ThemeIcon />
            <span className="flex-1">Theme</span>
            <span className="text-caption text-fg-tertiary">{THEMES[theme].label}</span>
          </DropdownMenuSubTrigger>
          <DropdownMenuSubContent className="w-40">
            <DropdownMenuRadioGroup value={theme} onValueChange={chooseTheme}>
              {Object.entries(THEMES).map(([preference, { label, icon: Icon }]) => (
                <DropdownMenuRadioItem key={preference} value={preference}>
                  <Icon />
                  {label}
                </DropdownMenuRadioItem>
              ))}
            </DropdownMenuRadioGroup>
          </DropdownMenuSubContent>
        </DropdownMenuSub>
        <DropdownMenuSeparator />
        <DropdownMenuItem onSelect={logOut}>
          <LogOutIcon />
          Log out
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
