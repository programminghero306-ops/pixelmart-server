import type { NextFunction, Request, RequestHandler, Response } from 'express';
import { createRemoteJWKSet, jwtVerify } from 'jose';
import { env } from '../config/env';

export type UserRole = 'admin' | 'seller' | 'buyer';
export type UserStatus = 'active' | 'blocked';

export interface AuthenticatedUser {
  id: string;
  email: string;
  role: UserRole;
  status: UserStatus;
}

declare global {
  // eslint-disable-next-line @typescript-eslint/no-namespace
  namespace Express {
    interface Request {
      user?: AuthenticatedUser;
    }
  }
}

const jwksUrl = process.env.JWKS_URL || new URL('/api/auth/jwks', process.env.BETTER_AUTH_URL || env.clientUrl).toString();
const jwks = createRemoteJWKSet(new URL(jwksUrl));

function sendError(res: Response, status: number, message: string): void {
  res.status(status).json({ success: false, message });
}

function isUserRole(value: unknown): value is UserRole {
  return value === 'admin' || value === 'seller' || value === 'buyer';
}

function isUserStatus(value: unknown): value is UserStatus {
  return value === 'active' || value === 'blocked';
}

function getTokenErrorMessage(error: unknown): string {
  const err = error as { code?: string; name?: string; message?: string } | null;
  const code = err?.code;
  const name = err?.name;

  switch (code) {
    case 'ERR_JWT_EXPIRED':
      return 'Token has expired';
    case 'ERR_JWS_SIGNATURE_VERIFICATION_FAILED':
      return 'Token signature is invalid';
    case 'ERR_JWKS_NO_MATCHING_KEY':
      return 'No matching JWKS key was found for this token';
    case 'ERR_JWT_CLAIM_VALIDATION_FAILED':
      return 'Token claims are invalid';
    case 'ERR_JWKS_TIMEOUT':
    case 'ERR_JWKS_MULTIPLE_MATCHING_KEYS':
      return 'Unable to verify token with JWKS';
    default:
      if (name === 'JWKSInvalid' || name === 'JWKSTimeout' || name === 'JOSEError') {
        return 'Unable to verify token (JWKS fetch/verification failed)';
      }
      return 'Token is invalid';
  }
}

export const verifyToken: RequestHandler = async (
  req: Request,
  res: Response,
  next: NextFunction,
): Promise<void> => {
  const authorization = req.header('Authorization');

  if (!authorization) {
    sendError(res, 401, 'Authorization header is missing');
    return;
  }

  const parts = authorization.trim().split(/\s+/);
  if (parts.length !== 2 || parts[0].toLowerCase() !== 'bearer' || !parts[1]) {
    sendError(res, 401, 'Authorization header must be "Bearer <token>"');
    return;
  }

  try {
    const { payload } = await jwtVerify(parts[1], jwks);

    // Identity and authorization come only from the verified JWT payload.
    const { sub, email, role, status } = payload;
    if (
      typeof sub !== 'string' ||
      typeof email !== 'string' ||
      !isUserRole(role) ||
      !isUserStatus(status)
    ) {
      sendError(res, 401, 'Token payload is missing required user claims');
      return;
    }

    if (status === 'blocked') {
      sendError(res, 403, 'Your account is blocked');
      return;
    }

    req.user = { id: sub, email, role, status };
    next();
  } catch (error) {
    sendError(res, 401, getTokenErrorMessage(error));
  }
};

function requireRole(role: UserRole): RequestHandler {
  return (req: Request, res: Response, next: NextFunction): void => {
    const user = req.user;

    if (!user) {
      sendError(res, 401, 'Authentication required');
      return;
    }

    if (user.status === 'blocked') {
      sendError(res, 403, 'Your account is blocked');
      return;
    }

    if (user.role !== role) {
      sendError(res, 403, `Requires ${role} role`);
      return;
    }

    next();
  };
}

export const verifyAdmin = requireRole('admin');
export const verifySeller = requireRole('seller');
export const verifyBuyer = requireRole('buyer');
