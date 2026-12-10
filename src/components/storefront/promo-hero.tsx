import { connection } from "next/server";
import { getActiveCampaigns } from "@/lib/campaigns";
import { Hero } from "@/components/storefront/hero";
import { HeroCarousel } from "@/components/storefront/hero-carousel";

/**
 * Homepage hero slot. Active admin promotions replace the brand hero; when
 * the admin has no active promotion (or the database is unreachable), the
 * original brand hero remains the fallback so the page never loses its
 * headline.
 */
export async function PromoHero() {
  await connection();
  const campaigns = await getActiveCampaigns();
  if (campaigns.length === 0) return <Hero />;
  return <HeroCarousel campaigns={campaigns} />;
}
