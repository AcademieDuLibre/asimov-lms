export enum TokenType {
  ValidateEmail = 'validate_email',
  ResetPassword = 'reset_password',
  Login = 'login',
}

export enum UserRole {
  Student = 'student',
  Professor = 'professor',
  Community = 'community',
  Contributor = 'contributor',
  Admin = 'admin',
  Superadmin = 'superadmin',
}

/**
 * Fine-grained access control over resources for admin users.
 */
export enum UserPermission {
  Bookings = 'admin:bookings',
  Career = 'admin:career',
  Courses = 'admin:courses',
  EducatorContent = 'admin:educatorContent',
  Quizzes = 'admin:quizzes',
  Coupons = 'admin:coupons',
  Tutorials = 'admin:tutorials',
  // Contribute app permissions
  ContributeReviewer = 'contribute:reviewer',
  ContributeAssign = 'contribute:assign',
}

// Days between an account's deletion and the erasure of its data
export const ACCOUNT_DELETION_GRACE_DAYS = 7;

// The longest answer to why a user deletes the account
export const ACCOUNT_DELETION_FEEDBACK_MAX = 2000;
