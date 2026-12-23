import { readStored, writeStored } from "@/lib/storage.ts"

export type ThemePreference = "light" | "dark" | "system"

// index.html reads the same key to set the theme before the first paint.
const STORAGE_KEY = "suvereo.theme"

const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)")

export function themePreference(): ThemePreference {
  const stored = readStored(STORAGE_KEY)
  return stored === "light" || stored === "dark" ? stored : "system"
}

export function setThemePreference(preference: ThemePreference): void {
  writeStored(STORAGE_KEY, preference === "system" ? null : preference)
  applyTheme(preference)
}

export function followThemeChanges(): void {
  systemPrefersDark.addEventListener("change", () => applyTheme(themePreference()))
  window.addEventListener("storage", (event) => {
    if (event.key === STORAGE_KEY || event.key === null) {
      applyTheme(themePreference())
    }
  })
}

function applyTheme(preference: ThemePreference): void {
  const dark = preference === "dark" || (preference === "system" && systemPrefersDark.matches)
  document.documentElement.dataset.theme = dark ? "dark" : "light"
}
