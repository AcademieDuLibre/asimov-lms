// The platform's emails as templates kept in the repository, for an
// instance that sends them itself (`EMAIL_TRANSPORT=smtp`). Each email is
// named; the callers still pass the SendGrid template id, which names it.

/** The SendGrid template ids the services send, and the email each one is. */
export const EMAIL_NAMES: Record<string, string> = {
  'd-036ba1b9cadc48798326bf4f176854a8': 'password-reset',
  'd-4bb80937894d42bebef0019dfb219bcc': 'email-verification',
  'd-10e6dac708224b17bb8b3c2d5336de93': 'course-final-lesson',
  'd-bdaa9f7d08e542a7a4db055551aaa6cb': 'course-monthly-recap',
  'd-014c159979d543ecb8d6657b0265a84c': 'course-weekly-recap',
  'd-fe44ab001b384d40b83090c288f5d3fe': 'course-welcome',
  'd-d1bdb6bbffdf40be903b8d7cde8b9c2d': 'course-starting-soon',
  'd-f69422337cd5498dac6ee773a9540581': 'course-daily-new-students',
  'd-7510966cbc5e48cc9746cbbd93256d9a': 'course-announcement',
  'd-bea434e96ae2491689f591b363757c4e': 'event-reminder',
  'd-b0eb6c5239b34b5884b91654f4cd2ac2': 'event-booking',
  'd-98adfd2cafe740ee99fb3559d0dc77f6': 'career-profile',
  'd-ad7678aeeb9a42a3aee5a2d7303865c8': 'educator-content-submitted',
  'd-2eed756bce434e0aa6867796d12ef96d': 'educator-content-approved',
  'd-bb9db36e39d54e18853e4377400b81cd': 'educator-content-rejected',
  // Emails added since, sent under their name
  'account-deleted': 'account-deleted',
};

/** An email's words in one language: `{{key}}` stands for a value of its data. */
interface EmailText {
  subject: string;
  lines: string[];
}

/**
 * The emails written so far, by name and language. An email whose text is
 * not written yet is not sent (see `renderEmail`).
 */
export const EMAIL_TEXTS: Record<string, Record<string, EmailText>> = {
  'password-reset': {
    en: {
      subject: 'Choose a new password',
      lines: [
        'Someone asked to change the password of the account linked to this address.',
        'To choose a new password, open this link: {{token_url}}',
        'If you did not ask for it, you can ignore this email: your password stays the same.',
      ],
    },
    fr: {
      subject: 'Choisissez un nouveau mot de passe',
      lines: [
        'Quelqu’un a demandé à changer le mot de passe du compte lié à cette adresse.',
        'Pour choisir un nouveau mot de passe, ouvrez ce lien : {{token_url}}',
        'Si vous n’avez rien demandé, ignorez cet e-mail : votre mot de passe ne change pas.',
      ],
    },
  },
  'email-verification': {
    en: {
      subject: 'Confirm your email address',
      lines: [
        'To confirm that this address is yours, open this link: {{token_url}}',
        'If you did not ask for it, you can ignore this email.',
      ],
    },
    fr: {
      subject: 'Confirmez votre adresse e-mail',
      lines: [
        'Pour confirmer que cette adresse est bien la vôtre, ouvrez ce lien : {{token_url}}',
        'Si vous n’avez rien demandé, ignorez cet e-mail.',
      ],
    },
  },
  'course-welcome': {
    en: {
      subject: 'Welcome to {{courseName}}',
      lines: [
        'Your enrolment in {{courseName}} is confirmed.',
        'To start, open the course: {{dashboardLink}}',
        'Your progress is saved as you go: you can stop and come back whenever you like.',
      ],
    },
    fr: {
      subject: 'Bienvenue dans {{courseName}}',
      lines: [
        'Votre inscription au cours {{courseName}} est confirmée.',
        'Pour commencer, ouvrez le cours : {{dashboardLink}}',
        'Votre progression est enregistrée au fur et à mesure : vous pouvez vous arrêter et reprendre quand vous voulez.',
      ],
    },
  },
  'course-announcement': {
    en: {
      subject: '{{courseName}}: a message from the course team',
      lines: [
        'A message from the team of {{courseName}}:',
        '{{announcementText}}',
        'The course: {{dashboardLink}}',
        'To stop receiving these emails: {{unsubscribeLink}}',
      ],
    },
    fr: {
      subject: '{{courseName}} : un message de l’équipe du cours',
      lines: [
        'Un message de l’équipe du cours {{courseName}} :',
        '{{announcementText}}',
        'Le cours : {{dashboardLink}}',
        'Pour ne plus recevoir ces e-mails : {{unsubscribeLink}}',
      ],
    },
  },
  'course-daily-new-students': {
    en: {
      subject: '{{courseName}}: new students today',
      lines: [
        'Hello {{teacherName}},',
        'New students in {{courseName}} today: {{newStudentsCount}}.',
        'See your students: {{dashboardLink}}',
      ],
    },
    fr: {
      subject: '{{courseName}} : nouveaux élèves aujourd’hui',
      lines: [
        'Bonjour {{teacherName}},',
        'Nouveaux élèves dans le cours {{courseName}} aujourd’hui : {{newStudentsCount}}.',
        'Voir vos élèves : {{dashboardLink}}',
      ],
    },
  },
  'course-monthly-recap': {
    en: {
      subject: '{{courseName}}: your month',
      lines: [
        'Hello {{teacherName}},',
        'Last month in {{courseName}}:',
        'New students: {{newStudentsCount}}\nStudents who passed the exam: {{newGraduatedStudentsCount}}\nNew reviews: {{newReviewsCount}} (average rating: {{averageRating}})',
        'Your courses: {{dashboardLink}}',
      ],
    },
    fr: {
      subject: '{{courseName}} : votre mois',
      lines: [
        'Bonjour {{teacherName}},',
        'Le mois dernier dans le cours {{courseName}} :',
        'Nouveaux élèves : {{newStudentsCount}}\nÉlèves qui ont réussi l’examen : {{newGraduatedStudentsCount}}\nNouveaux avis : {{newReviewsCount}} (note moyenne : {{averageRating}})',
        'Vos cours : {{dashboardLink}}',
      ],
    },
  },
  'account-deleted': {
    en: {
      subject: 'Your account has been deleted',
      lines: [
        'Hello {{username}},',
        'Your {{platform}} account has been deleted, as you asked: you can no longer log in to it.',
        'All its data will be permanently erased within {{days}} days, except invoices, which the law requires us to keep. If this was a mistake, write to us before then: {{contact}}',
        'Thank you for having been part of {{platform}}.',
      ],
    },
    fr: {
      subject: 'Votre compte a été supprimé',
      lines: [
        'Bonjour {{username}},',
        'Votre compte {{platform}} a été supprimé, comme vous l’avez demandé : vous ne pouvez plus vous y connecter.',
        'Toutes ses données seront définitivement effacées d’ici {{days}} jours, sauf les factures, que la loi nous oblige à garder. Si c’est une erreur, écrivez-nous avant : {{contact}}',
        'Merci d’avoir pris part à {{platform}}.',
      ],
    },
  },
};

