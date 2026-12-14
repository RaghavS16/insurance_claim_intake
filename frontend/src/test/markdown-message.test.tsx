import React from 'react';
import { describe, it, expect } from 'vitest';
import { render, screen } from '@testing-library/react';
import { MarkdownMessage } from '@/components/ui/MarkdownMessage';

describe('MarkdownMessage', () => {
  it('renders headings, bullet lists, and tables cleanly', () => {
    const md = [
      '### 1. Notify the insurer',
      'Report the incident promptly (Demo Motor Policy, Section 4, Clause 4.1).',
      '',
      '- **Policy Number** – your motor policy ID',
      '- **Incident Date** – accident date',
    ].join('\n');

    const { container } = render(<MarkdownMessage content={md} />);
    expect(screen.getByText('1. Notify the insurer')).toBeInTheDocument();
    expect(screen.getByText('Policy Number')).toBeInTheDocument();
    expect(container.querySelectorAll('ul li')).toHaveLength(2);
  });

  it('rehydrates legacy single-line flattened responses into lists and tables', () => {
    const legacy =
      '**How to file a motor-insurance claim** 1. **Report the incident** – Notify us (Demo Motor Policy, Section 4, Clause 4.1). 2. **Provide the required details** | Required item | What you need | |---|---| | **Policy number** | POL-DEMO-MOTOR-001 | | **Incident date** | Date of accident | --- **Next step** Gather the items above.';

    const { container } = render(<MarkdownMessage content={legacy} />);
    expect(screen.getByText('How to file a motor-insurance claim')).toBeInTheDocument();
    expect(container.querySelectorAll('ol li').length).toBeGreaterThanOrEqual(2);
    expect(container.querySelector('table')).toBeInTheDocument();
    expect(screen.getByText('POL-DEMO-MOTOR-001')).toBeInTheDocument();
    expect(container.textContent).not.toContain('|---|');
  });
});
