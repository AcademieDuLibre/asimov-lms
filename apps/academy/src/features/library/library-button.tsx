import type { LibraryItemRef } from '@blms/types';
import {
  cn,
  customToast,
  Tooltip,
  TooltipArrow,
  TooltipContent,
  TooltipProvider,
  TooltipTrigger,
} from '@blms/ui';
import { useMutation, useQuery, useQueryClient } from '@tanstack/react-query';
import { type ReactNode, useContext } from 'react';
import { useTranslation } from 'react-i18next';
import { TbBookmark, TbBookmarkFilled, TbCheck } from 'react-icons/tb';

import { academy } from '#src/brands/academy.ts';
import { AuthModalState } from '#src/components/AuthModals/props.ts';
import { useAuthModal } from '#src/providers/auth.tsx';
import { AppContext } from '#src/providers/context.tsx';
import { trpc } from '#src/utils/trpc.ts';

import { isKept } from './library.ts';

interface LibraryButtonProps {
  item: LibraryItemRef;
  className?: string;
}

/**
 * The bookmark of a course, tutorial or resource page: keeps it in the
 * user's library, or takes it out. Signed out, it opens the sign-in. Nothing
 * when the `library` option is off.
 */
export const LibraryButton = (props: LibraryButtonProps) =>
  academy.features.library ? <LibraryButtonContent {...props} /> : null;

/**
 * A page title with the bookmark at its end. Without an item, or with the
 * `library` option off, the title alone, exactly as the page draws it.
 */
export const WithLibraryButton = ({
  item,
  children,
}: {
  item?: LibraryItemRef;
  children: ReactNode;
}) =>
  academy.features.library && item ? (
    <div className="flex gap-4 w-full items-center [&>h1]:w-full">
      {children}
      <LibraryButtonContent item={item} />
    </div>
  ) : (
    children
  );

const LibraryButtonContent = ({ item, className }: LibraryButtonProps) => {
  const { t } = useTranslation();
  const queryClient = useQueryClient();
  const { session } = useContext(AppContext);
  const { openAuthModal } = useAuthModal();
  const isLoggedIn = !!session?.user;

  const { data: kept } = useQuery(
    trpc.user.library.ids.queryOptions(undefined, {
      enabled: isLoggedIn,
      staleTime: 60_000,
    }),
  );
  const isSaved = isLoggedIn && isKept(kept, item);

  // The bookmark shows the new state at once, then the lists reload
  const refresh = (saved: boolean) => {
    queryClient.setQueryData(trpc.user.library.ids.queryKey(), (old) => {
      const others = (old ?? []).filter(
        (entry) => entry.kind !== item.kind || entry.id !== item.id,
      );
      return saved ? [item, ...others] : others;
    });
    return queryClient.invalidateQueries({
      queryKey: trpc.user.library.pathKey(),
    });
  };
  const onError = (error: { data?: { code?: string } | null }) =>
    customToast(
      t(
        error.data?.code === 'TOO_MANY_REQUESTS'
          ? 'features.library.full'
          : 'features.library.error',
      ),
      {
        closeButton: true,
        color: 'warning',
        mode: 'light',
      },
    );

  const save = useMutation(
    trpc.user.library.save.mutationOptions({
      onError,
      onSuccess: () => {
        customToast(t('features.library.added'), {
          color: 'success',
          icon: TbCheck,
          mode: 'light',
          time: 3000,
        });
        return refresh(true);
      },
    }),
  );
  const remove = useMutation(
    trpc.user.library.remove.mutationOptions({
      onError,
      onSuccess: () => refresh(false),
    }),
  );
  const isPending = save.isPending || remove.isPending;

  const label = isSaved
    ? t('features.library.remove')
    : t('features.library.add');

  const onClick = () => {
    if (!isLoggedIn) {
      openAuthModal(AuthModalState.SignIn);
      return;
    }
    if (isPending) return;
    if (isSaved) remove.mutate(item);
    else save.mutate(item);
  };

  const Icon = isSaved ? TbBookmarkFilled : TbBookmark;

  return (
    <TooltipProvider>
      <Tooltip delayDuration={0}>
        <TooltipTrigger asChild>
          <button
            type="button"
            onClick={onClick}
            aria-label={label}
            disabled={isPending}
            className={cn(
              'shrink-0 flex items-center justify-center size-10 rounded-full border border-neutral-300 bg-white text-neutral-900 transition-colors hover:border-orange-500 hover:text-orange-500 disabled:opacity-60',
              isSaved && 'border-orange-500 text-orange-500',
              className,
            )}
          >
            <Icon size={22} aria-hidden />
          </button>
        </TooltipTrigger>
        <TooltipContent
          sideOffset={5}
          side="top"
          className="shadow-none! text-xs! w-fit px-3! bg-neutral-50 rounded-full border-0!"
        >
          <TooltipArrow className="fill-neutral-50" width={9} height={7} />
          <span className="text-xs">{label}</span>
        </TooltipContent>
      </Tooltip>
    </TooltipProvider>
  );
};
