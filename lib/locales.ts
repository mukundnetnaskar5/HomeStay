/** Supported content/UI languages. Marathi and Hindi aid AI voice matching. */
export const LOCALES = [
  { code: "en", label: "English" },
  { code: "hi", label: "Hindi (हिंदी)" },
  { code: "mr", label: "Marathi (मराठी)" },
] as const;

export type LocaleCode = (typeof LOCALES)[number]["code"];

export const MENU_CATEGORIES = [
  { value: "breakfast", label: "Breakfast" },
  { value: "lunch", label: "Lunch" },
  { value: "dinner", label: "Dinner" },
  { value: "beverage", label: "Beverage" },
  { value: "other", label: "Other" },
] as const;

export const SERVICE_UNITS = [
  { value: "per_person", label: "Per person" },
  { value: "per_item", label: "Per item" },
  { value: "flat", label: "Flat" },
] as const;
