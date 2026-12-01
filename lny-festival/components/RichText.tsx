import Link from "next/link";
import { Fragment } from "react";

const LINK = /\[([^\]]+)\]\(([^)\s]+)\)/g;

/** Plain text where `[link text](href)` becomes a link. */
export function RichText({ text }: { text: string }) {
  const parts: React.ReactNode[] = [];
  let last = 0;
  for (const match of text.matchAll(LINK)) {
    const [whole, label, href] = match;
    parts.push(text.slice(last, match.index));
    const className = "underline underline-offset-[3px]";
    parts.push(
      href.startsWith("/") ? (
        <Link key={match.index} href={href} className={className}>
          {label}
        </Link>
      ) : (
        <a
          key={match.index}
          href={href}
          className={className}
          {...(href.startsWith("http") && { target: "_blank", rel: "noreferrer" })}
        >
          {label}
        </a>
      ),
    );
    last = match.index + whole.length;
  }
  parts.push(text.slice(last));
  return parts.map((part, i) => <Fragment key={i}>{part}</Fragment>);
}
