import { isParsed, type ModuleVersion } from '#lib/schemas/module-version.ts'

export function downloadModuleVersion(version: ModuleVersion) {
  if (!isParsed(version)) return
}
