"use client";

import { useState } from "react";
import Image from "next/image";
import Link from "next/link";
import { FilterPill } from "@/components/Pill";
import { articleHref, formatDate, news } from "@/lib/news";

const ALL = "All years";
const OLDER = "2023 & earlier";
const yearOf = (iso: string) => (iso.slice(0, 4) <= "2023" ? OLDER : iso.slice(0, 4));
const years = [ALL, ...Array.from(new Set(news.map((a) => yearOf(a.date))))];

/** Article list with a year filter. "All years" leaves out the featured (latest) article shown above it. */
export function NewsBrowser() {
  const [year, setYear] = useState(ALL);

  const matches = year === ALL ? news.slice(1) : news.filter((a) => yearOf(a.date) === year);

  return (
    <div className="mx-gutter mt-10">
      <div className="flex flex-wrap items-center justify-between gap-x-8 gap-y-4 pb-6">
        <div role="group" aria-label="Filter by year" className="flex flex-wrap gap-2">
          {years.map((value) => (
            <FilterPill key={value} active={year === value} onClick={() => setYear(value)}>
              {value}
            </FilterPill>
          ))}
        </div>
        <p aria-live="polite" className="label text-ink-subtle">
          {matches.length} {matches.length === 1 ? "article" : "articles"}
        </p>
      </div>

      <ul className="border-t border-ink">
        {matches.map((article) => (
          <li key={article.slug} className="border-b border-line">
            <Link href={articleHref(article)} className="flex flex-wrap items-center gap-x-10 gap-y-4 py-[26px]">
              <span className="flex-[0_0_140px] font-mono text-[13px] uppercase text-red">{formatDate(article.date)}</span>
              <div className="flex min-w-0 flex-[999_1_420px] flex-col gap-1.5">
                <h3 className="font-serif text-[30px] leading-[1.1]">{article.title}</h3>
                <p className="text-base leading-[1.5] text-ink-muted">{article.summary}</p>
              </div>
              {article.photos[0] && (
                <div className="relative aspect-[3/2] w-[180px] flex-none overflow-hidden rounded-sm">
                  <Image
                    src={article.photos[0].src}
                    alt=""
                    fill
                    sizes="180px"
                    className="object-cover"
                    style={{ objectPosition: article.photos[0].position }}
                  />
                </div>
              )}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
