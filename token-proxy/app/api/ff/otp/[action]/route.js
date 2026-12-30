import { otpHandler } from "../../../../../lib/handlers.mjs";

export const runtime = "nodejs";
export const dynamic = "force-dynamic";
export const maxDuration = 30;

export const POST = async (req, { params }) => otpHandler(req, (await params).action);
