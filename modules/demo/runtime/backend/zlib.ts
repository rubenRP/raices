/** Stands in for node:zlib in the GEDCOM import route, whose body arrives already decompressed. */
export function gunzipSync(): never {
  throw new Error('Not available in the demo')
}
