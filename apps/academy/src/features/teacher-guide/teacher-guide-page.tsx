import { Button, brand } from '@blms/ui';
import { useQuery } from '@tanstack/react-query';
import { type ReactNode, useEffect, useRef, useState } from 'react';
import { TbCheck, TbCopy, TbExternalLink } from 'react-icons/tb';
import { academy } from '#src/brands/academy.ts';
import { PageLayout } from '#src/components/page-layout.tsx';
import { trpc } from '#src/utils/trpc.ts';
import { useTranslate } from '../use-translate.ts';
import { copyText, guideLinks, VALIDATE_COMMAND } from './teacher-guide.ts';

/**
 * « Become a teacher » as a guide (option `teacherPage: 'guide'`): what a
 * teacher is here, then the steps to propose a course through the public
 * content repository: write to us first, the rules, the format, a prompt
 * for one's own AI, the validator, the pull request; and, if this academy
 * is not the place, its open code to run another one.
 */
export const TeacherGuidePage = () => {
  const { t } = useTranslate();
  const guide = academy.features.teacherGuide;
  const links = guideLinks(guide);
  const site = brand.siteName;
  const { data: config, isPending } = useQuery(trpc.auth.config.queryOptions());
  const contact = config?.contact ?? null;

  const prompt = t('features.teacherGuide.aiPrompt', {
    agents: links.agents,
    format: links.courseFormat,
  });

  const steps: { title: string; body: ReactNode }[] = [
    {
      title: t('features.teacherGuide.writeTitle'),
      body: (
        <>
          <p>{t('features.teacherGuide.writeText')}</p>
          {isPending ? null : contact ? (
            <Button
              asChild
              variant="primary"
              size="m"
              rounded
              className="w-fit"
            >
              <a href={`mailto:${contact}`}>
                {t('features.teacherGuide.writeButton', { contact })}
              </a>
            </Button>
          ) : (
            <ExternalLink href={links.issues}>
              {t('features.teacherGuide.writeIssue')}
            </ExternalLink>
          )}
        </>
      ),
    },
    {
      title: t('features.teacherGuide.rulesTitle'),
      body: (
        <ul className="flex list-disc flex-col gap-2 pl-5">
          <li>
            {t('features.teacherGuide.rulesLicence')}{' '}
            <ExternalLink href={guide.licence.url}>
              {guide.licence.name}
            </ExternalLink>
          </li>
          {!guide.paidCourses && (
            <li>{t('features.teacherGuide.rulesFree', { site })}</li>
          )}
          <li>{t('features.teacherGuide.rulesAsk')}</li>
        </ul>
      ),
    },
    {
      title: t('features.teacherGuide.formatTitle'),
      body: (
        <>
          <p>{t('features.teacherGuide.formatText')}</p>
          <ul className="flex flex-col gap-2">
            <li>
              <ExternalLink href={links.courseFormat}>
                {t('features.teacherGuide.formatCourse')}
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={links.courseIds}>
                {t('features.teacherGuide.formatIds')}
              </ExternalLink>
            </li>
            <li>
              <ExternalLink href={links.teacherProfile}>
                {t('features.teacherGuide.formatProfile')}
              </ExternalLink>
            </li>
          </ul>
        </>
      ),
    },
    {
      title: t('features.teacherGuide.aiTitle'),
      body: (
        <>
          <p>{t('features.teacherGuide.aiText')}</p>
          <CopyBlock text={prompt} />
        </>
      ),
    },
  ];

  if (guide.pullRequests) {
    steps.push(
      {
        title: t('features.teacherGuide.checkTitle'),
        body: (
          <>
            <p>{t('features.teacherGuide.checkText')}</p>
            <CopyBlock text={VALIDATE_COMMAND} code />
          </>
        ),
      },
      {
        title: t('features.teacherGuide.prTitle'),
        body: (
          <>
            <p>{t('features.teacherGuide.prText', { branch: guide.branch })}</p>
            <ExternalLink href={guide.contentRepository}>
              {t('features.teacherGuide.prButton')}
            </ExternalLink>
          </>
        ),
      },
    );
  }

  return (
    <PageLayout
      layoutSize="base"
      title={t('features.teacherGuide.title', { site })}
      description={t('features.teacherGuide.intro', { site })}
    >
      <div className="mt-6 flex flex-col gap-8 text-black dark:text-white">
        <section className="flex flex-col gap-2">
          <h2 className="subtitle-large-18px font-medium md:subtitle-large-med-20px">
            {t('features.teacherGuide.whoTitle')}
          </h2>
          <p className="text-neutral-700 dark:text-neutral-300">
            {t('features.teacherGuide.whoText', { site })}
          </p>
        </section>

        <ol className="flex flex-col gap-3">
          {steps.map((step, index) => (
            <li
              key={step.title}
              className="flex gap-3 rounded-2xl border border-neutral-200 bg-white p-4 md:gap-4 md:p-5 dark:border-neutral-700 dark:bg-neutral-900"
            >
              <span
                aria-hidden
                className="flex size-7 shrink-0 items-center justify-center rounded-full bg-orange-500 text-sm font-semibold text-white"
              >
                {index + 1}
              </span>
              <div className="flex min-w-0 flex-1 flex-col gap-3 text-sm text-neutral-700 md:text-base dark:text-neutral-300">
                <h3 className="text-base font-semibold text-neutral-1000 md:text-lg dark:text-white">
                  {step.title}
                </h3>
                {step.body}
              </div>
            </li>
          ))}
        </ol>

        {guide.codeRepository && (
          <section className="flex flex-col gap-2 rounded-2xl bg-neutral-50 p-4 md:p-5 dark:bg-neutral-800">
            <h2 className="subtitle-large-18px font-medium">
              {t('features.teacherGuide.forkTitle')}
            </h2>
            <p className="text-sm text-neutral-700 md:text-base dark:text-neutral-300">
              {t('features.teacherGuide.forkText', { site })}
            </p>
            <ExternalLink href={guide.codeRepository}>
              {t('features.teacherGuide.forkButton')}
            </ExternalLink>
          </section>
        )}
      </div>
    </PageLayout>
  );
};

