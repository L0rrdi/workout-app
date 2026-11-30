import { CORS, resourceMetadata } from '#lib/server/oauth.ts';
import type { RequestHandler } from './$types';

// Serves /.well-known/oauth-protected-resource and /.well-known/oauth-protected-resource/mcp (RFC 9728).
export const GET: RequestHandler = ({ url }) => Response.json(resourceMetadata(url.origin), { headers: { ...CORS, 'cache-control': 'public, max-age=3600' } });
export const OPTIONS: RequestHandler = () => new Response(null, { status: 204, headers: CORS });
