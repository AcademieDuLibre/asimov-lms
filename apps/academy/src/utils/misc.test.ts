/// <reference types="mocha" />

import assert from 'node:assert';

import { fixEmbedUrl } from './misc.ts';

const HOST = 'https://peertube.planb.academy';
const ID = '9cRjAEeyiBgA4NPSMKmDxN';
const EMBED = `${HOST}/videos/embed/${ID}`;

describe('fixEmbedUrl', () => {
  it('embeds every page URL of a PeerTube video', () => {
    assert.strictEqual(fixEmbedUrl(`${HOST}/videos/watch/${ID}`), EMBED);
    assert.strictEqual(fixEmbedUrl(`${HOST}/w/${ID}`), EMBED);
    assert.strictEqual(fixEmbedUrl(`${HOST}/videos/${ID}`), EMBED);
  });

  it('keeps the query of a PeerTube URL', () => {
    assert.strictEqual(
      fixEmbedUrl(`${HOST}/videos/watch/${ID}?start=1m2s`),
      `${EMBED}?start=1m2s`,
    );
  });

  it('moves a legacy PeerTube host to the current one', () => {
    assert.strictEqual(
      fixEmbedUrl(`https://peertube.planb.network/videos/watch/${ID}`),
      EMBED,
    );
  });

  it('leaves an embed URL as it is', () => {
    assert.strictEqual(fixEmbedUrl(EMBED), EMBED);
  });

  it('still embeds YouTube URLs', () => {
    assert.strictEqual(
      fixEmbedUrl('https://www.youtube.com/watch?v=abc123'),
      'https://www.youtube.com/embed/abc123',
    );
    assert.strictEqual(
      fixEmbedUrl('https://youtu.be/abc123'),
      'https://youtube.com/embed/abc123',
    );
  });
});
