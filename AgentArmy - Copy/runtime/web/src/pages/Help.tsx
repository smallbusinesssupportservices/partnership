import { useState } from 'react';
import { Card, CardContent } from '@/components/ui/card';
import { ChevronDown, ChevronRight, ArrowRight } from 'lucide-react';
import { cn } from '@/lib/utils';

interface FAQItemProps {
  question: string;
  children: React.ReactNode;
  defaultOpen?: boolean;
}

function FAQItem({ question, children, defaultOpen = false }: FAQItemProps) {
  const [open, setOpen] = useState(defaultOpen);
  return (
    <div className="border border-gray-200 rounded-lg">
      <button
        type="button"
        className="w-full flex items-center justify-between px-4 py-3 text-left font-medium text-gray-900 hover:bg-gray-50 rounded-lg transition-colors"
        onClick={() => setOpen(!open)}
      >
        {question}
        {open ? (
          <ChevronDown className="h-5 w-5 text-gray-400 shrink-0" />
        ) : (
          <ChevronRight className="h-5 w-5 text-gray-400 shrink-0" />
        )}
      </button>
      {open && (
        <div className="px-4 pb-4 text-sm text-gray-600 leading-relaxed">
          {children}
        </div>
      )}
    </div>
  );
}

const workflowSteps = [
  { step: '1', title: 'Create a Business Profile', description: 'Add your brand info — name, industry, tone, colors, and target audiences.' },
  { step: '2', title: 'Create a Bucket', description: 'A bucket is a content theme or campaign. Link it to a business profile.' },
  { step: '3', title: 'Generate A/B Test', description: 'Two AI providers each create a version of your content. You compare them side-by-side.' },
  { step: '4', title: 'Pick the Winner', description: 'Select the version you prefer. That provider is locked in for 90 days.' },
  { step: '5', title: 'Generate More Content', description: 'Future content in this bucket uses the winning provider for consistency.' },
  { step: '6', title: 'Review & Schedule', description: 'Drag content onto the calendar to plan your posting schedule.' },
  { step: '7', title: 'Export to Social Pilot', description: 'Download a CSV file and import it into SocialPilot or Buffer.' },
];

export function Help() {
  return (
    <div className="max-w-3xl mx-auto">
      {/* Hero */}
      <div className="mb-8">
        <h1 className="text-3xl font-bold text-gray-900 mb-2">How to Use Outreach Agentics</h1>
        <p className="text-gray-500">Everything you need to know to get started with AI-powered content generation.</p>
      </div>

      {/* Workflow Overview */}
      <Card className="mb-8">
        <CardContent className="pt-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-4">Workflow Overview</h2>
          <div className="space-y-3">
            {workflowSteps.map((item, i) => (
              <div key={item.step} className="flex items-start gap-3">
                <span className="flex items-center justify-center w-7 h-7 rounded-full bg-blue-600 text-white text-sm font-bold shrink-0">
                  {item.step}
                </span>
                <div className="pt-0.5">
                  <p className="font-medium text-gray-900">{item.title}</p>
                  <p className="text-sm text-gray-500">{item.description}</p>
                </div>
                {i < workflowSteps.length - 1 && (
                  <ArrowRight className="h-4 w-4 text-gray-300 shrink-0 mt-1.5 hidden sm:block" />
                )}
              </div>
            ))}
          </div>
        </CardContent>
      </Card>

      {/* FAQ */}
      <h2 className="text-lg font-semibold text-gray-900 mb-4">Frequently Asked Questions</h2>
      <div className="space-y-2 mb-8">
        <FAQItem question="What is a Bucket?" defaultOpen>
          <p>
            A bucket is a container for related marketing content. Think of it as a campaign or content theme.
            Each bucket holds generated content that you can review, approve, and schedule for posting.
          </p>
          <p className="mt-2">
            For example, you might have a "Summer Sale" bucket and a "Weekly Tips" bucket — each with its own
            set of AI-generated posts.
          </p>
        </FAQItem>

        <FAQItem question="How does A/B Testing work?">
          <p>
            When you create a bucket and generate content, we create two versions (A and B) using different AI
            providers (e.g., OpenAI vs Google). You review both side-by-side and pick the winner.
          </p>
          <p className="mt-2">
            The winning provider is then "locked in" for that bucket, so all future content maintains a consistent
            style and quality.
          </p>
        </FAQItem>

        <FAQItem question="Why only one A/B test per bucket?">
          <p>
            After you pick a winner, that provider is locked in for <strong>90 days</strong>. This ensures
            consistency in your content style across all posts in that bucket.
          </p>
          <p className="mt-2">
            After 90 days, you can run a new A/B test to see if a different provider works better for your audience.
          </p>
        </FAQItem>

        <FAQItem question="What is a Business Profile?">
          <p>
            A business profile stores your brand information — name, industry, description, brand voice, target
            audiences, and visual guidelines (colors, styles, photography preferences).
          </p>
          <p className="mt-2">
            This data is injected into every AI prompt so the generated content accurately reflects your brand
            without hallucinating details.
          </p>
        </FAQItem>

        <FAQItem question="How do I export content for scheduling?">
          <p>
            Once you've approved content, use the <strong>Export CSV</strong> button on the bucket detail page.
            You can choose between SocialPilot and Buffer formats, and optionally filter by date range.
          </p>
          <p className="mt-2">
            Import the downloaded CSV file into your scheduling tool to publish across all your social platforms.
          </p>
        </FAQItem>

        <FAQItem question="Can I edit generated content?">
          <p>
            Yes! After content is generated, you can review and edit the text before approving it. The calendar
            view also lets you drag posts to different dates.
          </p>
        </FAQItem>

        <FAQItem question="What AI providers are used?">
          <p>
            We currently use <strong>OpenAI</strong> (GPT-4o for text, GPT Image for images) and{' '}
            <strong>Google</strong> (Gemini 2.0 Flash for text, Imagen 3.0 for images). The A/B test pits them
            against each other so you can pick the best fit for your brand.
          </p>
        </FAQItem>
      </div>

      {/* Coming Soon */}
      <Card>
        <CardContent className="pt-6">
          <h2 className="text-lg font-semibold text-gray-900 mb-3">Coming Soon</h2>
          <ul className="space-y-2 text-sm text-gray-600">
            <li className="flex items-center gap-2">
              <span className={cn('w-2 h-2 rounded-full bg-yellow-400')} />
              Manual retest trigger (before the 90-day window)
            </li>
            <li className="flex items-center gap-2">
              <span className={cn('w-2 h-2 rounded-full bg-yellow-400')} />
              Direct publishing to social platforms
            </li>
            <li className="flex items-center gap-2">
              <span className={cn('w-2 h-2 rounded-full bg-yellow-400')} />
              Video content generation
            </li>
            <li className="flex items-center gap-2">
              <span className={cn('w-2 h-2 rounded-full bg-yellow-400')} />
              Analytics and performance tracking
            </li>
          </ul>
        </CardContent>
      </Card>
    </div>
  );
}
