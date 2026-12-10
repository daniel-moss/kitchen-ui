import { users } from "../../data/users";

/** "You" in the demo — Lorne Riddle, an admin. */
export const VIEWER_ID = 1;

/** The staff pool A→Z — every list of OUR people uses this order. */
export const usersSorted = () => [...users].sort((a, b) => a.name.localeCompare(b.name));

/**
 * The signed-in user is marked in the staff pickers ("Lorne Riddle (You)") so it
 * is obvious who we are (Daniel, 2026-08-05). Only for lists of OUR people —
 * client contacts are their own records (the database's), never marked.
 */
export const staffSelectLabel = (user: { id: number; name: string }) => (user.id === VIEWER_ID ? `${user.name} (You)` : user.name);
