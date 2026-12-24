import { withCache } from 'podcast-feeds';
import { z } from 'zod';

import { streamSchema, userSchema, videoSchema } from './twitch-schemas';

const { TWITCH_API_CLIENT_ID, TWITCH_API_SECRET } = process.env;

if (!TWITCH_API_CLIENT_ID || !TWITCH_API_SECRET) {
  throw new Error('TWITCH_API_CLIENT_ID and TWITCH_API_SECRET environment variables are required');
}

const MAX_STREAM_START_DIFFERENCE = 15 * 60 * 1000;

const getAuthToken = withCache({ cacheKey: 'twitch-auth-token', timeToLive: 23 * 60 * 60 }, () =>
  fetch('https://id.twitch.tv/oauth2/token', {
    method: 'POST',
    body: new URLSearchParams({
      client_id: TWITCH_API_CLIENT_ID,
      client_secret: TWITCH_API_SECRET,
      grant_type: 'client_credentials',
    }),
  })
    .then((response) => response.json())
    .then((data) => z.object({ access_token: z.string().min(1) }).parse(data).access_token),
);

const fetchFromTwitchApi = <TItemSchema extends z.ZodType>(
  resource: string,
  parameters: Record<string, string>,
  itemSchema: TItemSchema,
) =>
  getAuthToken()
    .then((authToken) =>
      fetch(`https://api.twitch.tv/helix/${resource}?${new URLSearchParams(parameters)}`, {
        headers: { Authorization: `Bearer ${authToken}`, 'Client-Id': TWITCH_API_CLIENT_ID },
      }),
    )
    .then(async (response) => {
      const data = await response.json();

      if (!response.ok) {
        throw new Error(data.message);
      }

      return data;
    })
    .then((data) => z.object({ data: z.array(itemSchema) }).parse(data).data)
    .catch((error) => {
      console.error(`Twitch API request failed (${resource}) - ${error.message}`);
      return undefined;
    });

const cacheOptions = { cacheKey: (feedId: string) => feedId.toLowerCase(), timeToLive: 15 * 60 };

export const fetchFeed = withCache(cacheOptions, async (username: string) => {
  if (!/^[a-z0-9]\w{0,24}$/i.test(username)) {
    return undefined;
  }

  const [user] = (await fetchFromTwitchApi('users', { login: username.toLowerCase() }, userSchema)) ?? [];

  if (!user) {
    return undefined;
  }

  return {
    id: user.login,
    userId: user.id,
    name: user.display_name,
    description: user.description,
    imageUrl: user.profile_image_url,
    link: `https://twitch.tv/${user.login}`,
  };
});

export const fetchVideosForFeed = withCache(cacheOptions, async (feedId: string) => {
  const feed = await fetchFeed(feedId);
  const videos = feed ? await fetchFromTwitchApi('videos', { user_id: feed.userId }, videoSchema) : undefined;

  if (!feed || !videos) {
    throw new Error(`Could not fetch videos (${feedId})`);
  }

  if (videos.length === 0) {
    return [];
  }

  const [currentStream] = (await fetchFromTwitchApi('streams', { user_id: feed.userId }, streamSchema)) ?? [];

  const isInProgress = (publishedAt: Date) =>
    !!currentStream &&
    Math.abs(currentStream.started_at.getTime() - publishedAt.getTime()) < MAX_STREAM_START_DIFFERENCE;

  return videos
    .filter(({ type }) => type === 'upload' || type === 'archive')
    .map((video) => ({
      id: video.id,
      title: video.title,
      date: video.published_at,
      duration: isInProgress(video.published_at) ? undefined : video.duration,
      link: `https://twitch.tv/videos/${video.id}`,
    }));
});
