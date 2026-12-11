import { Search } from 'lucide-react';
import { Input } from '@/components/ui';
import { cn } from '@/utils/cn';

/** Labelled search box (label is visually hidden). */
export function SearchInput({ label = 'Search', placeholder = 'Search', className, ...props }) {
  return (
    <Input
      type="search"
      label={label}
      hideLabel
      icon={Search}
      placeholder={placeholder}
      className={cn('w-full sm:w-64', className)}
      {...props}
    />
  );
}
