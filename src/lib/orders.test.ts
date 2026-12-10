import { describe, it, expect } from "vitest";
import { parseDeliveryAddress } from "@/lib/orders";

describe("parseDeliveryAddress", () => {
  it("keeps a normal address, trimmed", () => {
    expect(parseDeliveryAddress("  12 Bourdillon Road, Ikoyi  ")).toBe(
      "12 Bourdillon Road, Ikoyi",
    );
  });

  it("collapses runs of whitespace from a pasted address", () => {
    expect(parseDeliveryAddress("12 Bourdillon   Road,\nIkoyi")).toBe(
      "12 Bourdillon Road, Ikoyi",
    );
  });

  it("rejects an empty or whitespace-only address", () => {
    expect(() => parseDeliveryAddress("")).toThrow(/delivery address/i);
    expect(() => parseDeliveryAddress("   ")).toThrow(/delivery address/i);
    expect(() => parseDeliveryAddress(undefined)).toThrow(/delivery address/i);
  });

  it("rejects an address longer than 300 characters", () => {
    expect(() => parseDeliveryAddress("a".repeat(301))).toThrow(/300/);
    expect(parseDeliveryAddress("a".repeat(300))).toHaveLength(300);
  });
});
