// A deliberately tiny formatting subset for newsletter bodies — bold,
// italic, bullet and numbered lists — parsed into React elements directly
// (never dangerouslySetInnerHTML/raw HTML), so there's no sanitization
// surface to get wrong. Anything not matching one of these patterns is
// rendered as plain text, same as today.

let keySeq = 0;
function nextKey() {
  keySeq += 1;
  return `mmd-${keySeq}`;
}

// **bold** and _italic_ within a single line — non-greedy, applied
// left-to-right so `**a** and _b_` produces [strong, ' and ', em].
function renderInline(text) {
  const nodes = [];
  const pattern = /\*\*(.+?)\*\*|_(.+?)_/g;
  let lastIndex = 0;
  let match = pattern.exec(text);
  while (match) {
    if (match.index > lastIndex) nodes.push(text.slice(lastIndex, match.index));
    if (match[1] !== undefined) nodes.push(<strong key={nextKey()}>{match[1]}</strong>);
    else nodes.push(<em key={nextKey()}>{match[2]}</em>);
    lastIndex = pattern.lastIndex;
    match = pattern.exec(text);
  }
  if (lastIndex < text.length) nodes.push(text.slice(lastIndex));
  return nodes;
}

const BULLET_RE = /^[-*]\s+(.*)$/;
const NUMBERED_RE = /^\d+\.\s+(.*)$/;

// Blocks are separated by blank lines; a block renders as a <ul>/<ol> only
// when every one of its lines is a list item, otherwise as a paragraph with
// <br/> between lines (matching the plain-text behavior this replaces).
export function renderMiniMarkdown(text) {
  if (!text) return null;
  const blocks = text.split(/\n{2,}/);

  return blocks.map((block) => {
    const lines = block.split('\n').filter((l) => l.length > 0);
    if (lines.length === 0) return null;

    const bulletMatches = lines.map((l) => l.match(BULLET_RE));
    if (bulletMatches.every(Boolean)) {
      return (
        <ul key={nextKey()}>
          {bulletMatches.map((m) => <li key={nextKey()}>{renderInline(m[1])}</li>)}
        </ul>
      );
    }

    const numberedMatches = lines.map((l) => l.match(NUMBERED_RE));
    if (numberedMatches.every(Boolean)) {
      return (
        <ol key={nextKey()}>
          {numberedMatches.map((m) => <li key={nextKey()}>{renderInline(m[1])}</li>)}
        </ol>
      );
    }

    return (
      <p key={nextKey()}>
        {lines.map((line, i) => (
          // eslint-disable-next-line react/no-array-index-key
          <span key={i}>
            {i > 0 && <br />}
            {renderInline(line)}
          </span>
        ))}
      </p>
    );
  }).filter(Boolean);
}
