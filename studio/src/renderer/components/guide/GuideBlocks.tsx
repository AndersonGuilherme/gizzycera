import { blocksOf, spansOf, type Block } from '../../guide/markdown.ts';

/** A line of text with its bold, italic and code pieces. */
export function Spans({ text }: Readonly<{ text: string }>) {
  return <>{spansOf(text).map((span, at) => {
    if (span.bold) return <b key={at}>{span.text}</b>;
    if (span.italic) return <i key={at}>{span.text}</i>;
    return span.code ? <code key={at}>{span.text}</code> : <span key={at}>{span.text}</span>;
  })}</>;
}

function Table({ rows }: Readonly<{ rows: readonly (readonly string[])[] }>) {
  const [head, ...body] = rows;
  return (
    <table className="guide-table">
      <thead><tr>{head?.map((cell, at) => <th key={at}><Spans text={cell} /></th>)}</tr></thead>
      <tbody>{body.map((row, at) => <tr key={at}>{row.map((cell, column) => <td key={column}><Spans text={cell} /></td>)}</tr>)}</tbody>
    </table>
  );
}

function BlockView({ block }: Readonly<{ block: Block }>) {
  if (block.kind === 'heading') return block.level <= 1 ? <h3 className="guide-title"><Spans text={block.text} /></h3> : <h4><Spans text={block.text} /></h4>;
  if (block.kind === 'table') return <Table rows={block.rows} />;
  if (block.kind === 'paragraph') return <p><Spans text={block.text} /></p>;
  const items = block.items.map((item, at) => <li key={at}><Spans text={item} /></li>);
  return block.ordered ? <ol>{items}</ol> : <ul>{items}</ul>;
}

/** A page of the knowledge base, drawn from its Markdown (as React elements, never as HTML). */
export function GuideBlocks({ text }: Readonly<{ text: string }>) {
  return <div className="guide-page">{blocksOf(text).map((block, at) => <BlockView key={at} block={block} />)}</div>;
}
