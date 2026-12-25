import { LaborItem } from "../../data/db";

export interface LaborRateSelectListProps {
  /** Controls the open/close animation and mounting, like SelectList. */
  open: boolean;
  /** Any dismissal: the close button, the scrim, Escape, the swipe — and a pick. */
  onClose: () => void;
  /**
   * The pricebook's labor rates — pass the whole table. The list shows the
   * CONFIRMED ones, A → Z: active ones to pick, inactive ones (disabled) in
   * the empty / no-match states. Review rates never show.
   */
  rates: LaborItem[];
  /** A row was picked. The list closes by itself right after. */
  onSelect: (rate: LaborItem) => void;
  /** The rate already picked, shown with the single-select check. */
  selectedId?: string;
  /**
   * The footer's "Add custom labor rate" — opens the custom labor line form.
   * Leave it out for a user without "Pricebook Create" ≥ Restricted: the
   * footer is then not shown and the empty captions ask for an admin.
   */
  onAddCustom?: () => void;
  /** False drops the taxability caption — the company does not use taxes. Default true. */
  useTaxes?: boolean;
  /**
   * Show the price and cost on the right of each row. Default true. False when
   * the user cannot view job financials (Demo setting "View financials").
   */
  showPrices?: boolean;
  /** Presentation: "auto" (default) picks the dialog ≥ 1024px, else the drawer. */
  breakpoint?: "auto" | "desktop" | "mobile";
}
