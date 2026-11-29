"use client";

import { Combobox } from "@base-ui/react/combobox";
import { CheckIcon, ChevronDownIcon } from "lucide-react";
import { Input } from "@/components/ui/input";

type Option = { value: string; label: string };
export function FormCombobox({ id, value, options, onValueChange }: {
  id: string; value: string; options: Option[]; onValueChange: (value: string) => void;
}) {
  return <Combobox.Root items={options} value={options.find(option => option.value === value) ?? null} onValueChange={option => onValueChange(option?.value ?? "")}>
    <div className="relative">
      <Combobox.Input id={id} render={<Input className="pr-9" />} />
      <Combobox.Trigger aria-labelledby={`${id}-label`} className="absolute inset-y-0 right-0 flex w-9 items-center justify-center rounded-r-md focus-visible:outline-2 focus-visible:outline-ring"><ChevronDownIcon className="size-4 opacity-50" /></Combobox.Trigger>
    </div>
    <Combobox.Portal><Combobox.Positioner sideOffset={4} className="z-50">
      <Combobox.Popup data-slot="select-content" className="max-h-[min(20rem,var(--available-height))] w-[var(--anchor-width)] overflow-y-auto rounded-md border bg-popover p-1 text-popover-foreground shadow-md">
        <Combobox.Empty className="p-2 text-sm text-muted-foreground">No options found.</Combobox.Empty>
        <Combobox.List>{(option: Option) => <Combobox.Item key={option.value} value={option} className="relative flex cursor-default items-center rounded-sm py-2 pr-8 pl-2 text-sm outline-none data-[highlighted]:bg-accent data-[highlighted]:text-accent-foreground">
          {option.label}<Combobox.ItemIndicator className="absolute right-2"><CheckIcon className="size-4" /></Combobox.ItemIndicator>
        </Combobox.Item>}</Combobox.List>
      </Combobox.Popup>
    </Combobox.Positioner></Combobox.Portal>
  </Combobox.Root>;
}
