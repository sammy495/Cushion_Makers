import { RequestHandler } from 'express';
import { ZodTypeAny } from 'zod';

/** Validates req.body, req.query or req.params with a Zod schema and replaces it with the parsed value. */
export const validate =
  (schema: ZodTypeAny, source: 'body' | 'query' | 'params' = 'body'): RequestHandler =>
  (req, _res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) return next(result.error);
    (req as unknown as Record<string, unknown>)[source] = result.data;
    return next();
  };
