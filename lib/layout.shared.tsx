import type { BaseLayoutProps } from 'fumadocs-ui/layouts/shared';
import { BookIcon } from 'lucide-react';


export const logo = (
  <>
    <BookIcon />
  </>
);

export function baseOptions(): BaseLayoutProps {
  return {

    nav: {
      title: (
        <>
        {logo}
        MRI PM Docs
        </>
      ),
    },
  };
}
