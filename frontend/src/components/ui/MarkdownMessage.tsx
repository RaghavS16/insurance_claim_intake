'use client';

import React from 'react';

function rehydrateCollapsedMarkdown(raw: string): string {
  const normalized = raw.replace(/\r\n/g, '\n').replace(/\r/g, '\n').trim();
  // Only rehydrate if the text was previously flattened into a single line
  if (normalized.includes('\n')) {
    return normalized;
  }

  let s = normalized;
  // Turn leading bold title into a heading if followed by numbered steps or body
  s = s.replace(/^\*\*([^*]+)\*\*\s+(?=\d+\.\s)/, '### $1\n\n');
  // Put horizontal rules on their own lines
  s = s.replace(/\s+---\s+/g, '\n\n---\n\n');
  // Separate flattened markdown table rows: "| a | b | |---|---| | c | d |"
  if (s.includes('|---|') || /\|\s*:?-{2,}:?\s*\|/.test(s)) {
    // Row boundaries have two pipes separated by whitespace: "| |"
    s = s.replace(/\|\s+\|/g, '|\n|');
    // Separate prose immediately before the first pipe of a table row
    s = s.replace(/(^|\n)([^|\n]+?)\s+(\|(?:[^|\n]+\|)+)/g, '$1$2\n\n$3');
    // Separate prose immediately after the last pipe of a table row
    s = s.replace(/(^|\n)(\|(?:[^|\n]+\|)+)\s+([^|\n]+)(?=\n|$)/g, '$1$2\n\n$3');
  }
  // Break before numbered steps like " 1. **..." or " 2. **..."
  s = s.replace(/\s+(\d+\.\s+\*\*)/g, '\n\n$1');
  // Break before standalone bold subheadings after dividers/periods
  s = s.replace(/\n\n---\n\n\*\*([^*]+)\*\*\s+/g, '\n\n---\n\n### $1\n\n');
  return s;
}

