/**
 * Add the launch promotion to the homepage.
 *
 *   npm run seed:campaign
 *
 * Idempotent: if a promotion with the same name already exists, it is kept
 * as-is so admin edits are never overwritten. The artwork is the client's
 * supplied end-of-year sale banner.
 */
import { config } from "dotenv";
import mongoose from "mongoose";

config({ path: [".env.local", ".env"], quiet: true });

import { connectDb } from "../src/lib/db";
import { CampaignModel } from "../src/lib/models/campaign";

const LAUNCH = {
  title: "End of the Year Sale 2026",
  altText:
    "Sapphire Stones end of the year sale — 10% off rings, 16th to 23rd December 2026. Shop online at sapphirestones.online.",
  desktopImage: {
    url: "/hero/campaigns/end-of-year-sale-2026.jpg",
  },
  linkHref: "/shop",
  isActive: true,
  displayOrder: 1,
};

async function main() {
  await connectDb();
  const existing = await CampaignModel.findOne({ title: LAUNCH.title }).lean();
  if (existing) {
    console.log(`Campaign already present: ${LAUNCH.title}`);
    return;
  }
  await CampaignModel.create(LAUNCH);
  console.log(`Campaign added: ${LAUNCH.title}`);
}

main()
  .then(async () => {
    await mongoose.disconnect();
    process.exit(0);
  })
  .catch(async (err) => {
    console.error(
      "\nCampaign seed failed:",
      err instanceof Error ? err.message : err,
    );
    await mongoose.disconnect().catch(() => {});
    process.exit(1);
  });
