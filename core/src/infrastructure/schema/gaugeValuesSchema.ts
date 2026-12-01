import { z } from 'zod';

/** What a line or one of its beats sets on the series gauges: a value from 0 for each gauge id it names, `true` to show a tag, or null to hide it. */
export const gaugeValuesSchema = z.record(z.string(), z.union([z.number().min(0), z.literal(true)]).nullable());
