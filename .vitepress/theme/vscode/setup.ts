/**
 * «Mutation testing setup» of the Mutations view, shared by its demo and the tour. The texts are the extension's own
 * (`src/testo/infection/setupChecks.ts` of the extension), so they stay in English in every locale.
 */

export const CWD = '/app'
export const INSTALL_TERMINAL = 'Testo: install Infection'
export const INSTALL_COMMANDS = [
  'composer config --no-plugins allow-plugins.infection/extension-installer true',
  'composer require --dev infection/infection testo/bridge-infection',
]
export const INSTALL_QUESTION = `Run ${INSTALL_COMMANDS.map(c => `\`${c}\``).join(' and then ')} in ${CWD}?`
export const COMPOSER_OUTPUT = [
  './composer.json has been updated',
  'Running composer update infection/infection testo/bridge-infection',
  'Loading composer repositories with package information',
  'Updating dependencies',
  'Writing lock file',
  'Installing dependencies from lock file (including require-dev)',
  '  - Installing infection/extension-installer',
  '  - Installing infection/infection',
  '  - Installing testo/bridge-infection',
  'Generating autoload files',
]
export const CONFIG = [
  '{',
  '    "$schema": "vendor/infection/infection/resources/schema.json",',
  '    "source": {',
  '        "directories": [',
  '            "src"',
  '        ]',
  '    },',
  '    "testFramework": "testo"',
  '}',
]

export type Fix = 'installInfection' | 'createConfig' | 'runAllWithMutation'

export const FIXES: Record<Fix, { icon: string, label: string }> = {
  installInfection: { icon: 'cloud-download', label: 'Install Infection' },
  createConfig: { icon: 'new-file', label: 'Create infection.json5' },
  runAllWithMutation: { icon: 'play', label: 'Run All Tests with Mutation' },
}

export interface SetupCheck {
  id: 'driver' | 'infection' | 'adapter' | 'config' | 'run'
  passed: boolean
  text: string
  fix?: Fix
}

export interface SetupState {
  installed: boolean
  config: boolean
  /** The newest run with Coverage or Mutation, and whether all of its tests passed. */
  run?: { label: string, passed: boolean }
}

export function setupChecks({ installed, config, run }: SetupState): SetupCheck[] {
  return [
    { id: 'driver', passed: true, text: 'Coverage driver: Xdebug is loaded in php' },
    installed
      ? { id: 'infection', passed: true, text: `Infection: ${CWD}/vendor/bin/infection` }
      : { id: 'infection', passed: false, text: 'Infection: not found', fix: 'installInfection' },
    installed
      ? { id: 'adapter', passed: true, text: `Testo adapter: ${CWD}/vendor/testo/bridge-infection` }
      : { id: 'adapter', passed: false, text: 'Testo adapter testo/bridge-infection: not installed', fix: 'installInfection' },
    config
      ? { id: 'config', passed: true, text: 'Infection config: infection.json5' }
      : { id: 'config', passed: false, text: `Infection config: none in ${CWD}`, fix: 'createConfig' },
    !run
      ? { id: 'run', passed: false, text: 'Ready run: none. Run the tests with Coverage or with Mutation', fix: 'runAllWithMutation' }
      : run.passed
        ? { id: 'run', passed: true, text: `Ready run: ${run.label}` }
        : { id: 'run', passed: false, text: `Ready run: ${run.label}. Mutation testing needs a run whose tests all passed`, fix: 'runAllWithMutation' },
  ]
}

/** The start row comes once Infection, its adapter and a config are found; the driver and the run do not matter. */
export const startable = ({ installed, config }: SetupState) => installed && config

export const START_LABEL = `Start: ${FIXES.runAllWithMutation.label}`

/** Types the install into the terminal: the commands one after the other, then what composer prints. */
export async function typeInstall(push: (line: string) => void, sleep: (ms: number) => Promise<void>) {
  for (const command of INSTALL_COMMANDS) {
    push(`${CWD}$ ${command}`)
    await sleep(500)
  }
  for (const line of COMPOSER_OUTPUT) {
    await sleep(line.startsWith('  -') ? 450 : 300)
    push(line)
  }
  push(`${CWD}$ `)
  await sleep(400)
}

/** The notice at the end of a mutation run. */
export const finishedNotice = (title: string, msi: number | string, escaped: number, total: number) =>
  `Mutation testing: ${title}. MSI ${msi}%, ${escaped} escaped of ${total} mutants`

/** The pop-ups that tell the reader what a fix did: the tour's own words, not notices of the extension. */
export const setupEvents = (tr: (en: string, ru: string) => string) => ({
  installed: tr('infection/infection and testo/bridge-infection are installed', 'infection/infection и testo/bridge-infection установлены'),
  rechecked: tr('The checks ran again: Infection and its Testo adapter are found', 'Повторная проверка: Infection и адаптер Testo найдены'),
  config: tr('infection.json5 is created and opened: its source folders come from composer.json', 'infection.json5 создан и открыт: папки исходников взяты из composer.json'),
})