function renderInline(text: string): React.ReactNode[] {
  const normalized = text
    .replace(/([^\s(])【/g, '$1 (')
    .replace(/【/g, '(')
    .replace(/】/g, ')')
    .replace(/(\([^()]{4,100}\))(?:\s*\1)+/g, '$1');

  const tokens: React.ReactNode[] = [];
  const pattern = /(<br\s*\/?>|\*\*[^*]+\*\*|`[^`]+`|\*[^*]+\*|\([^()]*(?:Policy|Guidance|Section|Clause|Regulation|IRDAI)[^()]*\))/gi;
  let lastIndex = 0;
  let match: RegExpExecArray | null;
  let key = 0;

  while ((match = pattern.exec(normalized)) !== null) {
    if (match.index > lastIndex) {
      tokens.push(normalized.slice(lastIndex, match.index));
    }
    const seg = match[0];
    if (/^<br\s*\/?>$/i.test(seg)) {
      tokens.push(<br key={key++} />);
    } else if (seg.startsWith('**') && seg.endsWith('**')) {
      tokens.push(
        <strong key={key++} style={{ fontWeight: 600, color: '#0F172A' }}>
          {seg.slice(2, -2)}
        </strong>
      );
    } else if (seg.startsWith('`') && seg.endsWith('`')) {
      tokens.push(
        <code
          key={key++}
          style={{
            background: 'rgba(15, 23, 42, 0.06)',
            padding: '1px 5px',
            borderRadius: 4,
            fontSize: '0.88em',
            fontFamily: 'ui-monospace, SFMono-Regular, Menlo, Monaco, Consolas, monospace',
          }}
        >
          {seg.slice(1, -1)}
        </code>
      );
    } else if (seg.startsWith('*') && seg.endsWith('*')) {
      tokens.push(<em key={key++}>{seg.slice(1, -1)}</em>);
    } else if (seg.startsWith('(') && seg.endsWith(')')) {
      tokens.push(
        <span
          key={key++}
          style={{
            color: '#64748B',
            fontSize: '0.88em',
          }}
        >
          {seg}
        </span>
      );
    }
    lastIndex = pattern.lastIndex;
  }

  if (lastIndex < normalized.length) {
    tokens.push(normalized.slice(lastIndex));
  }
  return tokens;
}

function isTableSeparator(line: string): boolean {
  const trimmed = line.trim();
  return /^\|?(\s*:?-{2,}:?\s*\|)+\s*:?-{2,}:?\s*\|?$/.test(trimmed);
}

function splitTableRow(line: string): string[] {
  const trimmed = line.trim().replace(/^\|/, '').replace(/\|$/, '');
  return trimmed.split('|').map((cell) => cell.trim());
}

export function MarkdownMessage({ content }: { content: string }) {
  const text = rehydrateCollapsedMarkdown(String(content || ''));
  if (!text) return null;

  const lines = text.split('\n');
  const blocks: React.ReactNode[] = [];
  let i = 0;
  let blockKey = 0;

  while (i < lines.length) {
    const line = lines[i];
    const trimmed = line.trim();

    if (!trimmed) {
      i++;
      continue;
    }

    // Horizontal rule
    if (/^(-{3,}|\*{3,}|_{3,})$/.test(trimmed)) {
      blocks.push(
        <hr
          key={blockKey++}
          style={{ border: 'none', borderTop: '1px solid #E2E8F0', margin: '8px 0' }}
        />
      );
      i++;
      continue;
    }

    // Markdown heading (#, ##, ###)
    const headingMatch = trimmed.match(/^(#{1,4})\s+(.+)$/);
    if (headingMatch) {
      const level = headingMatch[1].length;
      const fontSize = level === 1 ? 16 : level === 2 ? 15.5 : 14.5;
      blocks.push(
        <div
          key={blockKey++}
          style={{
            fontWeight: 700,
            fontSize,
            lineHeight: 1.35,
            marginTop: blocks.length > 0 ? 8 : 0,
            marginBottom: 2,
            color: '#0F172A',
            letterSpacing: '-0.01em',
          }}
        >
          {renderInline(headingMatch[2])}
        </div>
      );
      i++;
      continue;
    }

    // Markdown table
    if (trimmed.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1])) {
      const headers = splitTableRow(trimmed);
      i += 2;
      const rows: string[][] = [];
      while (i < lines.length && lines[i].trim().includes('|') && !isTableSeparator(lines[i])) {
        rows.push(splitTableRow(lines[i]));
        i++;
      }
      blocks.push(
        <div
          key={blockKey++}
          style={{
            overflowX: 'auto',
            margin: '6px 0',
            borderRadius: 10,
            border: '1px solid #E2E8F0',
            backgroundColor: '#FFFFFF',
          }}
        >
          <table
            style={{
              width: '100%',
              borderCollapse: 'collapse',
              fontSize: 13,
            }}
          >
            <thead>
              <tr style={{ backgroundColor: '#F8FAFC' }}>
                {headers.map((h, idx) => (
                  <th
                    key={idx}
                    style={{
                      textAlign: 'left',
                      padding: '8px 12px',
                      borderBottom: '1px solid #E2E8F0',
                      borderRight: idx < headers.length - 1 ? '1px solid #E2E8F0' : undefined,
                      fontWeight: 600,
                      color: '#0F172A',
                    }}
                  >
                    {renderInline(h)}
                  </th>
                ))}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, rIdx) => (
                <tr key={rIdx} style={{ borderBottom: rIdx < rows.length - 1 ? '1px solid #F1F5F9' : undefined }}>
                  {headers.map((_, cIdx) => (
                    <td
                      key={cIdx}
                      style={{
                        padding: '8px 12px',
                        borderRight: cIdx < headers.length - 1 ? '1px solid #F1F5F9' : undefined,
                        verticalAlign: 'top',
                        color: '#334155',
                        lineHeight: 1.55,
                      }}
                    >
                      {renderInline(row[cIdx] ?? '')}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      );
      continue;
    }

    // Ordered list (with optional indented sub-bullets under each item)
    if (/^\d+\.\s+/.test(trimmed)) {
      const items: { num: string; text: string; subBullets: string[] }[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^(\d+)\.\s+(.+)$/);
        if (m) {
          const item = { num: m[1], text: m[2], subBullets: [] as string[] };
          i++;
          while (i < lines.length) {
            const nextRaw = lines[i];
            const nextTrim = nextRaw.trim();
            const sub = nextTrim.match(/^[-*•]\s+(.+)$/);
            if (sub && (/^\s+/.test(nextRaw) || !/^\d+\.\s+/.test(nextTrim))) {
              item.subBullets.push(sub[1]);
              i++;
            } else {
              break;
            }
          }
          items.push(item);
        } else {
          break;
        }
      }
      blocks.push(
        <ol
          key={blockKey++}
          style={{
            margin: '4px 0',
            paddingLeft: 22,
            display: 'flex',
            flexDirection: 'column',
            gap: 10,
          }}
        >
          {items.map((item, idx) => (
            <li key={idx} value={Number(item.num)} style={{ lineHeight: 1.65, color: '#1E293B' }}>
              <div>{renderInline(item.text)}</div>
              {item.subBullets.length > 0 && (
                <ul
                  style={{
                    margin: '6px 0 2px',
                    paddingLeft: 18,
                    display: 'flex',
                    flexDirection: 'column',
                    gap: 4,
                  }}
                >
                  {item.subBullets.map((sb, sIdx) => (
                    <li key={sIdx} style={{ lineHeight: 1.6, color: '#334155' }}>
                      {renderInline(sb)}
                    </li>
                  ))}
                </ul>
              )}
            </li>
          ))}
        </ol>
      );
      continue;
    }

    // Unordered list (- ..., * ..., • ...)
    if (/^[-*•]\s+/.test(trimmed)) {
      const items: string[] = [];
      while (i < lines.length) {
        const cur = lines[i].trim();
        const m = cur.match(/^[-*•]\s+(.+)$/);
        if (!m) break;
        items.push(m[1]);
        i++;
      }
      blocks.push(
        <ul
          key={blockKey++}
          style={{
            margin: '4px 0',
            paddingLeft: 20,
            display: 'flex',
            flexDirection: 'column',
            gap: 6,
          }}
        >
          {items.map((item, idx) => (
            <li key={idx} style={{ lineHeight: 1.65, color: '#1E293B' }}>
              {renderInline(item)}
            </li>
          ))}
        </ul>
      );
      continue;
    }

    // Paragraph (gather consecutive non-empty plain lines)
    const paraLines: string[] = [];
    while (i < lines.length) {
      const cur = lines[i].trim();
      if (
        !cur ||
        /^#{1,4}\s+/.test(cur) ||
        /^(-{3,}|\*{3,}|_{3,})$/.test(cur) ||
        /^\d+\.\s+/.test(cur) ||
        /^[-*•]\s+/.test(cur) ||
        (cur.includes('|') && i + 1 < lines.length && isTableSeparator(lines[i + 1]))
      ) {
        break;
      }
      paraLines.push(cur);
      i++;
    }

    blocks.push(
      <p key={blockKey++} style={{ margin: 0, lineHeight: 1.65, color: '#1E293B' }}>
        {paraLines.map((pl, idx) => (
          <React.Fragment key={idx}>
            {idx > 0 && <br />}
            {renderInline(pl)}
          </React.Fragment>
        ))}
      </p>
    );
  }

  return (
    <div style={{ display: 'flex', flexDirection: 'column', gap: 10, fontSize: 14 }}>
      {blocks}
    </div>
  );
}
