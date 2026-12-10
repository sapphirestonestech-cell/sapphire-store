export class CampaignPayloadError extends Error {}

export interface CampaignImagePayload {
  url: string;
  publicId?: string;
}

export interface CampaignPayload {
  title: string;
  altText: string;
  desktopImage: CampaignImagePayload;
  mobileImage?: CampaignImagePayload;
  linkHref?: string;
  isActive: boolean;
  displayOrder: number;
}

function isRecord(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function requiredString(
  value: unknown,
  field: string,
  maxLength: number,
): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new CampaignPayloadError(`${field} is required.`);
  }
  const text = value.trim();
  if (text.length > maxLength) {
    throw new CampaignPayloadError(
      `${field} must be ${maxLength} characters or fewer.`,
    );
  }
  return text;
}

function internalImageUrl(value: string): boolean {
  return /^\/(?!\/)[^\s\\]*$/.test(value);
}

/**
 * Campaign images come from Cloudinary, or from the app's own `public`
 * folder for the launch banner. Anything else is refused so an admin cannot
 * point the hero at an arbitrary third-party image.
 */
function imageUrl(value: unknown, field: string): string {
  if (typeof value !== "string" || !value.trim()) {
    throw new CampaignPayloadError(`${field} is required.`);
  }
  const url = value.trim();
  if (url.length > 1000) {
    throw new CampaignPayloadError(`${field} is too long.`);
  }
  if (internalImageUrl(url)) return url;

  let parsed: URL;
  try {
    parsed = new URL(url);
  } catch {
    throw new CampaignPayloadError(
      `${field} must be an uploaded image or a valid URL.`,
    );
  }
  if (parsed.protocol !== "https:" || parsed.hostname !== "res.cloudinary.com") {
    throw new CampaignPayloadError(
      `${field} must be an uploaded Cloudinary image.`,
    );
  }
  return url;
}

function parseImage(
  value: unknown,
  field: string,
): CampaignImagePayload | undefined {
  if (value === undefined || value === null) return undefined;
  if (!isRecord(value)) {
    throw new CampaignPayloadError(`${field} is invalid.`);
  }
  const url = imageUrl(value.url, `${field} URL`);
  const publicId =
    typeof value.publicId === "string" && value.publicId.trim()
      ? value.publicId.trim().slice(0, 300)
      : undefined;
  return publicId ? { url, publicId } : { url };
}

/**
 * Optional slide destination: an internal path (`/shop`) or an http(s) URL.
 * `javascript:` and protocol-relative URLs are refused.
 */
function parseLink(value: unknown): string | undefined {
  if (value === undefined || value === null) return undefined;
  if (typeof value !== "string") {
    throw new CampaignPayloadError("The link is invalid.");
  }
  const link = value.trim();
  if (!link) return undefined;
  if (link.length > 500) {
    throw new CampaignPayloadError("The link is too long.");
  }
  if (internalImageUrl(link)) return link;

  let parsed: URL;
  try {
    parsed = new URL(link);
  } catch {
    throw new CampaignPayloadError(
      "The link must start with / or be a full https:// link.",
    );
  }
  if (parsed.protocol !== "https:" && parsed.protocol !== "http:") {
    throw new CampaignPayloadError(
      "The link must start with / or be a full https:// link.",
    );
  }
  if (parsed.username || parsed.password) {
    throw new CampaignPayloadError("The link cannot contain a username.");
  }
  return link;
}

/**
 * Validate a campaign create/update body. With `partial: true` only the
 * supplied fields are returned, so PATCH can change one thing at a time.
 */
export function validateCampaignPayload(
  input: unknown,
  options: { partial?: boolean } = {},
): Partial<CampaignPayload> {
  if (!isRecord(input)) {
    throw new CampaignPayloadError("Invalid request.");
  }

  const partial = options.partial ?? false;
  const result: Partial<CampaignPayload> = {};

  if (input.title !== undefined) {
    result.title = requiredString(input.title, "Name", 80);
  } else if (!partial) {
    throw new CampaignPayloadError("Name is required.");
  }

  if (input.altText !== undefined) {
    result.altText = requiredString(input.altText, "Image description", 250);
  } else if (!partial) {
    throw new CampaignPayloadError("Image description is required.");
  }

  if (input.desktopImage !== undefined) {
    result.desktopImage = parseImage(input.desktopImage, "The desktop image");
    if (!result.desktopImage) {
      throw new CampaignPayloadError("The desktop image is required.");
    }
  } else if (!partial) {
    throw new CampaignPayloadError("The desktop image is required.");
  }

  if (input.mobileImage !== undefined) {
    // Explicit null clears the mobile image.
    result.mobileImage =
      input.mobileImage === null
        ? undefined
        : parseImage(input.mobileImage, "The mobile image");
  }

  if (input.linkHref !== undefined) {
    result.linkHref = parseLink(input.linkHref);
  }

  if (input.isActive !== undefined) {
    if (typeof input.isActive !== "boolean") {
      throw new CampaignPayloadError("The visibility value is invalid.");
    }
    result.isActive = input.isActive;
  }

  if (input.displayOrder !== undefined) {
    const order = Number(input.displayOrder);
    if (!Number.isInteger(order) || order < 0 || order > 9999) {
      throw new CampaignPayloadError(
        "The display order must be a whole number between 0 and 9999.",
      );
    }
    result.displayOrder = order;
  }

  return result;
}
