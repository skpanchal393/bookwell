export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.status = status;
    this.details = details;
  }
}

export const notFound = (what = 'Resource') => new HttpError(404, `${what} not found`);
export const forbidden = (msg = 'You do not have permission for this action') => new HttpError(403, msg);
export const badRequest = (msg, details) => new HttpError(400, msg, details);
export const conflict = (msg) => new HttpError(409, msg);
