import type { CSSProperties, ElementType } from "react";

// Kinetic typography that is safe for Thai. Splitting Thai into characters
// would tear vowels and tone marks off their consonants, so Thai is split
// into words with Intl.Segmenter and Latin/digits into graphemes. Every piece
// sits in an overflow-hidden mask so it can rise into view.

type Mode = "words" | "chars";

function segments(text: string, mode: Mode): string[] {
  const hasThai = /[฀-๿]/.test(text);
  const granularity = mode === "chars" && !hasThai ? "grapheme" : "word";
  if (typeof Intl !== "undefined" && "Segmenter" in Intl) {
    const seg = new Intl.Segmenter("th", { granularity });
    return Array.from(seg.segment(text), (s) => s.segment);
  }
  return mode === "chars" && !hasThai ? Array.from(text) : text.split(/(\s+)/);
}

export function MotionText({
  text,
  as: Tag = "span",
  mode = "words",
  className,
  style,
  itemClass = "mt-item",
  id,
}: {
  text: string;
  as?: ElementType;
  mode?: Mode;
  className?: string;
  style?: CSSProperties;
  itemClass?: string;
  id?: string;
}) {
  const parts = segments(text, mode);
  return (
    <Tag className={className} style={style} id={id} aria-label={text}>
      {parts.map((p, i) =>
        /^\s+$/.test(p) ? (
          <span key={i} aria-hidden>
            {p}
          </span>
        ) : (
          <span key={i} className="mt-mask" aria-hidden>
            <span className={itemClass}>{p}</span>
          </span>
        ),
      )}
    </Tag>
  );
}
