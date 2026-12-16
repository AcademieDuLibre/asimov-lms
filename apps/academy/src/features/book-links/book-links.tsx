import { Button } from '@blms/ui';
import { TbDownload, TbShoppingBag } from 'react-icons/tb';
import { useTranslate } from '../use-translate.ts';
import { externalUrl } from './external-url.ts';

/**
 * Where to get a book, under its title: « Where to buy » for the content's
 * `shop_url` (it may be an affiliate link, hence `sponsored`) and
 * « Download » for its `download_url`. Each shows only when
 * the book's file gives an http(s) address; nothing at all when neither does.
 */
export const BookLinks = (props: {
  shopUrl: string | null;
  downloadUrl: string | null;
}) => {
  const { t } = useTranslate();
  const shopUrl = externalUrl(props.shopUrl);
  const downloadUrl = externalUrl(props.downloadUrl);
  if (!shopUrl && !downloadUrl) return null;

  return (
    <div className="flex flex-wrap gap-3 max-md:order-1 max-md:w-full max-md:justify-center">
      {shopUrl && (
        <Button
          variant="primary"
          asChild
          className="max-md:w-full max-md:max-w-88"
        >
          <a href={shopUrl} target="_blank" rel="sponsored noopener noreferrer">
            <TbShoppingBag aria-hidden className="mr-2 size-5" />
            {t('features.bookLinks.buy')}
          </a>
        </Button>
      )}
      {downloadUrl && (
        <Button
          variant="outline"
          asChild
          className="max-md:w-full max-md:max-w-88"
        >
          <a href={downloadUrl} target="_blank" rel="noopener noreferrer">
            <TbDownload aria-hidden className="mr-2 size-5" />
            {t('features.bookLinks.download')}
          </a>
        </Button>
      )}
    </div>
  );
};
