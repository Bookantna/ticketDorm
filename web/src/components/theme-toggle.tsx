import { MonitorIcon, MoonIcon, SunIcon } from "@phosphor-icons/react";
import { setThemePref, useResolvedTheme, useThemePref, type ThemePref } from "../lib/theme";
import { Segmented } from "./ui";

/** Single button that flips light/dark. Used in headers. */
export function ThemeToggle({ className }: { className?: string }) {
  const theme = useResolvedTheme();
  const next = theme === "dark" ? "light" : "dark";
  return (
    <button
      type="button"
      onClick={() => setThemePref(next)}
      aria-label={`Switch to ${next} theme`}
      title={`Switch to ${next} theme`}
      data-testid="theme-toggle"
      className={
        "inline-flex size-9 items-center justify-center rounded-full text-ink transition-colors hover:bg-surface-2 " +
        (className ?? "")
      }
    >
      {theme === "dark" ? <SunIcon className="size-[18px]" /> : <MoonIcon className="size-[18px]" />}
    </button>
  );
}

/** Three-way picker for the settings page. */
export function ThemePicker() {
  const pref = useThemePref();
  return (
    <Segmented<ThemePref>
      label="Theme"
      value={pref}
      onChange={setThemePref}
      options={[
        { value: "system", label: <><MonitorIcon className="size-4" aria-hidden /> System</> },
        { value: "light", label: <><SunIcon className="size-4" aria-hidden /> Light</> },
        { value: "dark", label: <><MoonIcon className="size-4" aria-hidden /> Dark</> },
      ]}
    />
  );
}
