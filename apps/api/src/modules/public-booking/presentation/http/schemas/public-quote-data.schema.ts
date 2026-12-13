import { z } from 'zod';
import { bookingDataSchema } from '../../../../scheduling/presentation/http/schemas/booking-data.schema';

const money = z.number().int().nonnegative();
const quote = z.object({
  totalGrossCents: money, totalPromoSavingsCents: money, totalDiscountCents: money,
  totalNetCents: money, items: bookingDataSchema.shape.items,
}).strict();

export const publicQuoteDataSchema = z.object({
  onlinePix: quote,
  onlineCard: quote.optional(),
  onSite: quote,
}).strict();
