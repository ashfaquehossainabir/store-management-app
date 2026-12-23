import { Banknote, Clock, CreditCard, Landmark, Smartphone } from 'lucide-react';

export const PAYMENT_METHODS = [
  { value: 'cash', label: 'Cash', Icon: Banknote },
  { value: 'card', label: 'Card', Icon: CreditCard },
  { value: 'mobile-banking', label: 'Mobile', Icon: Smartphone },
  { value: 'bank-transfer', label: 'Bank', Icon: Landmark },
  { value: 'due', label: 'Due', Icon: Clock },
];

/** Ways money can actually change hands (everything except "due"). */
export const MONEY_METHODS = PAYMENT_METHODS.filter((m) => m.value !== 'due');

export const paymentLabel = (value) => PAYMENT_METHODS.find((m) => m.value === value)?.label || value;
