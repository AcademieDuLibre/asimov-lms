export interface GitHubSyncConfig {
  cdnPath: string;
  syncPath: string;
  publicRepositoryUrl: string;
  publicRepositoryBranch: string;
  privateRepositoryUrl: string | null;
  privateRepositoryBranch: string;
  githubAccessToken: string | null;
  githubPrToken: string | null;
}

export interface SendGridConfig {
  key: string | null;
  email: string | null;
  enable: boolean;
}

// How the instance sends its emails. `sendgrid`: SendGrid's API and
// its templates (upstream's way); `smtp`: any SMTP server, with the templates
// kept in the repository; `none`: nothing is sent, the email is logged.
export interface EmailConfig {
  transport: 'sendgrid' | 'smtp' | 'none';
  /**
   * `smtp://user:password@host:port`, upgraded with STARTTLS (required unless
   * `?requireTLS=false`), or `smtps://` for TLS from the start.
   */
  smtpUrl: string | null;
  /** The sender's address, and the name shown with it (SMTP only). */
  from: string | null;
  fromName: string | null;
  /** Where answers go, and the address users are told to write to. */
  replyTo: string | null;
  /** The language of the emails written in the repository (`fr`, `fr-FR`). */
  language: string;
}

export interface SessionConfig {
  cookieName: string;
  secret: string;
  maxAge: number;
  secure: boolean;
  // For development under localhost, domain must not be set
  domain: string | undefined;
}

/**
 * How the instance names itself in a shared link's card that has no title
 * (a diploma, `/api/metadata`). `description` null: none.
 */
export interface SiteConfig {
  name: string;
  description: string | null;
}

export interface StripeConfig {
  publicKey: string;
  secret: string;
  endpointSecret: string;
}

export interface TypesenseConfig {
  nodes: Array<{ url: string }>;
  apiKey: string;
}

export interface EnvConfig {
  production: boolean;
  domain: string;
  domainUrl: string;
  sendgrid: SendGridConfig;
  email: EmailConfig; // The instance's email transport
  site: SiteConfig; // The instance's name, for shared links
  sync: GitHubSyncConfig;
  session: SessionConfig;
  stripe: StripeConfig;
  typesense: TypesenseConfig;
  opentimestamps: OpenTimestampsConfig;
  swissBitcoinPay: SwissBitcoinPayConfig;
  groq: GroqConfig;
  protectSyncRoute: boolean;
  courseQuizPool: boolean; // content.getCourseQuizQuestions served
  contentReports: boolean; // content.contentReports challenge and create served
  contentReportsSecret: string | null; // Signs content.contentReports challenges
  contentReportsProxyHops: number; // Proxies appending to X-Forwarded-For
  accountDeletion: boolean; // user.accountDeletion.request served
  library: boolean; // user.library served
}

export interface OpenTimestampsConfig {
  armoredKey: string;
  passphrase: string;
  rpc?: {
    url: string;
    user: string;
    password?: string | null;
  };
}

export interface S3Config {
  bucket: string;
  region: string;
  endpoint: string;
  accessKey: string;
  secretKey: string;
}

export interface SwissBitcoinPayConfig {
  apiKey: string | null;
  /**
   * Secret key (HMAC) from the SwissBitcoinPay dashboard. When set, webhook
   * requests must carry a valid `sbp-sig` header.
   */
  hmacSecret: string | null;
  proxyUrl: string | null;
}

export interface GroqConfig {
  apiKey: string;
}
