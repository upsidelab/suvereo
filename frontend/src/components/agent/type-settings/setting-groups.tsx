import { Fragment, ReactNode } from "react";
import { joined } from "@/lib/text.ts";
import { cn } from "@/lib/utils.ts";
import { SettingBox, SettingField, SettingGroup } from "./setting-fields.ts";

interface SettingGroupsProps {
  groups: SettingGroup[];
  renderFields: (fields: SettingField[]) => ReactNode;
}

function ToolBox({ box: { title, usedBy }, children }: { box: SettingBox; children: ReactNode }) {
  return (
    <div role="group" aria-label={title} className="rounded-card border border-line-hairline p-4">
      <h4 className="break-words text-body font-medium text-fg-primary">{title}</h4>
      {usedBy.length > 0 && <p className="mt-0.5 break-words text-small text-fg-secondary">Used by {joined(usedBy, "and")}</p>}
      <div className="mt-4">{children}</div>
    </div>
  );
}

/** The settings of a type in their groups, each with a heading when there is more than one. */
export function SettingGroups({ groups, renderFields }: SettingGroupsProps) {
  return groups.map(({ title, boxes }, index) => (
    <section key={title} className={cn("flex flex-col gap-3", index > 0 && "mt-5 border-t border-line-hairline pt-5")}>
      {groups.length > 1 && <h3 className="text-small text-fg-tertiary">{title}</h3>}
      {boxes.map((box) => box.title
        ? <ToolBox key={box.key} box={box}>{renderFields(box.fields)}</ToolBox>
        : <Fragment key={box.key}>{renderFields(box.fields)}</Fragment>)}
    </section>
  ));
}
