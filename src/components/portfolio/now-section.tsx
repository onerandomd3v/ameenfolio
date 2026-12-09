import { ArrowUpRight } from "lucide-react";
import { AssetIcon } from "@/components/portfolio/asset-icon";
import { getNowLinkIcon } from "@/config/now-link-icons";
import { NowEmptyState } from "@/components/portfolio/now-empty-state";
import { SectionHeading } from "@/components/portfolio/section-heading";
import { nowFont } from "@/app/fonts";
import { Badge } from "@/components/ui/badge";
import type { PublicNow } from "@/lib/now";

export function NowSection({ section }: { section: PublicNow | null }) {
  return (
    <section
      className={`${nowFont.className} mt-8 max-w-xl`}
      aria-labelledby="now-heading"
    >
      <SectionHeading id="now-heading" title="Now" />
      {section ? (
        <>
          <div className="mt-5 space-y-3 text-pretty text-[17px] font-medium leading-8 text-foreground">
            {section.description
              .split(/\r\n|\r|\n/)
              .map((paragraph) => paragraph.trim())
              .filter(Boolean)
              .map((paragraph, index) => (
                <p key={index}>{paragraph}</p>
              ))}
          </div>

          {section.links.length ? (
            <ul className="mt-4 flex flex-wrap gap-2">
              {section.links.map((item) => (
                <li key={item.id}>
                  <Badge
                    asChild
                    variant="secondary"
                    className="min-h-9 gap-2 rounded-[4px] px-3 text-sm font-bold hover:text-primary"
                  >
                    <a
                      href={item.url}
                      target="_blank"
                      rel="noreferrer"
                      data-bippy-reaction="curious"
                      data-bippy-safe-zone
                    >
                      {/* An uploaded image wins; otherwise the brand mark
                          chosen in the admin, which defaults to the globe. */}
                      <AssetIcon
                        objectKey={item.iconKey}
                        alt=""
                        size="xs"
                        fallbackIcon={getNowLinkIcon(item.iconName)}
                      />
                      {item.label}
                      <ArrowUpRight aria-hidden="true" />
                    </a>
                  </Badge>
                </li>
              ))}
            </ul>
          ) : null}

          {/* Bare month and year, tucked bottom-right. It is a footnote about
              the section, not a labelled field, so the "last updated" wording
              only competed with the content it describes.

              Muted at /80 rather than dimmer: at 10px this counts as small
              text and needs 4.5:1 against the background. /70 measures 4.33:1
              and fails the contrast check. */}
        </>
      ) : (
        <NowEmptyState />
      )}
    </section>
  );
}
