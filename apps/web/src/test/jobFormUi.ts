import { fireEvent, screen } from "@testing-library/react";
import type { UserEvent } from "@testing-library/user-event";
import { JOB_FORM_HINTS } from "@/features/jobs/utils/jobFormHints";

const escapeRe = (text: string) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");

/** Matches "Label (required)" however the engine joins the visually hidden word (with or without a space). */
const required = (label: string) => new RegExp(`^${escapeRe(label)}\\s*\\(required\\)$`);
const exact = (label: string) => new RegExp(`^${escapeRe(label)}$`);

/** What the user sees as each control's accessible name, in on-screen (and tab) order. */
export const FORM_CONTROL_NAMES = [
  required("Field name"),
  required("Crop"),
  required("Product name"),
  required("Application rate (gal/acre)"),
  required("Area (acres)"),
  required("Drone model"),
  exact("Tank size (set by drone model)"),
  required("Pilot name"),
  required("Scheduled date"),
  exact("Wind speed (mph) – optional"),
] as const;

export type FormFieldKey =
  | "fieldName"
  | "crop"
  | "productName"
  | "applicationRate"
  | "areaAcres"
  | "droneModel"
  | "pilotName"
  | "scheduledDate"
  | "windMph";

export const FIELD_ACCESSIBLE_NAMES: Record<FormFieldKey, RegExp> = {
  fieldName: required("Field name"),
  crop: required("Crop"),
  productName: required("Product name"),
  applicationRate: required("Application rate (gal/acre)"),
  areaAcres: required("Area (acres)"),
  droneModel: required("Drone model"),
  pilotName: required("Pilot name"),
  scheduledDate: required("Scheduled date"),
  windMph: exact("Wind speed (mph) – optional"),
};

/** The control of a field, found the way a user finds it: by its label. */
export function field(key: FormFieldKey): HTMLInputElement | HTMLSelectElement {
  const name = FIELD_ACCESSIBLE_NAMES[key];
  if (key === "crop" || key === "droneModel") return screen.getByRole("combobox", { name });
  if (key === "scheduledDate") return screen.getByLabelText<HTMLInputElement>(/^Scheduled date/);
  return screen.getByRole("textbox", { name });
}

export const tankSizeInput = () => screen.getByRole("textbox", { name: "Tank size (set by drone model)" });
export const saveButton = () => screen.getByRole("button", { name: /^(Save job|Save changes|Saving…)$/ });
export const cancelLink = () => screen.getByRole("link", { name: "Cancel" });

/** A valid form as the user would type it (drone by its visible name, crop by its name). */
export const VALID_VALUES: Record<FormFieldKey, string> = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  applicationRate: "2.5",
  areaAcres: "120",
  droneModel: "Agras T50",
  pilotName: "Sam Rivera",
  scheduledDate: "2026-12-16",
  windMph: "",
};

/** The JSON body the API should receive for VALID_VALUES. */
export const VALID_BODY = {
  fieldName: "North 40",
  crop: "Corn",
  productName: "Glyphosate",
  applicationRate: 2.5,
  areaAcres: 120,
  droneModel: "T50",
  pilotName: "Sam Rivera",
  scheduledDate: "2026-12-16",
};

/** Waits until both lookups are loaded (their options are on screen). */
export async function waitForFormReady() {
  await screen.findByRole("option", { name: "Corn" });
  await screen.findByRole("option", { name: "Agras T50" });
}

export async function setText(user: UserEvent, key: FormFieldKey, text: string) {
  const input = field(key);
  await user.clear(input);
  if (text !== "") {
    await user.click(input);
    await user.paste(text);
  }
}

/** The native date picker cannot be driven in jsdom, so the value is set the way the browser reports it. */
export function setDate(value: string) {
  fireEvent.change(field("scheduledDate"), { target: { value } });
}

/** Fills every field (defaults to VALID_VALUES) in on-screen order. Waits for the lookups first. */
export async function fillForm(user: UserEvent, values: Partial<Record<FormFieldKey, string>> = {}) {
  await waitForFormReady();
  const all = { ...VALID_VALUES, ...values };
  await setText(user, "fieldName", all.fieldName);
  if (all.crop) await user.selectOptions(field("crop"), all.crop);
  await setText(user, "productName", all.productName);
  await setText(user, "applicationRate", all.applicationRate);
  await setText(user, "areaAcres", all.areaAcres);
  if (all.droneModel) await user.selectOptions(field("droneModel"), all.droneModel);
  await setText(user, "pilotName", all.pilotName);
  setDate(all.scheduledDate);
  await setText(user, "windMph", all.windMph);
}

/** The Error Summary region, found by role. Its name is its heading. */
export const errorSummary = () => screen.getByRole("region", { name: /need attention|needs attention/ });

/** What a field is described by: its hint (if it has one), then the error shown under it (if any). */
export function describedWith(key: FormFieldKey, error?: string): string {
  return [JOB_FORM_HINTS[key], error].filter(Boolean).join(" ");
}
