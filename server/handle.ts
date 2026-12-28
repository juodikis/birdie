import type { Request, Response, RequestHandler } from 'express';

// Forward async failures to Express 4's final error middleware.
export function handle(fn: (req: Request, res: Response) => Promise<unknown>): RequestHandler {
	return (req, res, next) => {
		fn(req, res).catch(next);
	};
}
