import { health, tokenHandler } from "../../../lib/handlers.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// Sign-in: the app posts here (TOKEN_PROXY_URL = https://<project>.vercel.app/api/ff).
export const POST = (req) => tokenHandler(req);
export const GET = () => health();
