import * as React from "react"
import { CheckIcon, ChevronDownIcon } from "lucide-react"

import { selectTriggerStyles } from "@/components/ui/select"
import { cn } from "@/lib/utils"
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover"
import { Command, CommandEmpty, CommandGroup, CommandInput, CommandItem, CommandList } from "@/components/ui/command"

interface SearchableSelectProps
  extends Omit<React.ComponentPropsWithoutRef<"button">, "value" | "onChange"> {
  value?: string
  onChange: (value: string) => void
  options?: string[]
  placeholder?: string
  searchPlaceholder?: string
  emptyText?: string
}

export const SearchableSelect = React.forwardRef<HTMLButtonElement, SearchableSelectProps>(({
  value,
  onChange,
  options = [],
  placeholder,
  searchPlaceholder = "Search...",
  emptyText = "No results found.",
  disabled,
  className,
  ...props
}, ref) => {
  const [open, setOpen] = React.useState(false)

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild disabled={disabled}>
        <button
          {...props}
          ref={ref}
          type="button"
          role="combobox"
          aria-expanded={open}
          className={cn(selectTriggerStyles, className)}
        >
          <span className={cn("text-left", !value && "text-fg-placeholder")}>{value || placeholder}</span>
          <ChevronDownIcon className="h-4 w-4" />
        </button>
      </PopoverTrigger>
      <PopoverContent className="w-[--radix-popover-trigger-width] p-0" align="start">
        <Command>
          <CommandInput placeholder={searchPlaceholder} />
          <CommandList>
            <CommandEmpty>{emptyText}</CommandEmpty>
            <CommandGroup>
              {options.map((option) => (
                <CommandItem
                  key={option}
                  value={option}
                  onSelect={() => {
                    onChange(option)
                    setOpen(false)
                  }}
                >
                  {option}
                  <CheckIcon className={cn("ml-auto h-4 w-4 text-icon", option === value ? "opacity-100" : "opacity-0")} />
                </CommandItem>
              ))}
            </CommandGroup>
          </CommandList>
        </Command>
      </PopoverContent>
    </Popover>
  )
})
SearchableSelect.displayName = "SearchableSelect"
