import { Construction } from 'lucide-react';
import { EmptyState, PageHeader } from '../components/ui/page';

/** Stand-in for a screen that isn't built yet. `mockup` is the section id in
 * docs/mockups/html/index.html that the screen follows. */
export function Placeholder({ title, description, mockup }: { title: string; description: string; mockup: string }) {
  return (
    <>
      <PageHeader title={title} description={description} />
      <EmptyState icon={<Construction size={20} />} title="This screen isn't built yet">
        It follows the <code className="font-mono">#{mockup}</code> mock-up and{' '}
        <code className="font-mono">docs/style-guide.md</code>.
      </EmptyState>
    </>
  );
}
