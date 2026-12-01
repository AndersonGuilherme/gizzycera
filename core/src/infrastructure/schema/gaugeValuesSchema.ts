import { z } from 'zod';

/** What a line or one of its beats sets on the series gauges: a value from 0 for each gauge id it names, or null to hide it. */
export const gaugeValuesSchema = z.record(z.string(), z.number().min(0).nullable());
