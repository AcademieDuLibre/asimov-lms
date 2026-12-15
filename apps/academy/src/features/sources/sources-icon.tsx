import type { ComponentProps } from 'react';

/**
 * The sources mark: a sheet with its lines, drawn on a 12 × 12 pixel grid
 * like the pixel icons of the menu. It takes the text colour.
 */
export const SourcesIcon = (props: ComponentProps<'svg'>) => (
  <svg
    viewBox="0 0 12 12"
    fill="currentColor"
    shapeRendering="crispEdges"
    aria-hidden="true"
    {...props}
  >
    {/* the sheet, its top right corner folded */}
    <path d="M2 1h6v1H3v9h6V4h1v8H2z" />
    <path d="M8 1h1v1H8zM9 2h1v1H9zM7 2h1v2H7zM8 3h2v1H8z" />
    {/* its lines */}
    <path d="M4 5h4v1H4zM4 7h4v1H4zM4 9h3v1H4z" />
  </svg>
);
