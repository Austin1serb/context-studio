import { type ClassValue, clsx } from "clsx";
import { extendTailwindMerge } from "tailwind-merge";

const twMerge = extendTailwindMerge({
  extend: {
    theme: {
      // Register semantic font sizes so text-color overrides cannot remove their size classes.
      text: [
        "hero",
        "title",
        "heading",
        "subtitle",
        "lead",
        "body",
        "body-sm",
        "caption",
        "caption-sm",
        (value: string) => /^(?:heading|button|label|copy)-\d+(?:-mono)?$/.test(value),
      ],
      // Let component spacing overrides replace semantic spacing utilities.
      spacing: ["section", "gutter", "content", "icon-small", "icon-inline", "icon-control"],
      radius: ["control", "panel"],
    },
  },
});

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

// Mark class strings outside JSX for Biome's Tailwind sorting.
export const tw = <T extends string>(classes: T): T => classes;
