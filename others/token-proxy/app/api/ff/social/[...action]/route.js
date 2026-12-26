import { socialHandler } from "../../../../../lib/handlers.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

// /api/ff/social/list, /api/ff/social/group/create, ...
export async function POST(req, { params }) {
  const { action } = await params;
  return socialHandler(req, action.join("/"));
}
