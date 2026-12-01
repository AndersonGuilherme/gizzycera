import type { ParameterDefinition, ParameterType, RigCatalog } from '../../ports/RigCatalog.ts';

// How each parameter type reads in the prompt.
const VALUES: Readonly<Record<ParameterType, (definition: ParameterDefinition) => string>> = {
  option: (definition) => (definition.options ?? []).join(' | '),
  color: (definition) => (definition.defaultValue === 'auto' ? 'color "#rrggbb" or "auto"' : 'color "#rrggbb"'),
  number: (definition) => `number from ${definition.min} to ${definition.max}`,
  boolean: () => 'true | false',
};

function parameterLine([name, definition]: [string, ParameterDefinition]): string {
  return `- ${name}: ${VALUES[definition.type](definition)} (default ${JSON.stringify(definition.defaultValue)})`;
}

// A rig without parameters draws one fixed character of a series (Andy, Stella, Nini): never a new character's body.
const castable = (rigs: RigCatalog) => (id: string): boolean => Object.keys(rigs.definition(id) ?? {}).length > 0;

/** Every rig a new character may use and its parameters, from the rig catalog. */
export function rigReference(rigs: RigCatalog): string {
  return rigs
    .ids()
    .filter(castable(rigs))
    .map((id) => [`## rig "${id}"`, ...Object.entries(rigs.definition(id) ?? {}).map(parameterLine)].join('\n'))
    .join('\n\n');
}
