import type { IconProps } from "@nebutra/icons";
import { forwardRef, useId } from "react";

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

type PlugProps = IconProps & { "data-count"?: number | string };

export const Plug = forwardRef<SVGSVGElement, PlugProps>(function Plug(
  { size = 16, width = size, height = size, ...props },
  ref,
) {
  const maskId = useId();
  const count = props["data-count"]?.toString();
  const badgeWidth = count?.length === 1 ? 8 : 9.5;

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
      {/* Cut the digits and badge gap out of the ink so any background shows through. */}
      <mask id={maskId}>
        <path
          transform={count ? "translate(8.1 5.65) rotate(45)" : "translate(9.5 6.5) rotate(45)"}
          stroke="white"
          strokeWidth="1.5"
          d="M-2.25-4.8V0M2.25-4.8V0M-5.5 0h11M-4 0v2a4 4 0 0 0 8 0V0M0 6v4.5"
        />
        {count && (
          <g transform={`translate(${16 - badgeWidth} 8)`}>
            <rect
              width={badgeWidth}
              height="8"
              rx="4"
              fill="white"
              stroke="black"
              strokeWidth="1.5"
              paintOrder="stroke"
            />
            <text
              x={badgeWidth / 2}
              y="6.2"
              fill="black"
              fontFamily="var(--font-sans, sans-serif)"
              fontSize="6.2"
              fontWeight="700"
              letterSpacing="0"
              textAnchor="middle"
              textLength={count.length > 1 ? 6.75 : undefined}
              lengthAdjust="spacingAndGlyphs"
            >
              {count}
            </text>
          </g>
        )}
      </mask>
      <rect width="16" height="16" fill="currentColor" mask={`url(#${maskId})`} />
    </svg>
  );
});
