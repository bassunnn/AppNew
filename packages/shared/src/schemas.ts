import { z } from 'zod';

export const CoordinatesSchema = z.object({
  lat: z.number().min(-90).max(90),
  lon: z.number().min(-180).max(180),
});
export type Coordinates = z.infer<typeof CoordinatesSchema>;

export const CompanyTypeSchema = z.enum(['solo', 'date', 'friends']);
export type CompanyType = z.infer<typeof CompanyTypeSchema>;

export const CuisineTypeSchema = z.enum([
  'japanese',
  'italian',
  'georgian',
  'asian',
  'russian',
  'european',
  'burger',
  'bakery',
  'vegetarian',
  'seafood',
  'street_food',
  'any',
]);
export type CuisineType = z.infer<typeof CuisineTypeSchema>;

export const SlotCategorySchema = z.enum([
  'cafe',
  'bookshop',
  'park',
  'street_art',
  'wine_bar',
  'gallery',
  'viewpoint',
  'craft_bar',
  'restaurant',
  'bakery',
  'tea_house',
  'museum',
]);
export type SlotCategory = z.infer<typeof SlotCategorySchema>;

export const ModifiersSchema = z.object({
  company: CompanyTypeSchema.optional(),
  durationMinutes: z.number().int().min(30).max(360).optional(),
  radiusMeters: z.number().int().min(300).max(5000).optional(),
  addFood: z.boolean().optional(),
  cuisine: CuisineTypeSchema.optional(),
  noAlcohol: z.boolean().optional(),
  indoorOnly: z.boolean().optional(),
});
export type Modifiers = z.infer<typeof ModifiersSchema>;

export const RouteGenerateRequestSchema = z.object({
  origin: CoordinatesSchema,
  originLabel: z.string().trim().max(160).optional(),
  themeId: z.string().trim().min(1).max(64).optional(),
  query: z.string().trim().max(400).optional(),
  modifiers: ModifiersSchema.optional(),
  clientTimeIso: z.string().datetime().optional(),
});
export type RouteGenerateRequest = z.infer<typeof RouteGenerateRequestSchema>;

export const ExtraSlotIntentSchema = z.object({
  category: SlotCategorySchema,
  cuisine: CuisineTypeSchema.optional(),
  label: z.string(),
  preferredPosition: z.enum(['start', 'middle', 'end']),
});
export type ExtraSlotIntent = z.infer<typeof ExtraSlotIntentSchema>;

export const ParsedIntentSchema = z.object({
  themeId: z.string(),
  company: CompanyTypeSchema,
  durationMinutes: z.number().int().min(30).max(360),
  radiusMeters: z.number().int().min(300).max(5000),
  extraSlots: z.array(ExtraSlotIntentSchema),
  excludeAlcohol: z.boolean(),
  preferIndoor: z.boolean(),
  keywords: z.array(z.string()),
  rawQuery: z.string().optional(),
  parserSource: z.enum(['local-nlu', 'llm']),
  explanation: z.string(),
});
export type ParsedIntent = z.infer<typeof ParsedIntentSchema>;

export const OpeningStatusSchema = z.enum(['open', 'closed', 'unknown']);
export type OpeningStatus = z.infer<typeof OpeningStatusSchema>;

export const WeatherContextSchema = z.object({
  temperatureC: z.number(),
  feelsLikeC: z.number().optional(),
  precipitationMm: z.number(),
  windSpeedKmh: z.number(),
  weatherCode: z.number().int(),
  conditionLabel: z.string(),
  isBadWeather: z.boolean(),
  sunsetIso: z.string().optional(),
  advisoryBanner: z.string().optional(),
});
export type WeatherContext = z.infer<typeof WeatherContextSchema>;

