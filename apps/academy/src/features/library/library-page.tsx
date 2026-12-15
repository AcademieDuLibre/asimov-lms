import { formatNameForURL } from '@blms/shared';
import type { LibraryItem } from '@blms/types';
import {
  customToast,
  EmptyState,
  Image,
  Loader,
  SegmentedControl,
  SegmentedControlItem,
} from '@blms/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { Link, useNavigate } from '@tanstack/react-router';
import { useContext, useEffect, useState } from 'react';
import { useTranslation } from 'react-i18next';
import { TbBookmark, TbBookmarkFilled } from 'react-icons/tb';

import { PageLayout } from '#src/components/page-layout.tsx';
import { useSmaller } from '#src/hooks/use-smaller.ts';
import { AppContext } from '#src/providers/context.tsx';
import { assetUrl } from '#src/utils/index.ts';
import { trpc } from '#src/utils/trpc.ts';

import {
  filterItems,
  itemHref,
  LIBRARY_FILTERS,
  type LibraryFilter,
} from './library.ts';

/** « My library »: what the user kept, newest first, filtered by kind. */
export const LibraryPage = () => {
  const { t, i18n } = useTranslation();
  const navigate = useNavigate();
  const { session } = useContext(AppContext);
  const isMobile = useSmaller('md');
  const [filter, setFilter] = useState<LibraryFilter>('all');

  useEffect(() => {
    if (session === null) navigate({ to: '/' });
  }, [session, navigate]);

  const {
    data: items,
    isLoading,
    isError,
  } = useQuery(
    trpc.user.library.list.queryOptions(
      { language: i18n.language },
      { enabled: !!session },
    ),
  );

  const shown = filterItems(items ?? [], filter);

  return (
    <PageLayout
      title={t('features.library.title')}
      layoutSize="max"
      showBecomeTeacherButton
    >
      <p className="body-base md:body-large text-neutral-600 max-md:mt-4">
        {t('features.library.intro')}
      </p>
      <SegmentedControl
        variant="outline"
        defaultValue="all"
        value={filter}
        size={isMobile ? 'sm' : 'default'}
        className="w-full md:max-w-[560px] my-4 md:my-8"
      >
        {LIBRARY_FILTERS.map((value) => (
          <SegmentedControlItem
            key={value}
            value={value}
            onClick={() => setFilter(value)}
          >
            <p className="w-full">{t(`features.library.filters.${value}`)}</p>
          </SegmentedControlItem>
        ))}
      </SegmentedControl>

      {!session || isLoading ? (
        <Loader size="s" />
      ) : isError ? (
        <p role="alert" className="body-base text-neutral-600">
          {t('features.library.loadError')}
        </p>
      ) : shown.length === 0 ? (
        <EmptyState
          title={t('features.library.empty')}
          description={t('features.library.emptyHint')}
          icon={TbBookmark}
          linkButton={{
            href: BROWSE_LINKS[filter].href,
            label: t(`features.library.${BROWSE_LINKS[filter].key}`),
          }}
        />
      ) : (
        <ul className="flex flex-col w-full border border-neutral-100 rounded-2xl overflow-hidden">
          {shown.map((item) => (
            <LibraryRow key={`${item.kind}-${item.id}`} item={item} />
          ))}
        </ul>
      )}
    </PageLayout>
  );
};

// Where an empty filter sends the user, to find something to keep
const BROWSE_LINKS: Record<LibraryFilter, { href: string; key: string }> = {
  all: { href: '/learn-anytime', key: 'browseCourses' },
  course: { href: '/learn-anytime', key: 'browseCourses' },
  tutorial: { href: '/tutorials', key: 'browseTutorials' },
  resource: { href: '/resources', key: 'browseResources' },
};

const LibraryRow = ({ item }: { item: LibraryItem }) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const href = itemHref(item, formatNameForURL);

  const remove = useMutation(
    trpc.user.library.remove.mutationOptions({
      onError: () =>
        customToast(t('features.library.error'), {
          closeButton: true,
          color: 'warning',
          mode: 'light',
        }),
      onSuccess: () =>
        queryClient.invalidateQueries({
          queryKey: trpc.user.library.pathKey(),
        }),
    }),
  );

  const kind =
    item.kind === 'resource' && item.category
      ? t(`features.library.categories.${item.category}`, {
          defaultValue: t('features.library.filters.resource'),
        })
      : t(`features.library.kinds.${item.kind}`);

  const content = (
    <>
      {item.path && item.image ? (
        <Image
          src={assetUrl(item.path, item.image, item.lastCommit ?? undefined)}
          alt=""
          breakpoints={{ default: 96, md: 160 }}
          loading="lazy"
          className="shrink-0 object-cover [overflow-clip-margin:unset] aspect-square rounded-lg md:rounded-2xl size-12 md:size-16 border-[0.5px] border-neutral-100"
        />
      ) : (
        <span className="shrink-0 flex items-center justify-center rounded-lg md:rounded-2xl size-12 md:size-16 bg-neutral-50 text-neutral-400">
          <TbBookmark size={24} aria-hidden />
        </span>
      )}
      <span className="flex flex-col gap-0.5 min-w-0">
        <span className="body-base-bold md:subtitle-base text-black line-clamp-2">
          {item.title}
        </span>
        <span className="body-small md:body-base text-neutral-500 line-clamp-1">
          {kind}
        </span>
      </span>
    </>
  );

  return (
    <li className="flex items-center gap-2 p-2 md:px-4 border-b border-neutral-100 last:border-b-0">
      {href ? (
        <Link
          to={href}
          className="flex items-center gap-4 md:gap-6 grow min-w-0 rounded-2xl p-1 hover:bg-neutral-50"
        >
          {content}
        </Link>
      ) : (
        <span className="flex items-center gap-4 md:gap-6 grow min-w-0 p-1">
          {content}
        </span>
      )}
      <button
        type="button"
        onClick={() => remove.mutate({ id: item.id, kind: item.kind })}
        disabled={remove.isPending}
        aria-label={t('features.library.remove')}
        title={t('features.library.remove')}
        className="shrink-0 flex items-center justify-center size-10 rounded-full text-orange-500 hover:bg-neutral-50 disabled:opacity-60"
      >
        <TbBookmarkFilled size={22} aria-hidden />
      </button>
    </li>
  );
};
