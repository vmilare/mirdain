// Errors the service raises on purpose, so the API and the MCP server can
// tell "who are you?" (401), "you may not" (403), "that doesn't exist"
// (404), "that input is wrong" (400) and "you can't do that now" (409) apart
// from a bug (500).
//
// These are classes, unlike our data types, because `instanceof` needs
// something that exists at runtime (see the 2026-10-19 log, section 18).

export class NotFoundError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "NotFoundError";
  }
}

export class ConflictError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ConflictError";
  }
}

export class ValidationError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ValidationError";
  }
}

// No signed-in user, or one who no longer has access (401).
export class UnauthorizedError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "UnauthorizedError";
  }
}

// Signed in, but not allowed to do this, e.g. a member adding a user (403).
export class ForbiddenError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "ForbiddenError";
  }
}
