export type EntryState = {
  ok: boolean;
  error: string | null;
  warning: string | null;
};

export const entryIdle: EntryState = {
  ok: false,
  error: null,
  warning: null,
};
