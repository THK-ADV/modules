import { isParsed, type ModuleVersion } from '#lib/types/module-version.js'

export function downloadModuleVersion(version: ModuleVersion) {
  if (!isParsed(version)) return
}
