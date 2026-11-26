import { cn } from "../../lib/utils";

// VibeFarsi Card uses the existing Turquoise surface tokens.
export function Card({ className, ...props }) {
  return <div className={cn("surface vibe-card", className)} {...props} />;
}
