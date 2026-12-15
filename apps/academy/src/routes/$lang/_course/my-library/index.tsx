import { createFileRoute, redirect } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { LibraryPage } from '#src/features/library/library-page.tsx';

// The user's library (src/features/library), served when the `library` option is on
export const Route = createFileRoute('/$lang/_course/my-library/')({
  beforeLoad: () => {
    if (!academy.features.library) {
      throw redirect({ replace: true, to: '/' });
    }
  },
  component: LibraryPage,
});
