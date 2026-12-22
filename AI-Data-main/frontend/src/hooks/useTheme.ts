import { useSyncExternalStore } from "react";

const listeners = new Set<() => void>();
const isDark = () => document.documentElement.classList.contains("dark");

export function useTheme() {
  const dark = useSyncExternalStore((cb) => (listeners.add(cb), () => listeners.delete(cb)), isDark);
  const toggle = () => {
    document.documentElement.classList.toggle("dark");
    localStorage.setItem("hv-theme", isDark() ? "dark" : "light");
    listeners.forEach((cb) => cb());
  };
  return { dark, toggle };
}
