import ReactMarkdown from "react-markdown";
import remarkGfm from "remark-gfm";

// 원문 HTML은 렌더링하지 않는다(react-markdown 기본값). 표와 각주는 GFM으로 처리한다.
export function MarkdownView({ markdown }: { markdown: string }) {
  return (
    <div className="md">
      <ReactMarkdown
        remarkPlugins={[remarkGfm]}
        remarkRehypeOptions={{ footnoteLabel: "각주", footnoteBackLabel: "본문으로 돌아가기" }}
        components={{
          a: ({ href, children, title }) => {
            const external = !!href && /^https?:/i.test(href);
            return <a href={href} title={title} {...(external ? { target: "_blank", rel: "noopener noreferrer" } : {})}>{children}</a>;
          },
        }}
      >
        {markdown}
      </ReactMarkdown>
    </div>
  );
}
