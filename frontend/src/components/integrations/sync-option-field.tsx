import { useId } from "react";
import { Checkbox } from "@/components/ui/checkbox.tsx";
import { Label } from "@/components/ui/label.tsx";

export interface SyncOption {
  label: string;
  help: string;
  isOnAtFirst: boolean;
}

interface SyncOptionFieldProps {
  option: SyncOption;
  isOn: boolean;
  disabled: boolean;
  onChange: (isOn: boolean) => void;
}

export function SyncOptionField({ option, isOn, disabled, onChange }: SyncOptionFieldProps) {
  const id = useId();
  return (
    <div className="flex gap-3">
      <Checkbox
        id={id}
        aria-describedby={`${id}-help`}
        checked={isOn}
        disabled={disabled}
        onCheckedChange={(checked) => onChange(checked === true)}
        className="mt-0.5"
      />
      <div className="flex min-w-0 flex-1 flex-col gap-0.5">
        <Label htmlFor={id} className="text-body">{option.label}</Label>
        <p id={`${id}-help`} className="text-small text-fg-tertiary">{option.help}</p>
      </div>
    </div>
  );
}
