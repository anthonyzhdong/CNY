import type { Metadata } from "next";
import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { Suspense } from "react";
import { Band } from "@/components/Band";
import { Illustration } from "@/components/Decoration";
import { Photo } from "@/components/Photo";
import { BackLink, Tag } from "@/components/Pill";
import { RichText } from "@/components/RichText";
import { ShareLinks } from "@/components/ShareLinks";
import { type Article, type ArticleBlock, type ArticlePhoto, articleHref, formatDate, getArticle, news } from "@/lib/news";
import { social } from "@/lib/site";

export function generateStaticParams() {
  return news.filter((a) => a.body).map(({ slug }) => ({ slug }));
}

export async function generateMetadata({ params }: PageProps<"/media/[slug]">): Promise<Metadata> {
  const article = getArticle((await params).slug);
  if (!article) return {};
  return {
    title: article.title,
    description: article.summary,
    openGraph: { images: article.photos.slice(0, 1).map((p) => p.src) },
  };
}

const statColours = ["bg-pink", "bg-mint", "bg-lilac", "bg-lime"];

// Reading `params` ties the page to one URL, so it renders behind Suspense to keep the shared shell instant.
export default function MediaArticlePage({ params }: PageProps<"/media/[slug]">) {
  return (
    <Suspense fallback={<Band tone="hero" fade="fixed"><div className="min-h-[60vh]" /></Band>}>
      <MediaArticle params={params} />
    </Suspense>
  );
}

function Title({ title, em }: { title: string; em?: string }) {
  const at = em ? title.indexOf(em) : -1;
  if (!em || at < 0) return title;
  return (
    <>
      {title.slice(0, at)}
      <em className="text-red">{em}</em>
      {title.slice(at + em.length)}
    </>
  );
}

const fileName = (src: string) => src.slice(src.lastIndexOf("/") + 1);

function Block({ block, photos }: { block: ArticleBlock; photos: ArticlePhoto[] }) {
  if (typeof block === "string") {
    return (
      <p>
        <RichText text={block} />
      </p>
    );
  }
  if ("h2" in block) {
    return <h2 className="mt-4 font-serif text-4xl leading-[1.1] text-ink">{block.h2}</h2>;
  }
  if ("list" in block) {
    return (
      <ul className="-mt-2 flex list-disc flex-col gap-2 pl-6 marker:text-red">
        {block.list.map((item) => (
          <li key={item}>
            <RichText text={item} />
          </li>
        ))}
      </ul>
    );
  }
  if ("artist" in block) {
    const photo = block.photo && photos.find((p) => fileName(p.src) === block.photo);
    return (
      <div className="mt-8 flex flex-col gap-8 border-t border-ink pt-10">
        {photo && (
          // The whole photo, centred, never cropped: these include portrait shots.
          <Image
            src={photo.src}
            alt={`${block.artwork} by ${block.artist}`}
            width={photo.width ?? 0}
            height={photo.height ?? 0}
            sizes="(max-width: 720px) 100vw, 700px"
            className="mx-auto h-auto max-h-[560px] w-auto max-w-full rounded-sm"
          />
        )}
        <h2 className="flex flex-col gap-1 text-[clamp(22px,2vw,26px)] font-medium leading-[1.35] text-ink">
          <span>{block.artist}</span>
          <span>Artwork: {block.artwork}</span>
          <span>Location: {block.location}</span>
        </h2>
      </div>
    );
  }
  if ("q" in block) {
    return <h3 className="mt-6 text-[21px] font-medium leading-[1.4] text-red">{block.q}</h3>;
  }
  return (
    <blockquote className="relative my-7 flex flex-col gap-3.5 rounded-sm bg-lime p-[clamp(28px,3vw,44px)] text-moss-deep">
      <p className="font-serif text-[clamp(28px,2.8vw,38px)] italic leading-[1.15]">{block.quote}</p>
      <cite className="text-[15px] not-italic">{block.cite}</cite>
      <Illustration
        name="red-packet"
        className="absolute bottom-[-40px] right-[-40px] w-[165px] mobile:hidden"
        sizes="165px"
        bob={2}
      />
    </blockquote>
  );
}

