import { ReactNode } from "react";
import { cn } from "@/lib/utils.ts";
import { Illustration, IllustrationScene } from "@/components/util/illustration.tsx";

type EmptyStateVisual =
  | { illustration?: IllustrationScene; icon?: never }
  | { icon?: ReactNode; illustration?: never };

export type EmptyStateProps = EmptyStateVisual & {
  title: string;
  description?: ReactNode;
  children?: ReactNode;
  className?: string;
};

export function EmptyState({ title, description, illustration, icon, children, className }: EmptyStateProps) {
  return (
    <div className={cn("flex flex-col items-center gap-4 px-8 py-12 text-center", className)}>
      {illustration && <Illustration scene={illustration} />}
      {icon && (
        <div className="flex size-tile items-center justify-center rounded-control bg-surface-tray text-icon [&_svg]:size-4">
          {icon}
        </div>
      )}
      <div className="flex w-full max-w-sm flex-col items-center gap-1 [&>*]:max-w-full [&>*]:break-words">
        <h2 className="text-lead font-semibold text-fg-primary">{title}</h2>
        {description && <p className="text-small text-fg-secondary">{description}</p>}
      </div>
      {children && <div className="flex gap-2">{children}</div>}
    </div>
  );
}
