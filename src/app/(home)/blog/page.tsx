import { Metadata } from "next";

import { BlogCards } from "@/components/blog";
import { getPosts } from "@/lib/blog";
import { blogAuthors, blogSource } from "@/lib/source";

export const metadata: Metadata = {
  title: "Blog | OpenBangla Keyboard",
  description: "News, updates, and articles from OpenBangla.",
};

export default function Page() {
  return (
    <div className="mx-auto w-full max-w-(--fd-layout-width) px-4 py-12">
      <BlogCards posts={getPosts(blogSource.getPages(), blogAuthors)} />
    </div>
  );
}