async function MediaArticle({ params }: Pick<PageProps<"/media/[slug]">, "params">) {
  const article = getArticle((await params).slug);
  if (!article) notFound();
  // Photos placed inside the copy (artist profiles) don't repeat as the hero or in the end gallery.
  const inline = new Set(article.body?.flatMap((b) => (typeof b === "object" && "photo" in b && b.photo ? [b.photo] : [])));
  const [hero, ...morePhotos] = article.photos.filter((p) => !inline.has(fileName(p.src)));
  // Only genuinely wide photos (about 3:2 or wider) get the cropped banner; squarer and portrait photos show whole.
  const heroBanner = !!hero && (!hero.width || !hero.height || hero.width / hero.height >= 1.45);

  return (
    <>
      <Band tone="hero" fade="fixed">
        <article className="flex flex-col">
          <div className="relative flex max-w-[calc(1100px+2*var(--spacing-gutter))] flex-col gap-[22px] px-gutter pb-10 pt-[clamp(40px,6vw,96px)]">
            <BackLink href="/media">← All news</BackLink>
            <Tag className="bg-lime">{formatDate(article.date)}</Tag>
            <h1 className="font-serif text-[clamp(44px,6vw,88px)] leading-[0.98] tracking-[-0.01em]">
              <Title title={article.title} em={article.titleEm} />
            </h1>
            <p className="max-w-[760px] text-[clamp(19px,1.7vw,23px)] leading-[1.45] text-ink-muted">
              {article.summary}
            </p>
          </div>

          {hero && (
            <div className="relative">
              {/* Never wider than the photo itself, so small photos aren't stretched. */}
              <figure className="mx-gutter flex flex-col items-center gap-2.5">
                {!heroBanner ? (
                  // Portrait or squarish: the whole photo, centred and scaled to fit the screen, never cropped.
                  <Image
                    src={hero.src}
                    alt={hero.alt}
                    width={hero.width ?? 0}
                    height={hero.height ?? 0}
                    sizes="100vw"
                    preload
                    style={hero.width ? { maxWidth: `min(100%, ${hero.width}px)` } : undefined}
                    className="h-auto max-h-[min(85vh,1000px)] w-auto max-w-full rounded-sm"
                  />
                ) : (
                  // Landscape: a full-width 21:9 banner, capped at the photo's own width.
                  <div className="w-full" style={hero.width ? { maxWidth: hero.width } : undefined}>
                    <Photo src={hero.src} alt={hero.alt} position={hero.position} ratio="21/9" sizes="100vw" preload />
                  </div>
                )}
                {hero.caption && <figcaption className="label self-stretch text-ink-subtle">{hero.caption}</figcaption>}
              </figure>
              <Illustration
                name="firecracker"
                className="absolute right-[calc(var(--spacing-gutter)+32px)] top-[-144px] w-[225px] mobile:hidden"
                sizes="225px"
                bob
              />
            </div>
          )}

          <div className="flex flex-wrap gap-x-16 gap-y-8 px-gutter py-[clamp(56px,7vw,104px)]">
            <aside className="flex max-w-[300px] flex-[1_1_220px] flex-col gap-4">
              {article.stats && (
                <div className="mb-3 flex flex-col gap-2.5">
                  {article.stats.map(({ value, label }, i) => (
                    <div
                      key={value}
                      className={`flex flex-col rounded-sm px-5 py-[18px] ${statColours[i % statColours.length]}`}
                    >
                      <span className="font-serif text-[44px] italic leading-none">{value}</span>
                      <span className="text-sm">{label}</span>
                    </div>
                  ))}
                </div>
              )}
              <span className="label text-red">Share</span>
              <ShareLinks pillClass="border border-ink" facebookHref={social.facebook} />
            </aside>

            <div className="flex min-w-0 max-w-[700px] flex-[999_1_520px] flex-col gap-[22px] text-[19px] leading-[1.65] text-ink-soft">
              {article.body?.map((block, i) => <Block key={i} block={block} photos={article.photos} />)}
              {article.contact && (
                <div className="mt-4 flex flex-col gap-2 rounded-sm bg-white px-6 py-[22px] text-base leading-[1.5]">
                  <strong className="font-medium">Media enquiries</strong>
                  <span>
                    <RichText text={article.contact} />
                  </span>
                </div>
              )}
            </div>
          </div>

          {morePhotos.length > 0 && (
            <div className="grid grid-cols-[repeat(auto-fit,minmax(min(320px,100%),1fr))] gap-5 px-gutter pb-[clamp(56px,7vw,104px)]">
              {morePhotos.map((photo) => (
                <figure key={photo.src} className="flex flex-col gap-2.5">
                  <Photo src={photo.src} alt={photo.alt} ratio="3/2" sizes="(max-width: 720px) 100vw, 33vw" />
                  {photo.caption && <figcaption className="label text-ink-subtle">{photo.caption}</figcaption>}
                </figure>
              ))}
            </div>
          )}
        </article>
      </Band>

      <MoreNews current={article} />
    </>
  );
}

function MoreNews({ current }: { current: Article }) {
  const others = news.filter((a) => a.slug !== current.slug).slice(0, 2);
  if (others.length === 0) return null;
  return (
    <Band tone="mint">
      <section className="mx-gutter mb-[clamp(56px,6vw,88px)] flex flex-col gap-5 border-t border-ink pt-7">
        <Tag className="bg-lilac">More news</Tag>
        <div className="grid grid-cols-[repeat(auto-fit,minmax(280px,1fr))] gap-x-10 gap-y-6">
          {others.map((a) => (
            <Link key={a.slug} href={articleHref(a)} className="flex flex-col gap-2">
              <span className="font-mono text-xs uppercase text-red">{formatDate(a.date)}</span>
              <span className="font-serif text-[28px] leading-[1.1]">{a.shortTitle ?? a.title}</span>
            </Link>
          ))}
        </div>
      </section>
    </Band>
  );
}
