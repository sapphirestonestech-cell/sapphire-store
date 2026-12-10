import { connection } from "next/server";
import { getAllCampaigns } from "@/lib/campaigns";
import { CampaignsManager } from "@/components/admin/campaigns-manager";

export const metadata = { title: "Promotions" };

/**
 * Homepage promotions — ProductReq.md §5.1. The owner uploads sale banners
 * here; active banners replace the brand hero on the storefront.
 */
export default async function AdminCampaignsPage() {
  await connection();
  const campaigns = await getAllCampaigns();

  return (
    <div className="space-y-6">
      <div>
        <h1 className="font-sans text-heading-lg">Promotions</h1>
        <p className="mt-1 max-w-2xl text-body text-muted">
          Sales campaigns and promo banners for the top of the homepage.
          Upload one for a still hero; keep two or more active for a carousel.
        </p>
      </div>

      <CampaignsManager initial={campaigns} />
    </div>
  );
}
