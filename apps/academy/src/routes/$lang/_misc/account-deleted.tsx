import { createFileRoute, redirect } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { AccountDeletedPage } from '#src/features/account-deletion/account-deleted-page.tsx';

// The page after an account's deletion (src/features/account-deletion),
// on when the `accountDeletion` option is
export const Route = createFileRoute('/$lang/_misc/account-deleted')({
  beforeLoad: () => {
    if (!academy.features.accountDeletion) {
      throw redirect({ replace: true, to: '/' });
    }
  },
  component: AccountDeletedPage,
});
