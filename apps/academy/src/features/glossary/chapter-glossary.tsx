import { Loader } from '@blms/ui';
import { useMemo } from 'react';
import { useGlossary } from '#src/providers/glossaryContext.tsx';
import type { ChapterToolProps } from '../types.ts';
import { useInterfaceLanguage, useTranslate } from '../use-translate.ts';
import { bubbleDefinition, chapterGlossaryWords } from './glossary.ts';

/**
 * The chapter's glossary words, a tool of the side panel: each word the
 * chapter links to the glossary, its short definition (the bubble's) and
 * its page. A word the glossary does not hold is left out.
 */
const ChapterGlossary = ({ chapter }: ChapterToolProps) => {
  const { glossaryMap, isLoading } = useGlossary();
  const language = useInterfaceLanguage();
  const { t } = useTranslate(language);
  const words = useMemo(
    () => chapterGlossaryWords(chapter, glossaryMap.values()),
    [chapter, glossaryMap],
  );

  if (isLoading) return <Loader size="s" />;
  if (words.length === 0) {
    return (
      <p className="text-sm text-neutral-600">
        {t('features.glossary.toolEmpty')}
      </p>
    );
  }
  return (
    <ul className="flex flex-col gap-4">
      {words.map((word) => (
        <li key={word.fileName} className="flex flex-col gap-1">
          <a
            href={`/${language}/resources/glossary/${encodeURIComponent(word.fileName)}`}
            target="_blank"
            rel="noopener noreferrer"
            className="w-fit text-sm font-semibold leading-snug text-black hover:text-orange-600 hover:underline focus-visible:outline-2 focus-visible:outline-orange-500 [overflow-wrap:anywhere]"
          >
            {word.term}
            <span aria-hidden> ↗</span>
          </a>
          <p className="text-sm leading-[1.5] text-neutral-700">
            {bubbleDefinition(word)}
          </p>
        </li>
      ))}
    </ul>
  );
};

export default ChapterGlossary;
