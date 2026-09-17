/**
 * Policy documents as data. The legal text lives here rather than in JSX so a
 * wording change is a one-line edit and every policy renders identically.
 */

export type PolicyBlock =
  | { kind: "text"; text: string }
  | { kind: "bullets"; heading?: string; items: string[] }
  | { kind: "facts"; facts: { label: string; value: string }[] }
  /** A row linking to another policy in the app. */
  | { kind: "link"; label: string; href: string };

export interface PolicySection {
  title: string;
  blocks: PolicyBlock[];
}

export interface PolicyDoc {
  title: string;
  /** Plain-language summary above the numbered sections. */
  intro: string;
  updated: string;
  sections: PolicySection[];
  /** Lead-in for the closing contact card. */
  contactLead: string;
}
