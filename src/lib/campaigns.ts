import { connectDb } from "@/lib/db";
import { CampaignModel, type CampaignDoc } from "@/lib/models/campaign";

export interface CampaignSummary {
  id: string;
  title: string;
  altText: string;
  desktopImage: { url: string; publicId?: string };
  mobileImage?: { url: string; publicId?: string };
  linkHref?: string;
  isActive: boolean;
  displayOrder: number;
}

type LeanCampaign = Pick<
  CampaignDoc,
  | "title"
  | "altText"
  | "desktopImage"
  | "mobileImage"
  | "linkHref"
  | "isActive"
  | "displayOrder"
  | "_id"
>;

function toSummary(doc: LeanCampaign): CampaignSummary {
  return {
    id: String(doc._id),
    title: doc.title,
    altText: doc.altText,
    desktopImage: {
      url: doc.desktopImage.url,
      publicId: doc.desktopImage.publicId,
    },
    ...(doc.mobileImage
      ? {
          mobileImage: {
            url: doc.mobileImage.url,
            publicId: doc.mobileImage.publicId,
          },
        }
      : {}),
    ...(doc.linkHref ? { linkHref: doc.linkHref } : {}),
    isActive: doc.isActive,
    displayOrder: doc.displayOrder,
  };
}

/**
 * Storefront read: only active promotions, in the admin's order. A database
 * outage returns an empty list so the homepage falls back to the brand hero.
 */
export async function getActiveCampaigns(): Promise<CampaignSummary[]> {
  try {
    await connectDb();
    const docs = await CampaignModel.find({ isActive: true })
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();
    return (docs as LeanCampaign[]).map(toSummary);
  } catch {
    return [];
  }
}

/** Admin read: every promotion, including hidden ones. */
export async function getAllCampaigns(): Promise<CampaignSummary[]> {
  try {
    await connectDb();
    const docs = await CampaignModel.find()
      .sort({ displayOrder: 1, createdAt: 1 })
      .lean();
    return (docs as LeanCampaign[]).map(toSummary);
  } catch {
    return [];
  }
}

export async function nextCampaignOrder(): Promise<number> {
  const last = await CampaignModel.findOne()
    .sort({ displayOrder: -1 })
    .select("displayOrder")
    .lean();
  return (last?.displayOrder ?? 0) + 1;
}
