import { useEffect, useState } from "react";
import clsx from "clsx";

import Chip from "../../../components/Chip/Chip";
import HoverTooltip from "../../../components/Tooltip/HoverTooltip";
import { CatalogLink } from "../../../data/db";

import styles from "./CodeSuggestions.module.scss";

// THE CODE SUGGESTION CHIPS under "Barcode or QR code" (Figma 3167-27861 /
// "Code Chip" 3412-23309, 2026-12-21; production `BarcodeSuggestions`).
//
//   - Shown only when the field is EMPTY and the product links to a CONNECTED
//     catalog item that has a barcode. The caller hides it for a filled field.
//   - One chip per code: two catalogs with the same code are one chip, and its
//     tooltip names both.
//   - A click fills the field (so the chips go); clearing the field brings
//     them back.
//   - Chip md, max 160px, the code truncates. The tooltip — catalog name(s),
//     the full code and, for a taken code, "Already registered to …" — each
//     part on its own line, centered. No tooltip on touch devices (Daniel).
//   - A code ANOTHER product holds is a disabled chip. The product's own saved
//     code (the field was just cleared) stays enabled, with no message.
//   - While the "is it taken?" check runs, the chips show the Chip's own
//     loading state.

export interface CodeSuggestion {
  code: string;
  /** Every connected catalog that carries the code. */
  catalogNames: string[];
}

/** One suggestion per distinct code among the CONNECTED links that have one. */
export function codeSuggestionsOf(links: CatalogLink[]): CodeSuggestion[] {
  const suggestions: CodeSuggestion[] = [];
  for (const link of links) {
    if (!link.isConnected || link.barcode === "") continue;
    const existing = suggestions.find((suggestion) => suggestion.code === link.barcode);
    if (existing == null) suggestions.push({ code: link.barcode, catalogNames: [link.catalogName] });
    else if (!existing.catalogNames.includes(link.catalogName)) existing.catalogNames.push(link.catalogName);
  }
  return suggestions;
}

/** The demo's stand-in for production's per-code owner lookup. */
export const CODE_CHECK_MS = 600;

/**
 * True while the owner check runs — once per opening of the form, like the
 * cached lookup in production (clearing the field again does not re-check).
 */
export function useCodeCheck(open: boolean) {
  const [checking, setChecking] = useState(true);
  useEffect(() => {
    if (!open) return;
    setChecking(true);
    const timer = window.setTimeout(() => setChecking(false), CODE_CHECK_MS);
    return () => window.clearTimeout(timer);
  }, [open]);
  return checking;
}

interface CodeSuggestionsProps {
  suggestions: CodeSuggestion[];
  /** Codes OTHER products hold → that product's name. The product's own code is not in it. */
  registered: Record<string, string>;
  /** The owner check is running: every chip shows the Chip's loading state. See `useCodeCheck`. */
  isChecking?: boolean;
  onSelect: (code: string) => void;
}

export default function CodeSuggestions({ suggestions, registered, isChecking = false, onSelect }: CodeSuggestionsProps) {
  if (suggestions.length === 0) return null;

  return (
    <div className={styles.chips}>
      {suggestions.map(({ code, catalogNames }) => {
        const owner = isChecking ? undefined : registered[code];
        return (
          <HoverTooltip
            key={code}
            className={styles.trigger}
            variant="slot"
            content={
              <span className={styles.lines}>
                {catalogNames.map((name) => (
                  <span key={name}>{name}</span>
                ))}
                <span>{code}</span>
                {owner != null && <span>Already registered to {owner}</span>}
              </span>
            }
          >
            <Chip
              size="md"
              isLoading={isChecking}
              isDisabled={owner != null}
              className={clsx(owner != null && styles.disabled)}
              onClick={() => onSelect(code)}
            >
              {code}
            </Chip>
          </HoverTooltip>
        );
      })}
    </div>
  );
}
