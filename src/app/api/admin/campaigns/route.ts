import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { CampaignModel } from "@/lib/models/campaign";
import { requireAdmin } from "@/lib/admin/auth";
import {
  CampaignPayloadError,
  validateCampaignPayload,
} from "@/lib/admin/campaign-payload";
import { getAllCampaigns, nextCampaignOrder } from "@/lib/campaigns";

/** GET /api/admin/campaigns — every homepage promotion, hidden ones included. */
export async function GET() {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const campaigns = await getAllCampaigns();
  return NextResponse.json({ campaigns });
}

/** POST /api/admin/campaigns — add a homepage sale banner. */
export async function POST(request: Request) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    await connectDb();
    const data = validateCampaignPayload(body);
    const doc = await CampaignModel.create({
      ...data,
      displayOrder: data.displayOrder ?? (await nextCampaignOrder()),
    });
    return NextResponse.json(
      { id: String(doc._id) },
      { status: 201 },
    );
  } catch (err) {
    if (err instanceof CampaignPayloadError) {
      return NextResponse.json({ error: err.message }, { status: 400 });
    }
    return NextResponse.json(
      { error: "The promotion could not be saved. Try again shortly." },
      { status: 503 },
    );
  }
}
