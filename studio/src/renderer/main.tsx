import { StrictMode } from 'react';
import { createRoot } from 'react-dom/client';
import { ErrorBoundary } from './components/ErrorBoundary.tsx';
import { Root } from './components/Root.tsx';
import { gizzy } from './gizzy.ts';
import './styles.css';
import './screens.css';
import './stages.css';
import './video.css';
import './guides.css';
import './ai.css';
import './elements.css';
import './ux.css';

const root = document.getElementById('root');
// The boundary's title is fixed text: when it shows, the translations may be what broke.
if (root) createRoot(root).render(<StrictMode><ErrorBoundary title="Algo deu errado · Something went wrong"><Root api={gizzy()} /></ErrorBoundary></StrictMode>);
