const path = require('path')
const { getDefaultConfig } = require('expo/metro-config')

// mobile/ is a standalone npm project. The only code it shares with the web
// app is survey-core and the wizard types, so only those folders are watched.
const web = path.resolve(__dirname, '../survey-system/src')
const core = path.join(web, 'lib/survey-core')

const config = getDefaultConfig(__dirname)
config.watchFolders = [...(config.watchFolders ?? []), core, path.join(web, 'types')]

config.resolver.resolveRequest = (context, name, platform) => {
  if (name === '@core') return context.resolveRequest(context, path.join(core, 'index.ts'), platform)
  if (name.startsWith('@core/')) {
    return context.resolveRequest(context, path.join(core, name.slice('@core/'.length)), platform)
  }
  // A package imported from a shared file (e.g. @babel/runtime) must come from
  // mobile/node_modules, never from the web app's.
  const shared = context.originModulePath.startsWith(web + path.sep)
  if (shared && !name.startsWith('.') && !path.isAbsolute(name)) {
    return context.resolveRequest(
      { ...context, originModulePath: path.join(__dirname, 'package.json') },
      name,
      platform
    )
  }
  return context.resolveRequest(context, name, platform)
}

module.exports = config
