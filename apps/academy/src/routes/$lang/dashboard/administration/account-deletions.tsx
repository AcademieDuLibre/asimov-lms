import { createFileRoute, redirect } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { AccountDeletionsReview } from '#src/features/account-deletion/account-deletions-review.tsx';

// Deleted accounts and why they left, for admins
// (src/features/account-deletion), on when the `accountDeletion` option is
export const Route = createFileRoute(
  '/$lang/dashboard/administration/account-deletions',
)({
  beforeLoad: () => {
    if (!academy.features.accountDeletion) {
      throw redirect({ replace: true, to: '/' });
    }
  },
  component: AccountDeletionsReview,
});
