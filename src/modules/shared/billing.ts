import { clientById, locationById, outstandingBalanceOf } from "../../data/db";
import { BillingIntention, Client } from "../../data/db/types";

// The billing rules the New job form and Job Details share — one source, so
// the two forms cannot drift apart (Daniel, 2026-12-10).

/**
 * A job's billing choice. `inheritLocation` exists in Job Details only
 * (Daniel, 2026-12-10: "Keep it for now"); a new job resolves the default up
 * front. `billingClientId` (a db client) only holds for "differentClient".
 */
export interface JobBilling<Intention = BillingIntention | "inheritLocation" | null> {
  intention: Intention;
  billingClientId: string | null;
}

export const hasBillingAddress = (client: Client): boolean => !!client.billingStreet || !!client.billingCity;

/**
 * The client issues the Location and Billing modules warn about —
 * client-level ONLY (Daniel, 2026-09-07): the credit limit is reached, or
 * the billing address is missing. In the demo db: Bayside Catering exceeds
 * its limit, Mission Taqueria has no billing address.
 */
export const clientIssues = (client: Client): string[] => {
  const issues: string[] = [];
  if (client.creditLimit != null && outstandingBalanceOf(client.id) >= client.creditLimit) {
    issues.push("Credit limit exceeded");
  }
  if (!hasBillingAddress(client)) issues.push("Billing address is missing");
  return issues;
};

/**
 * The billing a location brings: its own default wins, then its client's,
 * then "Bill to this location". A default that names the location's OWN
 * client is "Bill to client" (production normalizes it the same way — that
 * client is not on the Billing client list).
 */
export const defaultBillingOf = (
  locationId: string | undefined,
  clientId: string | undefined,
): JobBilling<BillingIntention> => {
  const location = locationId ? locationById(locationId) : undefined;
  const client = clientId ? clientById(clientId) : undefined;
  const source = location?.defaultBillingIntention != null ? location : client;
  const intention = source?.defaultBillingIntention ?? "location";
  if (intention !== "differentClient") return { intention, billingClientId: null };
  const billingClientId = source?.defaultBillingClientId ?? null;
  if (billingClientId != null && billingClientId === clientId) return { intention: "client", billingClientId: null };
  return { intention, billingClientId };
};

/**
 * Whether the choice may go on ("Next" / "Save"): an intention is picked;
 * "Bill to client" needs the service client's billing address; "Bill to
 * different client" needs a billing client WITHOUT issues. (Figma 22382-39552
 * — production rejects a billing client without an address too.)
 */
export const isBillingValid = (value: JobBilling, serviceClientId: string | undefined): boolean => {
  if (value.intention == null) return false;
  if (value.intention === "client") {
    const client = serviceClientId ? clientById(serviceClientId) : undefined;
    return client == null || hasBillingAddress(client);
  }
  if (value.intention !== "differentClient") return true;
  const client = value.billingClientId ? clientById(value.billingClientId) : undefined;
  return client != null && clientIssues(client).length === 0;
};
