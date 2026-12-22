import { useGreater } from '#src/hooks/use-greater.ts';
import { resourcesTabs } from '#src/routes/$lang/resources/index.tsx';
import {
  type BackLink,
  type ResourceNav,
  resourceNav,
} from './resource-nav.ts';

/**
 * The navigation props of a resource's page: spread into its `PageLayout`
 * in place of `backLink`.
 */
export const useResourceNav = (backLink: BackLink): ResourceNav => {
  // the breakpoint is unknown at the first render: the window says it then
  const wide = useGreater('lg') ?? window.innerWidth >= 1024;
  return resourceNav(backLink, resourcesTabs, wide);
};
