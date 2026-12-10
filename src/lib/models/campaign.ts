import mongoose, { Schema, type Model } from "mongoose";

export interface CampaignImageSubdoc {
  url: string;
  publicId?: string;
}

/**
 * Homepage hero promotion — a sales campaign banner the admin uploads.
 *
 * One active promotion renders as a static hero. Two or more active
 * promotions render as a carousel on the homepage. The desktop image is
 * required; the mobile image is optional so a phone-specific crop can be
 * uploaded without affecting desktop.
 */
export interface CampaignDoc extends mongoose.Document {
  _id: mongoose.Types.ObjectId;
  title: string;
  altText: string;
  desktopImage: CampaignImageSubdoc;
  mobileImage?: CampaignImageSubdoc;
  linkHref?: string;
  isActive: boolean;
  displayOrder: number;
  createdAt: Date;
  updatedAt: Date;
}

const CampaignImageSchema = new Schema<CampaignImageSubdoc>(
  {
    url: { type: String, required: true, trim: true },
    publicId: { type: String, trim: true },
  },
  { _id: false },
);

const CampaignSchema = new Schema<CampaignDoc>(
  {
    title: { type: String, required: true, trim: true, maxlength: 80 },
    altText: { type: String, required: true, trim: true, maxlength: 250 },
    desktopImage: { type: CampaignImageSchema, required: true },
    mobileImage: { type: CampaignImageSchema },
    linkHref: { type: String, trim: true, maxlength: 500 },
    isActive: { type: Boolean, default: true },
    displayOrder: { type: Number, required: true, min: 0, default: 0 },
  },
  { timestamps: true },
);

CampaignSchema.index({ isActive: 1, displayOrder: 1, createdAt: 1 });

export const CampaignModel: Model<CampaignDoc> =
  (mongoose.models.Campaign as Model<CampaignDoc>) ??
  mongoose.model<CampaignDoc>("Campaign", CampaignSchema);
