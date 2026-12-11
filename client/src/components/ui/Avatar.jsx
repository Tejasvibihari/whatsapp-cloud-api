import { cn } from '@/utils/cn';
import { initials } from '@/utils/format';

const SIZES = { xs: 'size-6 text-[10px]', sm: 'size-8 text-xs', md: 'size-9 text-[13px]', lg: 'size-12 text-base' };

/**
 * Initials avatar (or image when `src` is given).
 * @param {string} name  used for initials and alt text
 * @param {'xs'|'sm'|'md'|'lg'} size
 */
export function Avatar({ name = '', src, size = 'md', className }) {
  const base = cn(
    'inline-flex shrink-0 items-center justify-center overflow-hidden rounded-full bg-sunken font-medium text-ink-2 select-none',
    SIZES[size],
    className,
  );
  if (src) return <img src={src} alt={name} className={cn(base, 'object-cover')} />;
  return (
    <span className={base} role="img" aria-label={name}>
      {initials(name)}
    </span>
  );
}
