import type { Post } from "@sutna/core/types";
import { useAsk } from "../lib/api.ts";
import { say } from "../lib/say.ts";
import { PostCard } from "../parts/post.tsx";
import { Remarks } from "../parts/remarks.tsx";
import { Bones, Trouble } from "../ui/bits.tsx";
import { Top } from "../ui/top.tsx";

export function PostPage({ id }: { id: string }) {
  const { data, error, refetch } = useAsk<Post>(`/posts/${id}`);
  return (
    <>
      <Top title={data?.kind === "question" ? say("سؤال", "Question") : say("منشور", "Post")} />
      {error ? (
        <Trouble of={error} again={() => void refetch()} />
      ) : data ? (
        <>
          <PostCard post={data} whole />
          <Remarks post={data} />
        </>
      ) : (
        <Bones many={1} />
      )}
    </>
  );
}
