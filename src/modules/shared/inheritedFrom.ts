// The parent a new job takes its locked values from, and the help text those
// fields show (Figma pages "Estimate" 24587-37913 and "Job (Recall)"
// 24213-35852). The recall is the NEW job; the old one is the "recalled job".

export type InheritedFrom = "estimate" | "recalledJob";

export const inheritedHelpText = (from: InheritedFrom): string =>
  from === "estimate" ? "Inherited from the estimate" : "Inherited from the recalled job";
