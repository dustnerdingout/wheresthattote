// Metro bundles the phone app. Two tweaks so it can use ../shared (the rules the website uses too):
// watch that folder, and only look for packages in mobile/node_modules (never the website's).
const { getDefaultConfig } = require('expo/metro-config')
const path = require('path')

const config = getDefaultConfig(__dirname)
config.watchFolders = [path.resolve(__dirname, '../shared')]
config.resolver.nodeModulesPaths = [path.resolve(__dirname, 'node_modules')]

module.exports = config
