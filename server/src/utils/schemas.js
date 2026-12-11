const { z } = require('zod');

const phone = z
  .string()
  .trim()
  .transform((v) => v.replace(/[\s-]/g, ''))
  .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number')
  .transform((v) => v.replace(/^\+91/, ''));

const futureDate = z
  .string()
  .regex(/^\d{4}-\d{2}-\d{2}$/, 'Date must be YYYY-MM-DD')
  .refine((v) => {
    const d = new Date(`${v}T00:00:00`);
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return d > today;
  }, 'Visit date must be in the future');

const enquirySchema = z.object({
  flat_id: z.coerce.number().int().positive().optional().nullable(),
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  phone,
  email: z.string().trim().email('Enter a valid email address').max(150),
  preferred_visit_date: futureDate
    .optional()
    .nullable()
    .or(z.literal('').transform(() => null)),
  message: z.string().trim().max(1000).optional().nullable(),
});

const societyListQuery = z.object({
  city: z.string().trim().max(80).optional(),
  q: z.string().trim().max(100).optional(),
  bhk: z.coerce.number().int().min(1).max(6).optional(),
  minPrice: z.coerce.number().int().min(0).optional(),
  maxPrice: z.coerce.number().int().min(0).optional(),
  page: z.coerce.number().int().min(1).default(1),
  sort: z.enum(['name', 'price_asc', 'price_desc', 'newest']).default('name'),
});

const idsQuery = z.object({
  ids: z
    .string()
    .default('')
    .transform((s) => [
      ...new Set(
        s
          .split(',')
          .map((x) => Number(x.trim()))
          .filter((n) => Number.isInteger(n) && n > 0)
      ),
    ])
    .refine((a) => a.length <= 3, 'You can compare at most 3 flats'),
});

const loginSchema = z.object({
  email: z.string().trim().email(),
  password: z.string().min(1, 'Password is required'),
});

const FACINGS = [
  'East',
  'West',
  'North',
  'South',
  'North-East',
  'North-West',
  'South-East',
  'South-West',
];
const STATUSES = ['Available', 'Booked', 'Sold'];

const photo = z.object({
  url: z.string().min(1),
  credit: z.string().optional(),
  license: z.string().optional(),
});

const societySchema = z.object({
  name: z.string().trim().min(2).max(150),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .max(160)
    .optional(),
  city: z.string().trim().min(2).max(80),
  locality: z.string().trim().max(120).optional().nullable(),
  description: z.string().max(5000).optional().nullable(),
  latitude: z.coerce.number().min(-90).max(90).optional().nullable(),
  longitude: z.coerce.number().min(-180).max(180).optional().nullable(),
  amenities: z.array(z.string()).optional().default([]),
  gallery: z.array(photo).optional().default([]),
  cover_image: z.string().max(500).optional().nullable(),
});

const buildingSchema = z.object({
  society_id: z.coerce.number().int().positive(),
  name: z.string().trim().min(1).max(80),
  slug: z
    .string()
    .trim()
    .regex(/^[a-z0-9-]+$/)
    .max(100)
    .optional(),
  total_floors: z.coerce.number().int().min(1).max(200),
  footprint_geojson: z.any().optional().nullable(),
  floor_height_m: z.coerce.number().min(2).max(10).optional().default(3),
});

const floorSchema = z.object({
  building_id: z.coerce.number().int().positive(),
  level: z.coerce.number().int().min(-5).max(200),
  label: z.string().trim().min(1).max(50),
});

const flatSchema = z.object({
  floor_id: z.coerce.number().int().positive(),
  flat_number: z.string().trim().min(1).max(20),
  svg_element_id: z
    .string()
    .trim()
    .regex(/^[A-Za-z][\w-]*$/, 'Must be a valid SVG id')
    .max(60),
  unit_type: z.enum(['Apartment', 'Duplex', 'Shop']).default('Apartment'),
  bhk: z.coerce.number().int().min(0).max(6),
  carpet_area_sqft: z.coerce.number().int().positive(),
  super_area_sqft: z.coerce.number().int().positive().optional().nullable(),
  balcony_area_sqft: z.coerce.number().int().min(0).optional().nullable(),
  builtup_area_sqft: z.coerce.number().int().positive().optional().nullable(),
  price_note: z.string().max(255).optional().nullable(),
  facing: z.enum(FACINGS).optional().nullable(),
  price_inr: z.coerce.number().int().positive(),
  status: z.enum(STATUSES).default('Available'),
  photos: z.array(photo).optional().default([]),
  source_ref: z.string().max(255).optional().nullable(),
});

const statusSchema = z.object({ status: z.enum(STATUSES) });
const enquiryStatusSchema = z.object({ status: z.enum(['New', 'Contacted', 'Closed']) });

module.exports = {
  enquirySchema,
  societyListQuery,
  idsQuery,
  loginSchema,
  societySchema,
  buildingSchema,
  floorSchema,
  flatSchema,
  statusSchema,
  enquiryStatusSchema,
};
