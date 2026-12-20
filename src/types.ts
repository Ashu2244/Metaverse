export type MenuItem = {
  id: string;
  name: string;
  description: string;
  prices: { label: string; priceInr: number }[];
  category: string;
  subcategory?: string;
  imageGradient: string;
  spicy?: boolean;
  veg: boolean;
  kind?: "drink" | "starter" | "main" | "dessert";
};

export type CartLine = {
  item: MenuItem;
  qty: number;
  priceInr: number;
  priceLabel: string;
};

export type CheckoutPayload = {
  customerName: string;
  phone: string;
  addressLine: string;
  city: string;
  pin: string;
  notes: string;
};