const ExternalLink = ({
  href,
  children,
}: {
  href: string;
  children: ReactNode;
}) => (
  <a
    href={href}
    target="_blank"
    rel="noreferrer"
    className="inline-flex w-fit items-center gap-1 font-medium text-orange-600 underline [overflow-wrap:anywhere]"
  >
    {children}
    <TbExternalLink aria-hidden className="size-4 shrink-0" />
  </a>
);

/** How long the button says « Copied » before it can copy again. */
const COPIED_MS = 2000;

/** A text to copy (a prompt, a command), with its button. */
const CopyBlock = ({
  text,
  code = false,
}: {
  text: string;
  code?: boolean;
}) => {
  const { t } = useTranslate();
  const [state, setState] = useState<'idle' | 'copied' | 'select'>('idle');
  const block = useRef<HTMLPreElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout>>(undefined);
  useEffect(() => () => clearTimeout(timer.current), []);

  const copy = async () => {
    clearTimeout(timer.current);
    if (await copyText(text)) {
      setState('copied');
      timer.current = setTimeout(() => setState('idle'), COPIED_MS);
      return;
    }
    // no clipboard: the text is selected for Ctrl+C
    const selection = window.getSelection();
    if (block.current && selection) {
      const range = document.createRange();
      range.selectNodeContents(block.current);
      selection.removeAllRanges();
      selection.addRange(range);
    }
    setState('select');
  };

  return (
    <div className="flex flex-col gap-2">
      {/* the theme's font-mono is proportional and joins « -- »: a command
          takes a real monospace */}
      <pre
        ref={block}
        className={`max-h-64 overflow-auto whitespace-pre-wrap rounded-xl bg-neutral-100 p-3 text-sm text-neutral-900 [overflow-wrap:anywhere] dark:bg-neutral-800 dark:text-neutral-100 ${code ? '[font-family:ui-monospace,SFMono-Regular,Menlo,Consolas,monospace] [font-variant-ligatures:none]' : 'font-sans'}`}
      >
        {text}
      </pre>
      <div className="flex flex-wrap items-center gap-3">
        <Button
          type="button"
          variant="outline"
          size="s"
          className="w-fit"
          onClick={copy}
        >
          {state === 'copied' ? (
            <TbCheck aria-hidden className="mr-1 size-4" />
          ) : (
            <TbCopy aria-hidden className="mr-1 size-4" />
          )}
          {t(
            state === 'copied'
              ? 'features.teacherGuide.copied'
              : 'features.teacherGuide.copy',
          )}
        </Button>
        {state === 'select' && (
          <span className="text-sm text-neutral-600 dark:text-neutral-400">
            {t('features.teacherGuide.copySelect')}
          </span>
        )}
      </div>
    </div>
  );
};
