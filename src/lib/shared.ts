import { createGetUrl } from "fumadocs-core/source";

export const appName = "OpenBangla Keyboard";
export const docsRoute = "/docs";
export const docsImageRoute = "/og/docs";

export const gitConfig = {
  user: "openbangla",
  repo: "new-website",
  branch: "main",
};

export function getMarkdownUrl(path: string) {
  return `${process.env.NEXT_PUBLIC_BASE_PATH}/llms.mdx${path}`;
}

const getImageUrl = createGetUrl(docsImageRoute);

export function getPageImageUrl(page: { slugs: string[]; locale?: string }) {
  const segments = [...page.slugs, "image.png"];

  return { segments, url: getImageUrl(segments, page.locale) };
}
