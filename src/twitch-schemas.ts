import { z } from 'zod';

const durationUnitsInSeconds = { h: 60 * 60, m: 60, s: 1 };

const parseDuration = (duration: string) =>
  [...duration.matchAll(/(\d+)([hms])/g)].reduce(
    (total, [, value, unit]) =>
      total + Number(value) * durationUnitsInSeconds[unit as keyof typeof durationUnitsInSeconds],
    0,
  );

export const userSchema = z.object({
  id: z.string(),
  login: z.string(),
  display_name: z.string(),
  description: z.string(),
  profile_image_url: z.string(),
});

export const videoSchema = z.object({
  id: z.string(),
  title: z.string(),
  type: z.string(),
  published_at: z.coerce.date(),
  duration: z.string().default('').transform(parseDuration),
});

export const streamSchema = z.object({
  started_at: z.coerce.date(),
});

export const accessTokenSchema = z.object({
  data: z.object({
    videoPlaybackAccessToken: z.object({
      value: z.string(),
      signature: z.string(),
    }),
  }),
});
