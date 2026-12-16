/** Greeting model from OpenAPI contract (FROZEN, docs/api/openapi.yaml). */
export interface Greeting {
  id: number;
  message: string;
  language: string;
  createdAt: string; // ISO-8601 UTC string
}

/** ProblemDetail model from OpenAPI contract (RFC 9457 application/problem+json). */
export interface ProblemDetail {
  type: string;
  title: string;
  status: number;
  detail: string;
  instance: string;
}
