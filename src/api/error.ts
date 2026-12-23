import type { ApiErrorAnswer, ApiErrorCode } from 'api/types';

const STATUS: Partial<Record<ApiErrorCode, number>> = {
  unauthorized: 401,
  forbidden: 403,
  blacklisted: 403,
  notModerator: 403,
  notRoleManager: 403,
  roleJobRunning: 409,
  nobody: 409,
  membersNotLoaded: 503,
  caseIssue: 409,
  notRunning: 409,
  notFound: 404,
  gone: 404,
  outdated: 409,
  tagTaken: 409,
  tagCommandTaken: 409,
  tagCommandFailed: 502,
  addressTaken: 409,
  tooFast: 429,
  feedbackLimit: 429,
  lookTooSoon: 429,
  postFailed: 502,
  unavailable: 503,
  failed: 500,
};

/** Why a request isn't done, which is answered with. */
export class ApiError extends Error {
  constructor(public code: ApiErrorCode) {
    super(code);
  }

  toResponse() {
    return Response.json({ error: this.code } satisfies ApiErrorAnswer, { status: STATUS[this.code] ?? 400 });
  }
}
