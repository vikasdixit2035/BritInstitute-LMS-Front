import { useState, Children, isValidElement, ReactNode } from 'react';
import Markdown from 'react-markdown';
import gfm from 'remark-gfm';

function CodeBlock({ children }: { children?: ReactNode }) {
  const [status, setStatus] = useState('Copy code');
  const child = Children.toArray(children)[0];
  const props = isValidElement(child) ? child.props : {};
  return (
    <div className="bt-code">
      <div>
        {props.className?.replace('language-', '') || 'Code'}
        <button
          onClick={async () => {
            try {
              await navigator.clipboard.writeText(String(props.children));
              setStatus('Copied');
            } catch {
              setStatus('Copy unavailable');
            }
          }}
        >
          {status}
        </button>
      </div>
      <pre>{children}</pre>
    </div>
  );
}

export default function Answer({ text }: { text: string }) {
  return (
    <Markdown
      skipHtml
      remarkPlugins={[gfm]}
      components={{
        img: ({ alt }) => <>{alt}</>,
        a: ({ children }) => <>{children}</>,
        input: ({ checked }) => <span>{checked ? '☑' : '☐'}</span>,
        pre: CodeBlock,
        table: ({ children }) => (
          <div className="bt-table">
            <table>{children}</table>
          </div>
        ),
      }}
    >
      {text}
    </Markdown>
  );
}
