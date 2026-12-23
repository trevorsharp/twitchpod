import { Quality } from "@/types";
import { getVodPlaylist } from "@/services/m3u8Service";

const getStreamUrl = async (videoId: string, quality: Quality) => {
  const { url: autoUrl, streams } = await getVodPlaylist(videoId);
  const maximumUrl = streams[0]?.url;

  if (!maximumUrl) throw `Video not found with id ${videoId}`;

  switch (quality) {
    case Quality.Auto:
      return autoUrl;
    case Quality.P720:
      return streams.find((x) => x.quality?.startsWith("720p"))?.url ?? maximumUrl;
    case Quality.P480:
      return streams.find((x) => x.quality === "480p")?.url ?? maximumUrl;
    case Quality.Audio:
      return streams.find((x) => x.quality === "Audio Only")?.url ?? maximumUrl;
    default:
      return maximumUrl;
  }
};

export { getStreamUrl };
