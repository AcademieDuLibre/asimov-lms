/// <reference types="mocha" />

import assert from 'node:assert';

import type { CourseChapterResponse, CourseResponse } from '@blms/types';
import { BRANDS, brandConfig } from '../brands/registry.ts';
import { ALL_ON, PLANB } from './features.fixture.ts';
import {
  FEATURES,
  featureList,
  findLinkUpgrade,
  getChapterTools,
  getFeature,
  getFeatureTabs,
} from './registry.ts';
import { simulatorFeature } from './simulator/simulator.ts';
import type { Feature } from './types.ts';

const course = { id: 'c-1', hasPodcast: true } as unknown as CourseResponse;
const chapter = { chapterId: 'ch-1' } as unknown as CourseChapterResponse;

const noComponent = () => Promise.reject(new Error('not loaded in tests'));
const noIcon = () => null;

const podcast: Feature = {
  id: 'podcast',
  tab: {
    id: 'podcast',
    label: 'features.podcast.tab',
    path: 'podcast',
    appliesTo: (c) =>
      (c as unknown as { hasPodcast?: boolean }).hasPodcast === true,
  },
  link: {
    match: (href) =>
      href.startsWith('https://pod.example/')
        ? { episode: href.slice(20) }
        : null,
    load: noComponent,
  },
  tool: {
    label: 'features.podcast.tool',
    icon: noIcon,
    appliesTo: () => true,
    load: noComponent,
  },
};

const neverApplies: Feature = {
  id: 'never',
  tab: { id: 'never', label: 'x', path: 'never', appliesTo: () => false },
  tool: {
    label: 'features.never.tool',
    icon: noIcon,
    appliesTo: () => false,
    load: noComponent,
  },
};

describe('feature registry', () => {
  it('has unique ids and tab ids apart from upstream tabs', () => {
    const ids = FEATURES.map((f) => f.id);
    assert.strictEqual(new Set(ids).size, ids.length);

    const upstreamTabs = [
      'courseChapter',
      'overview',
      'retakeExam',
      'singleTrialExam',
      'assignment',
      'summerSchool',
      'credits',
    ];
    for (const feature of FEATURES) {
      if (feature.tab) {
        assert.ok(!upstreamTabs.includes(feature.tab.id), feature.tab.id);
      }
    }
  });

  it('finds a feature by id', () => {
    assert.strictEqual(getFeature('simulator')?.id, 'simulator');
    assert.strictEqual(getFeature('podcast', [podcast]), podcast);
    assert.strictEqual(getFeature('nope'), undefined);
  });
});

describe('findLinkUpgrade', () => {
  it('returns the feature that claims the URL, with its params', () => {
    const found = findLinkUpgrade('https://pod.example/ep-1', [
      neverApplies,
      podcast,
    ]);
    assert.strictEqual(found?.feature, podcast);
    assert.deepStrictEqual(found?.params, { episode: 'ep-1' });
  });

  it('routes a mission link to a simulator with that origin', () => {
    const bench = simulatorFeature(['https://bench.example']);
    const found = findLinkUpgrade(
      'https://bench.example/m/wallet-onchain/receive',
      [bench],
    );
    assert.strictEqual(found?.feature, bench);
    assert.deepStrictEqual(found?.params, {
      bench: 'wallet-onchain',
      mission: 'receive',
    });
  });

  it('leaves ordinary links to upstream', () => {
    for (const href of [
      undefined,
      '',
      'https://planb.academy/courses/btc101',
      'https://mempool.space/tx/abc',
      'image.webp',
    ]) {
      assert.strictEqual(findLinkUpgrade(href), null, String(href));
    }
    assert.strictEqual(
      findLinkUpgrade(
        'https://planb.academy/resources/glossary/utxo',
        featureList(PLANB),
      ),
      null,
    );
  });
});

