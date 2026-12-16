export type ThemePreference = "light" | "dark" | "system"

// index.html reads the same key to set the theme before the first paint.
const STORAGE_KEY = "suvereo.theme"

const systemPrefersDark = window.matchMedia("(prefers-color-scheme: dark)")

export function themePreference(): ThemePreference {
  try {
    const stored = localStorage.getItem(STORAGE_KEY)
    return stored === "light" || stored === "dark" ? stored : "system"
  } catch {
    return "system"
  }
}

export function setThemePreference(preference: ThemePreference): void {
  try {
    if (preference === "system") {
      localStorage.removeItem(STORAGE_KEY)
    } else {
      localStorage.setItem(STORAGE_KEY, preference)
    }
  } catch {
    // Storage can be blocked; the choice then lasts until the page reloads.
  }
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
