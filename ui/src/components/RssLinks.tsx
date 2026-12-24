import { useState } from 'react';

import { Quality } from '../quality';
import QualitySelection from './QualitySelection';

type RssLinksProps = {
  feedId: string;
};

const RssLinks = ({ feedId }: RssLinksProps) => {
  const [copiedText, setCopiedText] = useState<string>('');
  const [quality, setQuality] = useState(Quality.Maximum);

  const getRssLink = () =>
    `${window.location.origin}/${feedId}/feed${quality === Quality.Maximum ? '' : `?quality=${quality}`}`;

  const copyRssLink = () => {
    void navigator.clipboard.writeText(getRssLink()).then(() => {
      setCopiedText('Copied link to RSS feed 🎉');
      setTimeout(() => setCopiedText(''), 2000);
    });
  };

  return (
    <div className="flex h-44 flex-col items-center gap-6">
      <QualitySelection selection={quality} onSelect={setQuality} />
      <div className="flex gap-4">
        <a href={getRssLink().replace(/^https?:/, 'podcast:')}>
          <img className="h-10 w-10" src="/assets/applepodcasts.svg" alt="Apple Podcasts" />
        </a>
        <a href={`pktc://subscribe/${getRssLink()}`}>
          <img className="h-10 w-10" src="/assets/pocketcasts.svg" alt="Pocket Casts" />
        </a>
        <img className="h-10 w-10 cursor-pointer" src="/assets/rss.svg" alt="RSS" onClick={copyRssLink} />
      </div>
      {copiedText && <p>{copiedText}</p>}
    </div>
  );
};

export default RssLinks;
