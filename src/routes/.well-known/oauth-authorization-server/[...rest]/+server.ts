import { CORS, metadata } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

// Serves /.well-known/oauth-authorization-server and any path-suffixed variant.
export const GET: RequestHandler = ({ url }) => Response.json(metadata(url.origin), { headers: { ...CORS, 'cache-control': 'public, max-age=3600' } });
export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });
