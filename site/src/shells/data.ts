/**
 * Las conchas de SOLAZ: 9 comunes, 3 especiales y 1 dorada opcional.
 * Cada una trae su sprite ASCII y su paleta para dibujarla en pixel-art.
 */

export type ShellKind = 'common' | 'special' | 'golden';

export interface Shell {
  readonly id: string;
  readonly name: string;
  readonly kind: ShellKind;
  readonly sprite: readonly string[];
  readonly palette: Readonly<Record<string, string>>;
}

export const JAR_CAPACITY = 12;
export const REQUIRED_SHELL_COUNT = 12;
export const OBBY_JUMPS = 3;

const SAND = '#f4e4c8';
const SHELL = '#f2c4a0';
const SHADE = '#c47a66';
const DEEP = '#7a3e4a';
const PEARL = '#fff4e4';
const LILAC = '#c9a6dc';
const GOLD = '#ffd166';
const GOLD_DEEP = '#c8872a';

export const SHELLS: readonly Shell[] = [
  {
    id: 'venera',
    name: 'Venera',
    kind: 'common',
    sprite: [
      '..aba..',
      '.abcba.',
      'abcdcba',
      'abc.dcb',
      '.ab.bc.',
      '..a.a..',
      '...a...',
    ],
    palette: { a: SHADE, b: SAND, c: SHELL, d: PEARL },
  },
  {
    id: 'caracol',
    name: 'Caracol',
    kind: 'common',
    sprite: [
      '..aaa..',
      '.abbca.',
      'abc.cba',
      'ab.cdba',
      'abc.cba',
      '.abbca.',
      '..aaa..',
    ],
    palette: { a: DEEP, b: SHADE, c: SHELL, d: SAND },
  },
  {
    id: 'almeja',
    name: 'Almeja',
    kind: 'common',
    sprite: [
      '.a...a.',
      'aba.aba',
      'abcabca',
      'abcdcba',
      '.abcba.',
      '..aba..',
      '...a...',
    ],
    palette: { a: SHADE, b: SAND, c: SHELL, d: PEARL },
  },
  {
    id: 'cono',
    name: 'Cono',
    kind: 'common',
    sprite: [
      '....ab.',
      '...abc.',
      '..abcd.',
      '.abcbd.',
      'abcbd..',
      'abbd...',
      '.aa....',
    ],
    palette: { a: DEEP, b: SHADE, c: SHELL, d: PEARL },
  },
  {
    id: 'oliva',
    name: 'Oliva',
    kind: 'common',
    sprite: [
      '..aaa..',
      '.abcba.',
      'abcdcba',
      'abcdcba',
      'abcdcba',
      '.abcba.',
      '..aaa..',
    ],
    palette: { a: DEEP, b: SHADE, c: SAND, d: PEARL },
  },
  {
    id: 'corazon',
    name: 'Cardium',
    kind: 'common',
    sprite: [
      '.ab.ab.',
      'abc.bca',
      'abcdcba',
      'abcdcba',
      '.abcba.',
      '..aba..',
      '...a...',
    ],
    palette: { a: DEEP, b: SHADE, c: SHELL, d: PEARL },
  },
  {
    id: 'escalopa',
    name: 'Escalopa',
    kind: 'common',
    sprite: [
      '...a...',
      '..aba..',
      '.abcba.',
      'ab.d.ba',
      'abc.dcb',
      '.abcb..',
      '..aa...',
    ],
    palette: { a: SHADE, b: SHELL, c: SAND, d: PEARL },
  },
  {
    id: 'tellina',
    name: 'Tellina',
    kind: 'common',
    sprite: [
      '..aaaa.',
      '.abcba.',
      'abcdcba',
      'abcdcba',
      '.abcba.',
      '..aaaa.',
      '.......',
    ],
    palette: { a: SHADE, b: SAND, c: SHELL, d: PEARL },
  },
  {
    id: 'margarita',
    name: 'Margarita',
    kind: 'common',
    sprite: [
      '.a.b.a.',
      'abcbabc',
      '.bcdcb.',
      'abcdcba',
      '.bcdcb.',
      'abcbabc',
      '.a.b.a.',
    ],
    palette: { a: SAND, b: SHELL, c: SHADE, d: PEARL },
  },
  {
    id: 'nacar',
    name: 'Nácar',
    kind: 'special',
    sprite: [
      '..abb..',
      '.abccb.',
      'abcdcba',
      'abcdcba',
      'abcdcba',
      '.abccb.',
      '..abb..',
    ],
    palette: { a: LILAC, b: PEARL, c: SAND, d: '#f7c8d8' },
  },
  {
    id: 'espiral',
    name: 'Espiral',
    kind: 'special',
    sprite: [
      '.aaaaa.',
      'abbbbba',
      'abc.cba',
      'abc.dca',
      'abc.cba',
      'abbbbba',
      '.aaaaa.',
    ],
    palette: { a: '#3f6b7a', b: '#7fc8c0', c: PEARL, d: LILAC },
  },
  {
    id: 'estrella',
    name: 'Estrella',
    kind: 'special',
    sprite: [
      '...a...',
      '..aba..',
      'aabcbaa',
      '.abcba.',
      'aabcbaa',
      '..aba..',
      '...a...',
    ],
    palette: { a: '#e07a5f', b: '#f2b880', c: '#ffe8c2', d: PEARL },
  },
  {
    id: 'dorada',
    name: 'Dorada',
    kind: 'golden',
    sprite: [
      '...a...',
      '..aba..',
      '.abcba.',
      'abcdcba',
      '.abcba.',
      '..aba..',
      '...a...',
    ],
    palette: { a: GOLD_DEEP, b: GOLD, c: '#ffe9a8', d: '#fffbe6' },
  },
];

export interface ShellToggle {
  readonly shells: readonly string[];
  readonly changed: 'added' | 'removed' | 'invalid' | 'full';
}

export function shellsByKind(kind: ShellKind): readonly Shell[] {
  return SHELLS.filter((shell) => shell.kind === kind);
}

export function getShell(id: string): Shell | undefined {
  return SHELLS.find((shell) => shell.id === id);
}

export function isRequiredShell(id: string): boolean {
  const shell = getShell(id);
  return Boolean(shell && shell.kind !== 'golden');
}

export function jarCount(collected: readonly string[]): number {
  const unique = new Set<string>();
  for (const id of collected) {
    if (isRequiredShell(id)) unique.add(id);
  }
  return Math.min(JAR_CAPACITY, unique.size);
}

export function isJarFull(collected: readonly string[]): boolean {
  return jarCount(collected) >= REQUIRED_SHELL_COUNT;
}

export function canCollectShell(collected: readonly string[], id: string): boolean {
  return Boolean(getShell(id)) && !collected.includes(id);
}

/** Devuelve una lista nueva sin mutar; ignora duplicados y fantasmas. */
export function collectShell(collected: readonly string[], id: string): readonly string[] {
  if (!canCollectShell(collected, id)) return collected;
  return [...collected, id];
}

/** Conchas que pueden entrar a la pulsera, en el orden en que se recogieron. */
export function braceletChoices(
  collected: readonly string[],
  golden: boolean,
): readonly Shell[] {
  const choices: Shell[] = [];
  const seen = new Set<string>();
  for (const id of collected) {
    const shell = getShell(id);
    if (!shell || shell.kind === 'golden' || seen.has(id)) continue;
    seen.add(id);
    choices.push(shell);
  }
  if (golden && !seen.has('dorada')) {
    const goldenShell = getShell('dorada');
    if (goldenShell) choices.push(goldenShell);
  }
  return choices;
}

export function obbyStepAfter(step: number): number {
  if (!Number.isInteger(step) || step < 0) return 0;
  return Math.min(OBBY_JUMPS, step + 1);
}

export function obbyComplete(step: number): boolean {
  return step >= OBBY_JUMPS;
}
