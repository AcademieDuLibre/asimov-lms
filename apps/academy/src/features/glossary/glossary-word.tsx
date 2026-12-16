import { cn } from '@blms/ui';
import { useMemo } from 'react';
import { useGlossary } from '#src/providers/glossaryContext.tsx';
import { Bubble } from '../bubble.tsx';
import type { LinkUpgradeProps } from '../types.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { bubbleDefinition, findGlossaryWord } from './glossary.ts';

/** Before opening on a hover: a pointer only passing over the word opens nothing. */
const HOVER_DELAY_MS = 300;

/**
 * A glossary word of a chapter: dotted underline, its short definition in
 * the shared bubble (a card in the middle of a phone), and its page in a
 * new tab. A word the glossary does not hold stays plain text, as upstream
 * shows a glossary link in production.
 */
const GlossaryWord = ({ params, children }: LinkUpgradeProps) => {
  const { glossaryMap } = useGlossary();
  const language = useInterfaceLanguage();
  const { t } = useTranslate(language);
  const slug = params.slug ?? '';
  const word = useMemo(
    () => findGlossaryWord(glossaryMap.values(), slug),
    [glossaryMap, slug],
  );

  if (!word) return <span>{children}</span>;

  const title = t('features.glossary.word', { term: word.term });
  return (
    <Bubble
      title={title}
      phone="center"
      hoverDelay={HOVER_DELAY_MS}
      closeLabel={t('words.close')}
      trigger={(props) => (
        <button
          type="button"
          aria-haspopup="dialog"
          {...props}
          className={cn(
            'cursor-help rounded-sm border-b border-dotted border-neutral-400 text-inherit transition-colors hover:border-orange-500 hover:text-orange-600 focus-visible:outline-2 focus-visible:outline-orange-500 dark:border-neutral-500',
            props['aria-expanded'] && 'border-orange-500 text-orange-600',
          )}
        >
          {children}
        </button>
      )}
    >
      <p className="text-xs font-medium uppercase tracking-wide text-neutral-500 dark:text-neutral-400">
        {t('features.glossary.label')}
      </p>
      <p className="text-base font-semibold leading-snug [overflow-wrap:anywhere]">
        {word.term}
      </p>
      <p className="line-clamp-6 text-sm leading-[1.5] text-neutral-800 dark:text-neutral-200">
        {bubbleDefinition(word)}
      </p>
      <a
        href={`/${language}/resources/glossary/${encodeURIComponent(word.fileName)}`}
        target="_blank"
        rel="noopener noreferrer"
        className="mt-1 w-fit text-sm font-medium text-orange-500 hover:text-orange-600 hover:underline"
      >
        {t('features.glossary.see')}
        <span aria-hidden> ↗</span>
      </a>
    </Bubble>
  );
};

export default GlossaryWord;
