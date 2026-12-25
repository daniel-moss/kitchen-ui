import { ChargeItem } from "../../../data/db";

export interface DiscountSelectListProps {
  /** Controls the open/close animation and mounting, like SelectList. */
  open: boolean;
  /** Any dismissal: the close button, the scrim, Escape, the swipe — and a pick. */
  onClose: () => void;
  /**
   * The pricebook's discounts. The list keeps only the CONFIRMED, active
   * ones and sorts them by name — pass the whole table.
   */
  discounts: ChargeItem[];
  /** A row was picked. The list closes by itself right after. */
  onSelect: (discount: ChargeItem) => void;
  /** The discount already picked, shown with the single-select check. */
  selectedId?: string;
  /**
   * The footer's "Add discount" — opens the "New discount" form. Leave it out for
   * a user without the pricebook permission: the footer is then not shown at
   * all ("Only shown if a user has required permissions").
   */
  onAddDiscount?: () => void;
  /** Presentation: "auto" (default) picks the dialog ≥ 1024px, else the drawer. */
  /**
   * Show the price and cost on the right of each row. Default true. False when
   * the user cannot view job financials (Demo setting "View financials").
   */
  showPrices?: boolean;
  breakpoint?: "auto" | "desktop" | "mobile";
}
