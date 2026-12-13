"use client";

import { Moon, Sun } from "lucide-react";
import { useTheme } from "next-themes";
import { Button } from "@/components/ui/button";
import { useSyncExternalStore } from "react";

const emptySubscribe = () => () => {};

export function ThemeToggle() {
  const { theme, setTheme, resolvedTheme } = useTheme();
  const mounted = useSyncExternalStore(emptySubscribe, () => true, () => false);

  const current = mounted ? (theme === "system" ? resolvedTheme : theme) : "dark";

  return (
    <Button
      variant="ghost"
      size="icon"
      aria-label={current === "dark" ? "Switch to light theme" : "Switch to dark theme"}
      onClick={() => setTheme(current === "dark" ? "light" : "dark")}
      className="text-muted-foreground hover:text-foreground"
    >
      {mounted && current === "light" ? <Sun className="h-5 w-5" /> : <Moon className="h-5 w-5" />}
    </Button>
  );
}
