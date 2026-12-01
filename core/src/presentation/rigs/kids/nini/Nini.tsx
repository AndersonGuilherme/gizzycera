import type { FC } from 'react';
import type { RigProps } from '../../RigModel.ts';
import { KidRig } from '../KidRig.tsx';
import { NINI_DESIGN } from './niniDesign.ts';

/** Nini, drawn from the approved art. */
export const Nini: FC<RigProps> = (props) => <KidRig {...props} design={NINI_DESIGN} />;
