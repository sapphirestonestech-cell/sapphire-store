import { NextResponse } from "next/server";
import { connectDb } from "@/lib/db";
import { CampaignModel } from "@/lib/models/campaign";
import { requireAdmin } from "@/lib/admin/auth";
import {
  CampaignPayloadError,
  validateCampaignPayload,
} from "@/lib/admin/campaign-payload";

type Params = { params: Promise<{ id: string }> };

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

/** PATCH /api/admin/campaigns/:id — edit, reorder, show or hide a banner. */
export async function PATCH(request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  let body: unknown;
  try {
    body = await request.json();
  } catch {
    return NextResponse.json({ error: "Invalid request." }, { status: 400 });
  }

  try {
    await connectDb();
    const data = validateCampaignPayload(body, { partial: true });
    const set: Record<string, unknown> = { ...data };
    const unset: Record<string, ""> = {};

    // Blank values mean "remove" for these optional fields.
    if (isRecord(body) && body.mobileImage === null) {
      delete set.mobileImage;
      unset.mobileImage = "";
    }
    if (isRecord(body) && body.linkHref === "") {
      delete set.linkHref;
      unset.linkHref = "";
    }

    if (Object.keys(set).length === 0 && Object.keys(unset).length === 0) {
      return NextResponse.json(
        { error: "There is nothing to change." },
        { status: 400 },
      );
    }

    const res = await CampaignModel.updateOne(
      { _id: id },
      {
        ...(Object.keys(set).length > 0 ? { $set: set } : {}),
        ...(Object.keys(unset).length > 0 ? { $unset: unset } : {}),
      },
    );
    if (res.matchedCount === 0) {
      return NextResponse.json(
        { error: "Promotion not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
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

/** DELETE /api/admin/campaigns/:id — remove a banner from the homepage. */
export async function DELETE(_request: Request, { params }: Params) {
  const auth = await requireAdmin();
  if (!auth.ok) return auth.response;

  const { id } = await params;
  try {
    await connectDb();
    const res = await CampaignModel.deleteOne({ _id: id });
    if (res.deletedCount === 0) {
      return NextResponse.json(
        { error: "Promotion not found." },
        { status: 404 },
      );
    }
    return NextResponse.json({ ok: true });
  } catch {
    return NextResponse.json(
      { error: "The promotion could not be deleted. Try again shortly." },
      { status: 503 },
    );
  }
}
