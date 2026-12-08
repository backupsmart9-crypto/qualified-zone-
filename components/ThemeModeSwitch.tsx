import React from "react";
import { Moon, Sun } from "lucide-react";
import { useThemeMode } from "../helpers/themeMode";
import { Button } from "./Button";
export const ThemeModeSwitch = () => {
  const { mode, switchToDarkMode, switchToLightMode } = useThemeMode();
  const dark = mode === "dark" || (mode === "auto" && typeof window !== "undefined" && window.matchMedia("(prefers-color-scheme: dark)").matches);
  return <Button variant="ghost" size="icon-md" aria-label="Ubah tema" title="Ubah tema" onClick={() => dark ? switchToLightMode() : switchToDarkMode()}>{dark ? <Sun size={18}/> : <Moon size={18}/>}</Button>;
};