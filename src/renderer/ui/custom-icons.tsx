import type { IconProps } from "@nebutra/icons";
import { forwardRef } from "react";

export const PencilOff = forwardRef<SVGSVGElement, IconProps>(function PencilOff(
  { size = 16, width = size, height = size, ...props },
  ref,
) {
  return (
    <svg
      ref={ref}
      aria-hidden="true"
      xmlns="http://www.w3.org/2000/svg"
      width={width}
      height={height}
      viewBox="0 0 16 16"
      fill="none"
      {...props}
    >
      <path
        fill="currentColor"
        d="M3.102 4.162 4.162 3.102 12.898 11.838 11.838 12.898Z
           M7.56 4.38 11.75.19 15.81 4.25 11.62 8.44 10.56 7.38 13.69 4.25 11.75 2.31 8.62 5.44Z
           M4.38 7.56 1.098 10.841A3.75 3.75 0 0 0 0 13.493V16h2.507a3.75 3.75 0 0 0 2.652-1.098L8.44 11.62 7.38 10.56 4.098 13.841A2.25 2.25 0 0 1 2.507 14.5H1.5v-1.007a2.25 2.25 0 0 1 .659-1.591L5.44 8.62Z"
      />
    </svg>
  );
});