export interface RenderedEmail {
  name: string;
  subject: string;
  text: string;
  html: string;
}

const escapeHtml = (value: string) =>
  value
    .replaceAll('&', '&amp;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;')
    .replaceAll('"', '&quot;');

// A list (an announcement's lines) becomes one line each
const fill = (line: string, data: Record<string, unknown>) =>
  line.replaceAll(/\{\{(\w+)\}\}/g, (_, key: string) => {
    const value = data[key];
    return Array.isArray(value) ? value.join('\n') : String(value ?? '');
  });

// A link, without the punctuation that ends its sentence (escaped text)
const LINK = /https?:\/\/\S+?(?=(?:[.,;:!?)]|&quot;|&gt;)*(?:\s|$))/g;

// The marker the callers put in a subject outside production
const TEST_MARKER = /^\[TEST\] - /;

/** The name of the email a template id stands for. */
export const emailName = (template: string) =>
  EMAIL_NAMES[template] ?? template;

/**
 * An email ready to send: its words in `language` (else English), filled
 * with its data, as plain text and as simple HTML where links are links.
 * `null` when its text is not written yet.
 */
export const renderEmail = ({
  template,
  subject,
  data,
  language,
}: {
  template: string;
  subject: string;
  data: object;
  language: string;
}): RenderedEmail | null => {
  const name = emailName(template);
  const values = data as Record<string, unknown>;
  const texts = EMAIL_TEXTS[name];
  // `fr-FR`, `FR` or `fr_FR` is French
  const base = language.toLowerCase().split(/[-_]/)[0] ?? '';
  const text = texts?.[base] ?? texts?.en;
  if (!text) {
    return null;
  }

  const lines = text.lines.map((line) => fill(line, values));
  const marker = TEST_MARKER.exec(subject)?.[0] ?? '';

  return {
    name,
    subject: marker + fill(text.subject, values),
    text: lines.join('\n\n'),
    html: lines
      .map(
        (line) =>
          `<p>${escapeHtml(line)
            .replaceAll(LINK, '<a href="$&">$&</a>')
            .replaceAll('\n', '<br>')}</p>`,
      )
      .join('\n'),
  };
};
