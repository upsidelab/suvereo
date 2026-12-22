import { clsx, type ClassValue } from "clsx"
import { extendTailwindMerge } from "tailwind-merge"

const radii = ["xs", "badge", "nav", "control", "card", "tray", "hero", "composer"]
const roundedSides = ["s", "e", "t", "r", "b", "l", "ss", "se", "ee", "es", "tl", "tr", "br", "bl"]

// Without these, tailwind-merge reads `text-caption` as a colour and drops it next to `text-fg-tertiary`.
const twMerge = extendTailwindMerge({
  extend: {
    classGroups: {
      "font-size": [{ text: ["caption", "small", "body", "chat", "code", "lead", "title", "page", "display"] }],
      shadow: [{ shadow: ["lift", "panel", "raised", "overlay", "button", "tile"] }],
      rounded: [{ rounded: radii }],
      ...Object.fromEntries(roundedSides.map((side) => [`rounded-${side}`, [{ [`rounded-${side}`]: radii }]])),
      h: [{ h: ["topbar", "control", "control-sm"] }],
      w: [{ w: ["sidebar", "content"] }],
      size: [{ size: ["tile", "avatar", "control"] }],
      "max-w": [{ "max-w": ["content"] }],
      duration: [{ duration: ["fast", "base", "moderate", "slow", "slower"] }],
      ease: [{ ease: ["standard", "enter", "exit", "emphasized"] }],
    },
  },
})

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs))
}
