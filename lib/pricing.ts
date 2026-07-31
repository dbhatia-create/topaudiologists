// Two PRICING key namings kept as aliases so both the new BFF-backed
// checkout wizard (spotlightCityAdditional) and the site's existing landing
// pages (cityListing/cityFeatured/cityFeaturedAdditional) resolve without a
// global rename.
export const PRICING = {
  cityListing: 289,
  cityFeatured: 689,
  cityFeaturedAdditional: 345,
  baseCity: 289,
  spotlightCity: 689,
  spotlightCityAdditional: 345,
} as const;

export function locationKey(loc: { city: string; state: string }): string {
  return `${loc.city}|${loc.state}`;
}

// Old-shape QuoteInput used by lib/bff.ts, lib/email.ts, lib/sheets.ts, and
// OrderSummarySidebar — still hit through the legacy /api/apply flow.
export interface QuoteInputOld {
  locations: { city: string; state: string }[];
  featuredLocations: string[];
}

// New-shape QuoteInput used by the ported wizard's lib/submission.ts.
export interface QuoteInputNew {
  cities: { city: string; state: string }[];
  featured: boolean;
  excludedFeatured: string[];
}

export type QuoteInput = QuoteInputOld | QuoteInputNew;

export interface QuoteLineItem {
  label: string;
  amount: number;
}

export interface Quote {
  lineItems: QuoteLineItem[];
  total: number;
}

function isNewShape(input: QuoteInput): input is QuoteInputNew {
  return "cities" in input;
}

/**
 * Accepts either the legacy `{locations, featuredLocations}` shape (still
 * used by lib/bff.ts / lib/email.ts / lib/sheets.ts / the old apply route)
 * or the standard `{cities, featured, excludedFeatured}` shape used by the
 * new wizard. Same underlying pricing math either way.
 */
export function calculateQuote(input: QuoteInput): Quote {
  const lineItems: QuoteLineItem[] = [];

  const cities = isNewShape(input) ? input.cities : input.locations;
  const featuredCities = isNewShape(input)
    ? (input.featured
        ? cities.filter((loc) => !input.excludedFeatured.includes(locationKey(loc)))
        : [])
    : cities.filter((loc) => input.featuredLocations.includes(locationKey(loc)));

  if (cities.length === 0) return { lineItems: [], total: 0 };

  const totalCities = cities.length;
  lineItems.push({
    label: `Basic Listing — ${totalCities} cit${totalCities > 1 ? "ies" : "y"}`,
    amount: totalCities * PRICING.cityListing,
  });

  const featuredCount = featuredCities.length;
  if (featuredCount > 0) {
    lineItems.push({ label: "Featured Listing — first city", amount: PRICING.cityFeatured });
    if (featuredCount > 1) {
      lineItems.push({
        label: `Featured Listing — ${featuredCount - 1} additional cit${featuredCount > 2 ? "ies" : "y"} (50% off)`,
        amount: (featuredCount - 1) * PRICING.cityFeaturedAdditional,
      });
    }
  }

  const total = lineItems.reduce((sum, item) => sum + item.amount, 0);
  return { lineItems, total };
}

export function formatCurrency(amount: number): string {
  return new Intl.NumberFormat("en-US", {
    style: "currency",
    currency: "USD",
    minimumFractionDigits: 0,
  }).format(amount);
}
