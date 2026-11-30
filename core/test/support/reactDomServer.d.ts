// The one react-dom/server call the render guard makes (the package ships no types here).
declare module 'react-dom/server' {
  export function renderToStaticMarkup(element: import('react').ReactElement): string;
}