describe('getFeatureTabs', () => {
  it('adds nothing when no feature applies (Academy unchanged)', () => {
    assert.deepStrictEqual(getFeatureTabs(course), []);
    assert.deepStrictEqual(getFeatureTabs(course, [neverApplies]), []);
    assert.deepStrictEqual(getFeatureTabs(course, []), []);
  });

  it('adds the tab of a feature whose data the course has', () => {
    assert.deepStrictEqual(getFeatureTabs(course, [neverApplies, podcast]), [
      {
        id: 'podcast',
        label: 'features.podcast.tab',
        href: '/courses/c-1/podcast',
      },
    ]);
    const without = { id: 'c-2' } as unknown as CourseResponse;
    assert.deepStrictEqual(getFeatureTabs(without, [podcast]), []);
  });

  it('leaves an interface label to the navbar, translates a course one', () => {
    const fr = { id: 'c-3', language: 'fr' } as unknown as CourseResponse;
    const tab = (labelIn?: 'course' | 'interface'): Feature => ({
      id: 'f',
      tab: {
        id: 'f',
        label: 'features.f.tab',
        path: 'f',
        labelIn,
        appliesTo: () => true,
      },
    });
    const translateIn = (key: string, lang: string) => `${key}[${lang}]`;
    const label = (feature: Feature, translate?: typeof translateIn) =>
      getFeatureTabs(fr, [feature], undefined, translate)[0].label;
    assert.strictEqual(label(tab(), translateIn), 'features.f.tab');
    assert.strictEqual(label(tab('interface'), translateIn), 'features.f.tab');
    assert.strictEqual(label(tab('course'), translateIn), 'features.f.tab[fr]');
    // no translator: the key, for the navbar
    assert.strictEqual(label(tab('course')), 'features.f.tab');
  });
});

describe('getChapterTools', () => {
  it('lists only the tools that apply to the chapter', () => {
    assert.deepStrictEqual(getChapterTools(chapter, featureList(PLANB)), []);
    assert.deepStrictEqual(getChapterTools(chapter, [neverApplies, podcast]), [
      podcast,
    ]);
  });

  it('offers a side panel tool only when it has something for the chapter', () => {
    const raw =
      'See [a paper](https://paper.example/x) and a [hash](https://planb.academy/resources/glossary/hash).';
    const linked = {
      chapterId: 'ch-2',
      chapterIndex: 1,
      title: 'Two',
      rawContent: raw,
      sections: [],
      isCourseReview: false,
      isCourseExam: false,
      isSingleTrialExam: false,
      isCourseConclusion: false,
    };
    const data = {
      course: {
        parts: [{ partId: 'p', partIndex: 1, title: 'P', chapters: [linked] }],
      } as unknown as CourseResponse,
      sources: null,
      glossary: [
        {
          fileName: 'hash',
          term: 'Hash',
          definition: 'D.',
          shortDefinition: null,
        },
      ],
    };
    const ids = (
      c: CourseChapterResponse,
      d?: typeof data,
      features = ALL_ON,
    ) => getChapterTools(c, featureList(features), d).map((f) => f.id);
    const two = linked as unknown as CourseChapterResponse;
    assert.deepStrictEqual(ids(two, data), ['sources', 'glossary']);
    // nothing loaded yet, or nothing in this chapter: no tool
    assert.deepStrictEqual(ids(two), []);
    assert.deepStrictEqual(ids(chapter, data), []);
    assert.deepStrictEqual(ids(two, { ...data, glossary: [] }), ['sources']);
    // the side panel off: no tool, whatever the other options
    assert.deepStrictEqual(ids(two, data, { ...ALL_ON, sidePanel: false }), []);
  });
});

describe('feature registry, per academy', () => {
  const ids = (features: readonly Feature[]) => features.map((f) => f.id);

  it('adds nothing to Plan ₿ Academy: no tab, no link upgrade, no tool', () => {
    const planb = featureList(PLANB);
    for (const feature of planb) {
      const tab = feature.tab?.appliesTo({} as CourseResponse, {
        hasSourceFacts: true,
      });
      assert.strictEqual(tab ?? false, false, feature.id);
      assert.strictEqual(feature.tool, undefined, feature.id);
    }
    assert.strictEqual(findLinkUpgrade('https://x.example/m/a/b', planb), null);
  });

  it('lists the same features for every academy, each behind its switch', () => {
    for (const id of Object.keys(BRANDS)) {
      const features = featureList(brandConfig(id).features);
      assert.deepStrictEqual(ids(features), ids(featureList(ALL_ON)), id);
    }
    assert.deepStrictEqual(ids(FEATURES), ids(featureList(PLANB)));
  });
});
