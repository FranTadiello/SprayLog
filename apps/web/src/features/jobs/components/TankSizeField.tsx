import { ReadOnlyField } from "@/components/ui";
import { formatTankSize } from "../utils/jobForm";

interface TankSizeFieldProps {
  /** Tank capacity of the chosen drone model; undefined while none is chosen. */
  tankGal: number | undefined;
  className?: string;
}

/** Figma read-only "Tank size (set by drone model)": derived, never submitted, never editable. */
export function TankSizeField({ tankGal, className }: TankSizeFieldProps) {
  return (
    <ReadOnlyField
      label="Tank size (set by drone model)"
      value={formatTankSize(tankGal)}
      {...(className ? { className } : {})}
    />
  );
}
