import { serveStatic } from '@hono/bun';
import { Hono } from 'hono';
import {
  createContentServer,
  createEventBus,
  createFeedDataProvider,
  createFeedGenerator,
  createStreamingProvider,
  createWebServer,
} from 'podcast-feeds';

import { Quality } from './src/quality';
import * as streamingService from './src/streaming-service';
import * as twitchService from './src/twitch-service';

const webServerConfiguration = {
  feedApiRoute: '/:feedId/feed',
  contentApiRoute: '/videos/:contentId',
} as const;

const createTwitchWebServer = (quality: Quality) => {
  const eventBus = createEventBus();
  const urlQuery = quality === Quality.Maximum ? '' : `?quality=${quality}`;

  const feedDataProvider = createFeedDataProvider({
    eventBus,
    fetchFeedData: (feedId, options) =>
      twitchService.fetchFeed(feedId).then((feed) =>
        feed
          ? {
              feedId: feed.id,
              title: feed.name,
              description: feed.description,
              feedUrl: `${options.baseUrl}/${encodeURIComponent(feed.id)}/feed${urlQuery}`,
              sourceUrl: feed.link,
              imageUrl: feed.imageUrl,
            }
          : undefined,
      ),
    fetchFeedContent: (feedData, options) =>
      twitchService.fetchVideosForFeed(feedData.feedId).then((videos) =>
        videos.map((video) => ({
          contentId: video.id,
          title: video.title,
          description: video.link,
          date: video.date,
          duration: video.duration,
          contentUrl: `${options.baseUrl}/videos/${encodeURIComponent(video.id)}.m3u8${urlQuery}`,
          contentType: quality === Quality.Audio ? 'M4A' : 'HLS',
          sourceUrl: video.link,
        })),
      ),
  });

  const contentServer = createContentServer({
    configuration: {
      getContentServerUrl: ({ fileName }) => `/content/${fileName}`,
    },
    eventBus,
    streamingProvider: createStreamingProvider({
      configuration: { cacheStreamingUrlTimeToLive: 10 * 60 },
      fetchStreamingUrl: (contentId) => streamingService.getStreamingUrl(contentId, quality),
    }),
  });

  return createWebServer({
    configuration: webServerConfiguration,
    feedGenerator: createFeedGenerator({ feedDataProvider }),
    contentServer,
  });
};

const defaultWebServer = createTwitchWebServer(Quality.Maximum);

const webServersByQuality = new Map(
  [Quality.Audio, Quality.P480, Quality.P720, Quality.Auto].map((quality) => [quality, createTwitchWebServer(quality)]),
);

const webServer = new Hono();

webServer.get('/api/search/:searchText', async (context) => {
  const { searchText } = context.req.param();
  const feed = await twitchService.fetchFeed(searchText);

  if (!feed) {
    return context.text('Could not find channel', 404);
  }

  return context.json(feed);
});

webServer.on(
  'GET',
  [webServerConfiguration.feedApiRoute, webServerConfiguration.contentApiRoute],
  async (context, next) => {
    const qualityWebServer = webServersByQuality.get(Number(context.req.query('quality')));

    if (qualityWebServer) {
      return await qualityWebServer.fetch(context.req.raw);
    }

    return await next();
  },
);

webServer.route('/', defaultWebServer);

webServer.use(serveStatic({ root: './static' }));
webServer.get('*', serveStatic({ path: './static/index.html' }));

Bun.serve({
  port: 3001,
  fetch: webServer.fetch,
  idleTimeout: 120,
});

console.log('twitchPOD is up and running');
