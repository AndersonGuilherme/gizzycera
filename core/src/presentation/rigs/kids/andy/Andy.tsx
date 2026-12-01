import type { FC } from 'react';
import type { RigProps } from '../../RigModel.ts';
import { KidRig } from '../KidRig.tsx';
import { ANDY_DESIGN } from './andyDesign.ts';

/** Andy, drawn from the approved art. */
export const Andy: FC<RigProps> = (props) => <KidRig {...props} design={ANDY_DESIGN} />;
