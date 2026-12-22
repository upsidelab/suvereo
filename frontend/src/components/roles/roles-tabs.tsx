import { ReactNode } from "react";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs.tsx";

export type RolesTab = "global-roles" | "data-set-roles" | "groups";

export const TAB_PARAM = "tab";
export const DEFAULT_ROLES_TAB: RolesTab = "global-roles";

const TABS: { key: RolesTab; label: string; description: string }[] = [
  {
    key: "global-roles",
    label: "Global Roles",
    description: "A global role carries permissions that apply everywhere, across every data set. Grant one to a "
      + "user or service account directly, or to a group so that everyone inside it holds it."
  },
  {
    key: "data-set-roles",
    label: "Data Set Roles",
    description: "A data set role carries permissions that apply only on the data sets it is granted on. Grant it "
      + "to a user or service account directly, or to a group, separately on each data set."
  },
  {
    key: "groups",
    label: "Groups",
    description: "A group holds users and service accounts, and no permissions of its own. Grant it a global "
      + "role or a data set role and every member holds it — add someone later and they hold it too."
  },
];

export interface RolesTabsProps {
  active: RolesTab;
  onChange: (tab: RolesTab) => void;
  content: Record<RolesTab, ReactNode>;
}

export function RolesTabs({ active, onChange, content }: RolesTabsProps) {
  return (
    <Tabs activationMode="manual" value={active} onValueChange={(tab) => onChange(tab as RolesTab)}>
      <TabsList variant="line" className="mb-6">
        {TABS.map((tab) => (
          <TabsTrigger key={tab.key} value={tab.key}>{tab.label}</TabsTrigger>
        ))}
      </TabsList>
      {TABS.map((tab) => (
        <TabsContent key={tab.key} value={tab.key}>
          <p className="mb-6 text-body text-fg-tertiary">{tab.description}</p>
          {content[tab.key]}
        </TabsContent>
      ))}
    </Tabs>
  );
}
