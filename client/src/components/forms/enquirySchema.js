import { z } from 'zod';

const today = () => {
  const d = new Date();
  d.setHours(0, 0, 0, 0);
  return d;
};

/** Same rules as the server (server/src/utils/schemas.js). */
export const enquirySchema = z.object({
  name: z.string().trim().min(2, 'Name must be at least 2 characters').max(100, 'Name is too long'),
  phone: z
    .string()
    .trim()
    .transform((v) => v.replace(/[\s-]/g, ''))
    .refine((v) => /^(\+91)?[6-9]\d{9}$/.test(v), 'Enter a valid 10-digit Indian mobile number'),
  email: z.string().trim().email('Enter a valid email address'),
  preferred_visit_date: z
    .string()
    .optional()
    .refine((v) => !v || new Date(`${v}T00:00:00`) > today(), 'Visit date must be in the future'),
  message: z.string().max(1000, 'Message is too long').optional(),
});
