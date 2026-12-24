export type NormSource = "BCB" | "CMN" | "CVM";

/**
 * - revoked: the source marks the whole norm as revoked.
 * - cancelled: the source marks the publication as cancelled.
 * - not_revoked: the source explicitly says it is not revoked (BCB flag).
 * - unknown: the source says nothing either way. Never show this as "in force".
 */
export type NormStatus = "revoked" | "cancelled" | "not_revoked" | "unknown";

export interface Norm {
  id: string;
  source: NormSource;
  type: string;
  number: number;
  /** Calendar day in America/Sao_Paulo, YYYY-MM-DD. */
  date: string;
  /** Official summary (ementa) as published by the source; empty when missing. */
  summary: string;
  status: NormStatus;
  /** Link to the official text. */
  url: string;
}

export type Fetcher = (url: string) => Promise<string>;

export class HttpError extends Error {
  readonly status: number;

  constructor(status: number) {
    super(`HTTP ${status}`);
    this.name = "HttpError";
    this.status = status;
  }
}
