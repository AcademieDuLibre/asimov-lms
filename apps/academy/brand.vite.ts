import { copyFileSync, createReadStream } from 'node:fs';
import path from 'node:path';
import type { Plugin } from 'vite';

import { accentCss } from './src/brands/accent.ts';
import { brandConfig, selectBrandId } from './src/brands/registry.ts';
import type { BrandConfig, Identity } from './src/brands/schema.ts';

/** The one module of `@blms/ui` every brand slot is read from. */
export const brandSlot = (root: string): string =>
  path.resolve(root, '../../packages/ui/src/brand/brand.ts');

/** An academy's folder, where its config names its files from. */
export const brandDir = (root: string, id: string): string =>
  path.resolve(root, 'src/brands', id);

/**
 * Source of the `@blms/ui` brand module for an academy's identity: its files
 * where it sets a slot, Plan ₿ Academy's value (`planb.ts`) where it does not.
 */
export const brandModule = (
  options: Identity,
  root: string,
  id: string,
): string => {
  const imports: string[] = [];
  const defaults: string[] = [];
  const file = (name: string) => {
    const ref = `brandFile${imports.length}`;
    const from = JSON.stringify(path.resolve(brandDir(root, id), name));
    imports.push(`import ${ref} from ${from};`);
    return ref;
  };
  const planb = (slot: string) => {
    defaults.push(slot);
    return `planb_${slot}`;
  };

  const {
    siteName,
    description,
    logo,
    logoMark,
    favicon,
    loadingMark,
    progressMarker,
    dialogCorner,
    bookCover,
  } = options;
  const marker = progressMarker;
  const fields = {
    siteName:
      siteName !== undefined ? JSON.stringify(siteName) : planb('siteName'),
    // Plan ₿'s sentence only goes with Plan ₿'s name.
    description:
      description !== undefined
        ? JSON.stringify(description)
        : siteName !== undefined
          ? 'null'
          : planb('description'),
    logo: logo
      ? `{ black: ${file(logo.black)}, white: ${file(logo.white)} }`
      : planb('logo'),
    logoMark: logoMark ? file(logoMark) : planb('logoMark'),
    favicon: favicon
      ? ((icon) => `{ main: ${icon}, dev: ${icon} }`)(file(favicon))
      : planb('favicon'),
    loadingMark: loadingMark
      ? `{ black: ${file(loadingMark.black)}, orange: ${file(loadingMark.orange)}, boot: ${file(loadingMark.boot)} }`
      : planb('loadingMark'),
    progressMarker: !marker
      ? planb('progressMarker')
      : marker.kind === 'image'
        ? `{ kind: 'image', src: ${file(marker.file)} }`
        : JSON.stringify(marker),
    dialogCorner:
      dialogCorner === undefined
        ? planb('dialogCorner')
        : dialogCorner === null
          ? 'null'
          : file(dialogCorner),
    bookCover: bookCover
      ? ((mark) =>
          `{ background: ${JSON.stringify(bookCover.background)}, halo: ${JSON.stringify(bookCover.halo)}, accent: ${JSON.stringify(bookCover.accent)}, text: ${JSON.stringify(bookCover.text)}, mark: ${mark} }`)(
          file(bookCover.mark),
        )
      : planb('bookCover'),
  };

  const planbPath = JSON.stringify(
    path.resolve(path.dirname(brandSlot(root)), 'planb.ts'),
  );
  return [
    ...imports,
    defaults.length
      ? `import { ${defaults.map((slot) => `${slot} as planb_${slot}`).join(', ')} } from ${planbPath};`
      : '',
    `export const brand = { ${Object.entries(fields)
      .map(([slot, value]) => `${slot}: ${value}`)
      .join(', ')} };`,
    '',
  ].join('\n');
};

/** Where the share picture is served, for every academy. */
export const SHARE_PATH = '/share-default.png';

const BOOT_MARK = /<img\b[^>]*\bdata-loading-mark="boot"[^>]*>/;
const TAB_ICON = /<link\b[^>]*\brel="icon"[^>]*>/;
/** A `<meta>` of the page's share card, by its name or property. */
const cardMeta = (key: string) =>
  new RegExp(`<meta (?:name|property)="${key}" content="[^"]*" />`);
const attribute = (text: string) =>
  text
    .replaceAll('&', '&amp;')
    .replaceAll('"', '&quot;')
    .replaceAll('<', '&lt;')
    .replaceAll('>', '&gt;');

