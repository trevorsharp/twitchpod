import { Quality } from './quality';
import { accessTokenSchema } from './twitch-schemas';

const TWITCH_WEB_CLIENT_ID = 'kimne78kx3ncx6brgo4mv6wki5h1ko';
const ACCESS_TOKEN_QUERY_HASH = '0828119ded1c13477966434e15800ff57ddacf13ba1911c129dc2200705b0712';

const fetchAccessToken = (videoId: string) =>
  fetch('https://gql.twitch.tv/gql', {
    method: 'POST',
    headers: { 'Client-Id': TWITCH_WEB_CLIENT_ID },
    body: JSON.stringify({
      operationName: 'PlaybackAccessToken',
      extensions: { persistedQuery: { version: 1, sha256Hash: ACCESS_TOKEN_QUERY_HASH } },
      variables: { isLive: false, login: '', isVod: true, vodID: videoId, playerType: 'embed' },
    }),
  })
    .then((response) => response.json())
    .then((data) => accessTokenSchema.parse(data).data.videoPlaybackAccessToken);

const fetchPlaylist = async (videoId: string) => {
  const accessToken = await fetchAccessToken(videoId);

  const parameters = new URLSearchParams({
    client_id: TWITCH_WEB_CLIENT_ID,
    token: accessToken.value,
    sig: accessToken.signature,
    allow_source: 'true',
    allow_audio_only: 'true',
  });

  const url = `https://usher.ttvnw.net/vod/${videoId}.m3u8?${parameters}`;
  const response = await fetch(url);

  if (!response.ok) {
    throw new Error(`Playlist request failed with status ${response.status}`);
  }

  const streams = [
    ...(await response.text()).matchAll(/^#EXT-X-MEDIA:.*NAME="([^"]+)".*\n#EXT-X-STREAM-INF:.*\n(\S+)/gm),
  ].map(([, name, url]) => ({ name, url }));

  return { url, streams };
};

const getStreamName = (quality: Quality) => {
  switch (quality) {
    case Quality.P720:
      return '720p';
    case Quality.P480:
      return '480p';
    case Quality.Audio:
      return 'Audio Only';
    default:
      return undefined;
  }
};

export const getStreamingUrl = async (contentId: string, quality: Quality) => {
  const videoId = contentId.replace(/\.m3u8$/i, '');

  if (!/^\d+$/.test(videoId)) {
    return undefined;
  }

  const playlist = await fetchPlaylist(videoId).catch((error) => {
    console.error(`Failed to get streaming URL (${videoId}) - ${error.message}`);
    return undefined;
  });

  if (!playlist) {
    return undefined;
  }

  if (quality === Quality.Auto) {
    return playlist.url;
  }

  const streamName = getStreamName(quality);
  const stream = streamName ? playlist.streams.find(({ name }) => name?.startsWith(streamName)) : undefined;

  return (stream ?? playlist.streams[0])?.url;
};
