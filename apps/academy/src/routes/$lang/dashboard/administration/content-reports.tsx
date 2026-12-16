import { createFileRoute, redirect } from '@tanstack/react-router';
import { academy } from '#src/brands/academy.ts';
import { ReportsReview } from '#src/features/report/reports-review.tsx';

// Readers' reports, the review side (src/features/report), on when
// the `contentReports` option is
export const Route = createFileRoute(
  '/$lang/dashboard/administration/content-reports',
)({
  beforeLoad: () => {
    if (!academy.features.contentReports) {
      throw redirect({ replace: true, to: '/' });
    }
  },
  component: ReportsReview,
});
