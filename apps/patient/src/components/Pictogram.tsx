import { pictogramUrl } from '@infodesk/shared';
import type { CSSProperties } from 'react';

/**
 * A content pictogram (see packages/shared/src/pictograms.ts). Rendered as a CSS mask so it
 * takes the current text colour, and each icon file is only downloaded when shown.
 * Pass `label` when the icon carries meaning on its own; otherwise it is decorative.
 */
export function Pictogram({
  name,
  label,
  className = 'size-12',
}: {
  name: string | null | undefined;
  label?: string;
  className?: string;
}) {
  const style = {
    '--picto': `url("${pictogramUrl(name ?? 'question', import.meta.env.BASE_URL)}")`,
  } as CSSProperties;
  return label ? (
    <span role="img" aria-label={label} className={`picto ${className}`} style={style} />
  ) : (
    <span aria-hidden="true" className={`picto ${className}`} style={style} />
  );
}
