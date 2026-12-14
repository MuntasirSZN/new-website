import { readFile } from "node:fs/promises";
import { join } from "node:path";

export const dynamic = "force-static";
export const dynamicParams = false;

const media = new Map<string, string>();
for (const theme of ["light", "dark"]) {
  const name = `openbangla-keyboard-${theme}`;
  media.set(`${name}-av1-1080p60.webm`, "video/webm");
  media.set(`${name}-vp9-1080p60.webm`, "video/webm");
  media.set(`${name}.webp`, "image/webp");
}

export function generateStaticParams() {
  return Array.from(media.keys(), (filename) => ({ filename }));
}

export async function GET(_req: Request, { params }: RouteContext<"/media/[filename]">) {
  const { filename } = await params;
  const contentType = media.get(filename);
  if (!contentType) return new Response(null, { status: 404 });

  const file = await readFile(join(process.cwd(), "src/assets/videos", filename));
  return new Response(file, { headers: { "Content-Type": contentType } });
}
