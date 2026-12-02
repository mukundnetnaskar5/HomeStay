export type BookingState = {
  ok: boolean;
  error: string | null;
  warning: string | null;
};

export const bookingIdle: BookingState = {
  ok: false,
  error: null,
  warning: null,
};
