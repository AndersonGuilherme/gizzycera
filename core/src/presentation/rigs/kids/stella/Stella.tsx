import type { FC } from 'react';
import type { RigProps } from '../../RigModel.ts';
import { KidRig } from '../KidRig.tsx';
import { STELLA_DESIGN } from './stellaDesign.ts';

/** Stella, drawn from the approved art. */
export const Stella: FC<RigProps> = (props) => <KidRig {...props} design={STELLA_DESIGN} />;
