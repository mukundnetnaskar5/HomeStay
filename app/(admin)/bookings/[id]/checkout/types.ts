export type CheckoutState = {
  ok: boolean;
  error: string | null;
  warning: string | null;
};

export const checkoutIdle: CheckoutState = {
  ok: false,
  error: null,
  warning: null,
};