export const RouteStopSchema = z.object({
  id: z.string(),
  slotIndex: z.number().int().min(0),
  slotId: z.string(),
  slotLabel: z.string(),
  category: SlotCategorySchema,
  name: z.string(),
  address: z.string().optional(),
  coordinates: CoordinatesSchema,
  openingStatus: OpeningStatusSchema,
  openingHoursRaw: z.string().optional(),
  openingStatusLabel: z.string(),
  estimatedStayMinutes: z.number().int().min(5).max(180),
  tags: z.array(z.string()),
  description: z.string().optional(),
  whyHere: z.string(),
  imageUrl: z.string().url().optional(),
  website: z.string().optional(),
  isChain: z.boolean(),
  isIndoor: z.boolean(),
  score: z.number(),
  alternativesAvailable: z.number().int().min(0),
});
export type RouteStop = z.infer<typeof RouteStopSchema>;

export const RouteSegmentSchema = z.object({
  fromIndex: z.number().int().min(0),
  toIndex: z.number().int().min(0),
  distanceMeters: z.number().int().min(0),
  durationMinutes: z.number().int().min(0),
  geometry: z.array(CoordinatesSchema),
  source: z.enum(['osrm', 'fallback']),
});
export type RouteSegment = z.infer<typeof RouteSegmentSchema>;

export const GeneratedRouteSchema = z.object({
  id: z.string(),
  themeId: z.string(),
  themeTitle: z.string(),
  summary: z.string(),
  origin: CoordinatesSchema,
  originLabel: z.string().optional(),
  stops: z.array(RouteStopSchema),
  segments: z.array(RouteSegmentSchema),
  totalWalkMeters: z.number().int().min(0),
  totalWalkMinutes: z.number().int().min(0),
  totalDurationMinutes: z.number().int().min(0),
  effectiveRadiusMeters: z.number().int().min(0),
  radiusWasExpanded: z.boolean(),
  notices: z.array(z.string()),
  weather: WeatherContextSchema.nullable(),
  parsedIntent: ParsedIntentSchema,
  createdAtIso: z.string(),
});
export type GeneratedRoute = z.infer<typeof GeneratedRouteSchema>;

export const ReplaceStopRequestSchema = z.object({
  origin: CoordinatesSchema,
  originLabel: z.string().optional(),
  parsedIntent: ParsedIntentSchema,
  currentStops: z.array(RouteStopSchema).min(1),
  stopIndex: z.number().int().min(0),
  excludedIds: z.array(z.string()),
  radiusMeters: z.number().int().min(300).max(5000).optional(),
  clientTimeIso: z.string().datetime().optional(),
});
export type ReplaceStopRequest = z.infer<typeof ReplaceStopRequestSchema>;

export const ReplaceStopResponseSchema = z.object({
  route: GeneratedRouteSchema,
  replacedStopId: z.string(),
  newStopId: z.string(),
  notice: z.string().optional(),
});
export type ReplaceStopResponse = z.infer<typeof ReplaceStopResponseSchema>;

export const GeocodeResultSchema = z.object({
  id: z.string(),
  label: z.string(),
  sublabel: z.string().optional(),
  kind: z.enum(['metro', 'district', 'address', 'place']),
  coordinates: CoordinatesSchema,
});
export type GeocodeResult = z.infer<typeof GeocodeResultSchema>;

export const GeocodeSearchResponseSchema = z.object({
  results: z.array(GeocodeResultSchema),
});
export type GeocodeSearchResponse = z.infer<typeof GeocodeSearchResponseSchema>;

export const ThemeSummarySchema = z.object({
  id: z.string(),
  title: z.string(),
  subtitle: z.string(),
  accentColor: z.string(),
  surfaceColor: z.string(),
  defaultDurationMinutes: z.number().int(),
  defaultRadiusMeters: z.number().int(),
  hasAlcohol: z.boolean(),
  outdoorHeavy: z.boolean(),
  slotsPreview: z.array(z.string()),
});
export type ThemeSummary = z.infer<typeof ThemeSummarySchema>;
