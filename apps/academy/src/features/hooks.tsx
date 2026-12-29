import type { CourseChapterResponse } from '@blms/types';
import {
  type ComponentType,
  type LazyExoticComponent,
  lazy,
  type ReactNode,
  Suspense,
} from 'react';
import { LinkRenderer } from '#src/components/Markdown/Renderers/link-renderer.tsx';
import { FEATURES, findLinkUpgrade, getChapterTools } from './registry.ts';
import type { ChapterToolProps, Feature, LinkUpgradeProps } from './types.ts';
import { useTranslate } from './use-translate.ts';

/**
 * The React side of the registry: what the upstream hook lines render.
 * Lazy components are built once per feature, at module load.
 */
const linkComponents = new Map<
  string,
  LazyExoticComponent<ComponentType<LinkUpgradeProps>>
>(
  FEATURES.flatMap((feature) =>
    feature.link ? [[feature.id, lazy(feature.link.load)] as const] : [],
  ),
);

const toolComponents = new Map<
  string,
  LazyExoticComponent<ComponentType<ChapterToolProps>>
>(
  FEATURES.flatMap((feature) =>
    feature.tool ? [[feature.id, lazy(feature.tool.load)] as const] : [],
  ),
);

/**
 * A chapter link: the feature component when a feature claims the URL,
 * otherwise upstream's `LinkRenderer`, unchanged.
 */
export const FeatureLink = ({
  href,
  children,
}: {
  href?: string;
  children?: ReactNode;
}) => {
  const plain = <LinkRenderer href={href}>{children}</LinkRenderer>;

  const upgrade = findLinkUpgrade(href);
  const Upgraded = upgrade ? linkComponents.get(upgrade.feature.id) : undefined;
  if (!href || !upgrade || !Upgraded) return plain;

  return (
    <Suspense fallback={plain}>
      <Upgraded href={href} params={upgrade.params}>
        {children}
      </Upgraded>
    </Suspense>
  );
};

/** One chapter tool of the registry, loaded when first shown. */
export const ChapterTool = ({
  feature,
  chapter,
}: {
  feature: Feature;
  chapter: CourseChapterResponse;
}) => {
  const Tool = toolComponents.get(feature.id);
  return Tool ? (
    <Suspense fallback={null}>
      <Tool chapter={chapter} />
    </Suspense>
  ) : null;
};

/**
 * The right column of the chapter page: the tools that apply to this
 * chapter, under their names, or nothing. The column is hidden below 2xl
 * (upstream layout); with the side panel on (`side-panel/`), the panel
 * holds them instead, at every width.
 */
export const FeatureToolSlot = ({
  chapter,
}: {
  chapter: CourseChapterResponse;
}) => {
  const { t } = useTranslate();
  const tools = getChapterTools(chapter);
  if (tools.length === 0) return null;

  return (
    <div className="mt-6 flex flex-col gap-4">
      {tools.map((feature) => (
        <section key={feature.id} className="flex flex-col gap-2">
          {feature.tool && (
            <h2 className="body-extra-small-bold">{t(feature.tool.label)}</h2>
          )}
          <ChapterTool feature={feature} chapter={chapter} />
        </section>
      ))}
    </div>
  );
};
