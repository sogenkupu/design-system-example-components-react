import * as React from 'react';
import * as S from "@ds-stories/src/components/ModalDialog/ModalDialog.stories";

function compose(S: any, key: string) {
  const meta: any = S.default ?? {};
  const st: any = S[key];
  const args: any = { ...(meta.args ?? {}), ...(st && st.args ? st.args : {}) };
  // Storybook resolves argTypes.mapping (control value -> real arg) before
  // rendering; mirror that so mapped args don't render raw.
  const at: any = { ...(meta.argTypes ?? {}), ...(st && st.argTypes ? st.argTypes : {}) };
  for (const k of Object.keys(args)) {
    const m = at[k] && at[k].mapping;
    if (m && typeof m === 'object' && args[k] in m) args[k] = m[args[k]];
  }
  const title: string = typeof meta.title === 'string' ? meta.title : '';
  const ctx: any = {
    args, name: key, title, kind: title, id: '', componentId: '',
    globals: {}, viewMode: 'story',
    parameters: (st && st.parameters) ?? meta.parameters ?? {},
  };
  let render: (() => any) | null = null;
  if (st && typeof st.render === 'function') render = () => st.render(args, ctx);
  else if (typeof st === 'function') render = () => st(args, ctx);
  else if (typeof meta.render === 'function') render = () => meta.render(args, ctx);
  else {
    const C = (st && st.component) || meta.component;
    if (C) render = () => React.createElement(C, args);
  }
  if (!render) return () => null;
  // [].concat: a single function is legal CSF decorator shorthand. A
  // decorator returning undefined (stubbed addon) falls through to the inner
  // render — otherwise one unrecognized addon blanks the cell silently.
  const decorators: any[] = ([] as any[]).concat((st && st.decorators) ?? []).concat(meta.decorators ?? []);
  return decorators.reduce((inner: any, dec: any) => () => {
    const out = dec(inner, ctx);
    return out === undefined ? inner() : out;
  }, render);
}

// Every ModalDialog story opens its dialog from a `play` function that clicks the
// trigger button (`userEvent.click(canvas.getByText('…'))`). Preview builds stub
// `storybook/test` to inert no-ops, so `play` never runs and the cell would show
// only the closed trigger button while the storybook reference shows the open
// dialog. Clicking the story's first button once on mount reproduces exactly what
// each play function does, without re-authoring any story JSX.
function AutoOpen({ children }: { children: React.ReactNode }) {
  const ref = React.useRef<HTMLDivElement>(null);
  React.useEffect(() => {
    ref.current?.querySelector('button')?.click();
  }, []);
  return <div ref={ref}>{children}</div>;
}

const opened = (C: any) => () => React.createElement(AutoOpen, null, React.createElement(C));

export const Playground = opened(/* Playground */ compose(S, "Playground"));
export const InnerScroll = opened(/* Inner Scroll */ compose(S, "InnerScroll"));
export const InnerScrollWithFixedHeader = opened(/* Inner Scroll With Fixed Header */ compose(S, "InnerScrollWithFixedHeader"));
export const InnerScrollWithFixedActions = opened(/* Inner Scroll With Fixed Actions */ compose(S, "InnerScrollWithFixedActions"));
export const InnerScrollWithFixedBoth = opened(/* Inner Scroll With Fixed Both */ compose(S, "InnerScrollWithFixedBoth"));
export const FixedWidth = opened(/* Fixed Width */ compose(S, "FixedWidth"));
