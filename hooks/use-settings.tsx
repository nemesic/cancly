import {
  createContext,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from "react";
import { useColorScheme } from "react-native";

import {
  DEFAULT_SETTINGS,
  loadSettings,
  primeCache,
  saveSettings,
  type Currency,
  type Settings,
} from "@/lib/settings";
import { ACCENT, makePalette, type Palette, type ThemeMode } from "@/lib/theme";

interface SettingsState extends Settings {
  colors: Palette;
  hydrated: boolean;
  settingsOpen: boolean;
  setThemeMode: (m: ThemeMode) => void;
  setAccent: (c: string) => void;
  setCurrency: (c: Currency) => void;
  setReminderDays: (r: number) => void;
  setNotifications: (b: boolean) => void;
  setTouristMode: (b: boolean) => void;
  openSettings: () => void;
  closeSettings: () => void;
}

const Ctx = createContext<SettingsState | null>(null);

export function SettingsProvider({ children }: { children: React.ReactNode }) {
  const system = useColorScheme();
  const [settings, setSettings] = useState<Settings>(DEFAULT_SETTINGS);
  const [hydrated, setHydrated] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const loaded = useRef(false);

  useEffect(() => {
    loadSettings().then((s) => {
      setSettings(s);
      setHydrated(true);
      loaded.current = true;
    });
  }, []);

  useEffect(() => {
    if (loaded.current) saveSettings(settings);
    else primeCache(settings);
  }, [settings]);

  const resolved: "dark" | "light" =
    settings.themeMode === "auto"
      ? system === "light"
        ? "light"
        : "dark"
      : settings.themeMode;

  const colors = useMemo(() => makePalette(resolved, ACCENT), [resolved]);

  const value = useMemo<SettingsState>(() => {
    const patch = (p: Partial<Settings>) =>
      setSettings((prev) => ({ ...prev, ...p }));
    return {
      ...settings,
      colors,
      hydrated,
      settingsOpen,
      setThemeMode: (themeMode) => patch({ themeMode }),
      setAccent: (accent) => patch({ accent }),
      setCurrency: (currency) => patch({ currency }),
      setReminderDays: (reminderDays) => patch({ reminderDays }),
      setNotifications: (notifications) => patch({ notifications }),
      setTouristMode: (touristMode) => patch({ touristMode }),
      openSettings: () => setSettingsOpen(true),
      closeSettings: () => setSettingsOpen(false),
    };
  }, [settings, colors, hydrated, settingsOpen]);

  return <Ctx.Provider value={value}>{children}</Ctx.Provider>;
}

export function useSettings(): SettingsState {
  const v = useContext(Ctx);
  if (!v) throw new Error("useSettings must be used within SettingsProvider");
  return v;
}

export function useMoney() {
  const { currency } = useSettings();
  return (n: number, decimals = 2, cur?: Currency) => {
    const rounded = Math.round(n * 100) / 100;
    const isWhole = Number.isInteger(rounded);
    const min = decimals === 0 ? 0 : isWhole ? 0 : decimals;
    return `${cur ?? currency}${rounded.toLocaleString("en-US", {
      minimumFractionDigits: min,
      maximumFractionDigits: decimals,
    })}`;
  };
}
