import { type ReactNode, useId } from "react";
import { cn } from "../../utils";

type Option = string | { label: string; icon: ReactNode };

export function RadioGroup<T extends string>({
  label,
  options,
  value,
  onChange,
  className,
  optionClassName,
}: {
  label: string;
  options: Record<T, Option>;
  value: T;
  onChange: (value: T) => void;
  className: string;
  optionClassName: string;
}) {
  const name = useId();
  return (
    <fieldset
      className={cn("ui-choice m-0 inline-flex min-w-0 items-center border-0", className)}
      aria-label={label}
    >
      {(Object.keys(options) as T[]).map((key) => {
        const option = options[key];
        const title = typeof option === "string" ? undefined : option.label;
        return (
          <label
            key={key}
            title={title}
            className={cn(
              "relative grid place-items-center whitespace-nowrap select-none",
              optionClassName,
            )}
          >
            <input
              className="absolute inset-0 m-0 cursor-pointer opacity-0"
              type="radio"
              name={name}
              value={key}
              aria-label={title}
              checked={value === key}
              onChange={() => onChange(key)}
            />
            {typeof option === "string" ? option : option.icon}
          </label>
        );
      })}
    </fieldset>
  );
}
