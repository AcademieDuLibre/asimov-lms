import { Fragment } from 'react';
import { citationParts } from './references.ts';
import type { Citation } from './sources.ts';

/** A reference's words, its title in italics (`citationParts`). */
export const CitationText = ({ citation }: { citation: Citation }) => (
  <>
    {citationParts(citation).map((part, i) => (
      <Fragment key={`${part.emphasis}${part.text}`}>
        {i > 0 && ' '}
        {part.emphasis ? <em>{part.text}</em> : part.text}
      </Fragment>
    ))}
  </>
);