/**
 * The page with the academy's static title, share card (between
 * `<!--page-meta-->` markers, that the server swaps for a page's own),
 * tab icon, boot mark and accent colour (Vite then bundles the files like
 * any asset of `index.html`).
 * Throws if the page lacks a tag the academy sets: a build never ships the
 * upstream one silently.
 */
export const brandPage = (
  html: string,
  options: Identity,
  id: string,
): string => {
  const swap = (
    page: string,
    tag: RegExp,
    edit: (found: string) => string,
  ): string => {
    if (!tag.test(page))
      throw new Error(`index.html: no ${tag.source} to brand`);
    return page.replace(tag, edit);
  };

  const content = (page: string, key: string, value: string) =>
    swap(page, cardMeta(key), (tag) =>
      tag.replace(/content="[^"]*"/, () => `content="${attribute(value)}"`),
    );

  let out = html;
  if (options.siteName !== undefined) {
    const name = options.siteName;
    out = swap(
      out,
      /<title>[^<]*<\/title>/,
      () => `<title>${attribute(name)}</title>`,
    );
    out = content(out, 'og:site_name', name);
    out = content(out, 'og:title', name);
  }
  // The card's sentence: the academy's, or none with a name of its own.
  const sentence =
    options.description ?? (options.siteName === undefined ? undefined : null);
  for (const key of ['description', 'og:description']) {
    if (sentence === null) {
      out = swap(out, new RegExp(`\\s*${cardMeta(key).source}`), () => '');
    } else if (sentence !== undefined) {
      out = content(out, key, sentence);
    }
  }
  if (options.favicon) {
    const href = `./src/brands/${id}/${options.favicon}`;
    out = swap(out, TAB_ICON, (tag) =>
      tag
        .replace(/\bhref="[^"]*"/, `href="${href}"`)
        .replace(/\btype="[^"]*"/, 'type="image/svg+xml"'),
    );
  }
  if (options.loadingMark) {
    const src = `./src/brands/${id}/${options.loadingMark.boot}`;
    out = swap(out, BOOT_MARK, (tag) =>
      tag
        .replace(/\bsrc="[^"]*"/, `src="${src}"`)
        .replace(
          /\balt="[^"]*"/,
          () => `alt="${attribute(options.siteName ?? 'Loading')}"`,
        ),
    );
  }
  if (options.accent) {
    const css = accentCss(options.accent);
    out = swap(
      out,
      /<\/head>/,
      (end) => `<style id="academy-accent">${css}</style>\n  ${end}`,
    );
  }
  return out;
};

/**
 * Vite plugin: picks the academy from Vite's env (`VITE_BRAND`, else
 * `src/brands/selected.ts`: `selectBrandId`, the app's own choice too), then
 * the `brand` module of `@blms/ui` holds its identity (one module, so every
 * logo, loading visual, progress marker and dialog corner follows), and
 * `index.html` gets its title, share card, tab icon and boot mark. Its share
 * picture is served, and built, at `/share-default.png`, where the server's
 * cards name it. An unknown academy stops the build. `academy` forces one
 * (tests).
 */
export const brandPlugin = (root: string, academy?: BrandConfig): Plugin => {
  const slot = brandSlot(root);
  let chosen = academy;
  let outDir: string | null = null;
  const current = (): BrandConfig => {
    if (!chosen) throw new Error('brand plugin: no academy before config');
    return chosen;
  };
  const shareImage = (): string | null => {
    const { identity, id } = current();
    return identity.shareImage
      ? path.resolve(brandDir(root, id), identity.shareImage)
      : null;
  };
  return {
    enforce: 'pre',
    name: 'brand',
    configResolved: (config) => {
      chosen = academy ?? brandConfig(selectBrandId(config.env.VITE_BRAND));
      outDir =
        config.command === 'build'
          ? path.resolve(config.root, config.build.outDir)
          : null;
    },
    configureServer: (server) => {
      const file = shareImage();
      if (!file) return;
      server.middlewares.use(SHARE_PATH, (_req, res) => {
        res.setHeader('Content-Type', 'image/png');
        createReadStream(file).pipe(res);
      });
    },
    // Once the public folder is copied: the academy's picture replaces Plan ₿'s.
    closeBundle: () => {
      const file = shareImage();
      if (file && outDir) {
        copyFileSync(file, path.join(outDir, SHARE_PATH.slice(1)));
      }
    },
    load: (id) =>
      id.split('?')[0] === slot
        ? brandModule(current().identity, root, current().id)
        : null,
    // Before Vite bundles the page's assets, so the academy's files get bundled.
    transformIndexHtml: {
      order: 'pre',
      handler: (html) => brandPage(html, current().identity, current().id),
    },
  };
};
