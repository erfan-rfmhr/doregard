import { cn } from "../../lib/utils";

const variants = {
  default: "primary",
  secondary: "secondary",
  outline: "vibe-button-outline",
};

const sizes = {
  md: "button",
  lg: "button vibe-button-large",
  icon: "icon-button",
};

// VibeFarsi Button adapted to the project's Turquoise utilities and links.
export function Button({ className, variant = "default", size = "md", href, type = "button", ...props }) {
  const classes = cn(sizes[size], variants[variant], className);
  if (href) return <a href={href} className={classes} {...props} />;
  return <button type={type} className={classes} {...props} />;
}
