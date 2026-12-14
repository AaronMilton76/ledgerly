"use client";

import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";

export type SelectOption = { value: string; label: string };

type Props = {
  id?: string;
  /** Form field name: the chosen value is submitted with the form under this name. */
  name?: string;
  options: SelectOption[];
  defaultValue?: string;
  value?: string;
  onValueChange?: (value: string) => void;
  placeholder?: string;
  className?: string;
  "aria-invalid"?: boolean;
};

/** A labelled dropdown that works inside regular <form>s (wraps the shadcn/Base UI Select). */
export function FormSelect({
  id,
  name,
  options,
  defaultValue,
  value,
  onValueChange,
  placeholder = "Select…",
  className,
  ...rest
}: Props) {
  return (
    <Select
      name={name}
      items={options}
      defaultValue={defaultValue}
      value={value}
      onValueChange={(v) => onValueChange?.(String(v ?? ""))}
    >
      <SelectTrigger id={id} className={className ?? "w-full"} aria-invalid={rest["aria-invalid"]}>
        <SelectValue placeholder={placeholder} />
      </SelectTrigger>
      <SelectContent>
        {options.map((o) => (
          <SelectItem key={o.value} value={o.value}>
            {o.label}
          </SelectItem>
        ))}
      </SelectContent>
    </Select>
  );
}
