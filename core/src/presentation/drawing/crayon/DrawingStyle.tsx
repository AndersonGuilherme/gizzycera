import { createContext, useContext } from 'react';
import type { Drawing } from '../../../domain/series/Series.ts';

/** How the video in the tree is drawn (absent: chalk, the house drawing); `Video` sets it from the props. */
export const DrawingStyle = createContext<Drawing>('chalk');

/** Whether the scene being drawn is in wax crayon. */
export const useCrayon = (): boolean => useContext(DrawingStyle) === 'crayon';
