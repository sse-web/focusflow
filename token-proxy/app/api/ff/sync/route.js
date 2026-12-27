import { syncHandler } from "../../../../lib/handlers.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const POST = (req) => syncHandler(req);
export const DELETE = (req) => syncHandler(req);
