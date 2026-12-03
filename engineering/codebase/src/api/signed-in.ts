import type { NextFunction, Request, Response } from "express";
import type { DatabaseSync } from "node:sqlite";
import type { User } from "../domain/portfolio.ts";
import { ForbiddenError, UnauthorizedError } from "../service/errors.ts";
import { findSignedInUser } from "../service/user-service.ts";

// Every change is signed by the user picked at sign-in (PRD 01, R8). The web
// app sends that user's id in this header on every request.
//
// This is not security: anyone who can reach the API can send any id (ADR
// 2026-11-12). It makes sure a change is signed by a real, current user,
// and lets the API refuse what a role may not do.
export const USER_HEADER: string = "X-User-Id";

// What the middleware leaves for the route handler: `response.locals` is
// Express's place for values that live as long as one request.
export interface SignedLocals {
  user: User;
}

export type SignedResponse = Response<unknown, SignedLocals>;

export type SignedInMiddleware = (request: Request, response: SignedResponse, next: NextFunction) => void;

// Middleware: a function Express runs before the route's own handler. It
// either calls next() to pass the request on, or throws to stop it there
// (Express then sends the error to `sendError`, which answers 401).
// Only routes that change something use it; reading needs no signature.
export function requireSignedIn(database: DatabaseSync): SignedInMiddleware {
  return function checkSignedIn(request: Request, response: SignedResponse, next: NextFunction): void {
    const userId: string | undefined = request.get(USER_HEADER);
    if (userId === undefined || userId.trim() === "") {
      throw new UnauthorizedError(`Sign in first: the request has no ${USER_HEADER} header`);
    }
    const user: User = findSignedInUser(database, userId.trim());
    // Finance only reads (decision log, 2026-11-18). Checked here, once, so
    // no single route can forget it: every route that changes something
    // passes through this middleware.
    if (user.role === "finance") {
      throw new ForbiddenError("Finance reads the cases; changes are made by the product team.");
    }
    response.locals.user = user;
    next();
  };
}

// Company setup is led by Finance (PRD 02; decision log, 2026-12-02): the
// one place Finance changes something (uploads the statements, signs the
// profile). This middleware only requires a signed-in user; the service
// checks the role for each action.
export function requireSignedInAnyRole(database: DatabaseSync): SignedInMiddleware {
  return function checkSignedInAnyRole(request: Request, response: SignedResponse, next: NextFunction): void {
    const userId: string | undefined = request.get(USER_HEADER);
    if (userId === undefined || userId.trim() === "") {
      throw new UnauthorizedError(`Sign in first: the request has no ${USER_HEADER} header`);
    }
    response.locals.user = findSignedInUser(database, userId.trim());
    next();
  };
}

