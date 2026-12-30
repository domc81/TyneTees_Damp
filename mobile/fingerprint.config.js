/**
 * The runtime version is a hash of the native inputs, and Expo counts eas.json as one. Signing and
 * store-submission settings never reach the compiled app, so they are left out here; otherwise adding
 * them would silently stop installed phones receiving updates.
 *
 * What remains must hash to exactly what each installed build was made from (see README, Shipping):
 * the first iOS build had `credentialsSource` and no final newline. This file can be reduced to
 * dropping both settings the next time both platforms need a native build anyway.
 */
const ios = process.argv.includes('ios')

let text = ''

module.exports = {
  fileHookTransform(source, chunk, isEndOfFile) {
    if (source.type !== 'file' || source.filePath !== 'eas.json') return chunk
    text += chunk ?? ''
    if (!isEndOfFile) return ''
    const config = JSON.parse(text)
    text = ''
    delete config.submit
    if (!ios) delete config.build.production.credentialsSource
    return JSON.stringify(config, null, 2) + (ios ? '' : '\n')
  },
}
