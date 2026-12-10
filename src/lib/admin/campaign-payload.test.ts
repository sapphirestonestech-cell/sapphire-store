import { describe, expect, it } from "vitest";
import {
  CampaignPayloadError,
  validateCampaignPayload,
} from "./campaign-payload";

const valid = {
  title: "End of the Year Sale",
  altText: "10% off rings, 16–23 December.",
  desktopImage: {
    url: "https://res.cloudinary.com/demo/image/upload/sale.jpg",
    publicId: "sapphire/campaigns/sale",
  },
  linkHref: "/shop",
  isActive: true,
};

describe("validateCampaignPayload", () => {
  it("accepts a complete campaign", () => {
    expect(validateCampaignPayload(valid)).toEqual(valid);
  });

  it("accepts images from the app's own public folder", () => {
    const result = validateCampaignPayload({
      ...valid,
      desktopImage: { url: "/hero/campaigns/sale.jpg" },
    });
    expect(result.desktopImage).toEqual({ url: "/hero/campaigns/sale.jpg" });
  });

  it("requires a name, description and desktop image on create", () => {
    expect(() => validateCampaignPayload({})).toThrow(CampaignPayloadError);
    expect(() => validateCampaignPayload({ ...valid, title: " " })).toThrow(
      "Name is required.",
    );
    expect(() =>
      validateCampaignPayload({ ...valid, altText: "" }),
    ).toThrow("Image description is required.");
    expect(() =>
      validateCampaignPayload({ ...valid, desktopImage: undefined }),
    ).toThrow("The desktop image is required.");
  });

  it("refuses third-party or insecure image URLs", () => {
    expect(() =>
      validateCampaignPayload({
        ...valid,
        desktopImage: { url: "https://example.com/sale.jpg" },
      }),
    ).toThrow("uploaded Cloudinary image");
    expect(() =>
      validateCampaignPayload({
        ...valid,
        desktopImage: { url: "javascript:alert(1)" },
      }),
    ).toThrow(CampaignPayloadError);
  });

  it("allows internal and https links only", () => {
    expect(
      validateCampaignPayload({ ...valid, linkHref: "/shop?promo=sale" })
        .linkHref,
    ).toBe("/shop?promo=sale");
    expect(
      validateCampaignPayload({
        ...valid,
        linkHref: "https://sapphirestones.online/shop",
      }).linkHref,
    ).toBe("https://sapphirestones.online/shop");
    expect(() =>
      validateCampaignPayload({ ...valid, linkHref: "javascript:alert(1)" }),
    ).toThrow(CampaignPayloadError);
    expect(() =>
      validateCampaignPayload({ ...valid, linkHref: "//evil.example" }),
    ).toThrow(CampaignPayloadError);
  });

  it("validates partial updates without requiring every field", () => {
    expect(validateCampaignPayload({ isActive: false }, { partial: true })).toEqual(
      { isActive: false },
    );
    expect(
      validateCampaignPayload({ displayOrder: 3 }, { partial: true }),
    ).toEqual({ displayOrder: 3 });
  });

  it("rejects an invalid display order", () => {
    expect(() =>
      validateCampaignPayload({ displayOrder: 1.5 }, { partial: true }),
    ).toThrow("whole number");
    expect(() =>
      validateCampaignPayload({ displayOrder: -1 }, { partial: true }),
    ).toThrow("whole number");
  });
});
