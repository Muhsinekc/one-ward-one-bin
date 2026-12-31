// Rebuild a baseline JPEG without APP or comment segments. Reject ambiguous
// layouts and trailing bytes. Browser clients first redraw to a smaller JPEG.
export function inspect(bytes, type) {
  const size = bytes.length
  if (!size || size > 31457280) throw Error('size')
  const ascii = (offset, n) =>
    String.fromCharCode(...bytes.subarray(offset, offset + n))
  if (type === 'image/jpeg' && bytes[0] === 255 && bytes[1] === 216) {
    let i = 2,
      dimensions = false
    const parts = [bytes.subarray(0, 2)]
    while (i + 4 < size && bytes[i] === 255) {
      const tag = bytes[i + 1],
        len = bytes[i + 2] * 256 + bytes[i + 3]
      const next = i + 2 + len
      if (len < 2 || next > size) break
      if (tag === 192 && len >= 11) {
        const h = bytes[i + 5] * 256 + bytes[i + 6],
          w = bytes[i + 7] * 256 + bytes[i + 8]
        if (!w || !h || w * h > 10000000) break
        dimensions = true
      }
      if (tag === 218 && dimensions) {
        for (let n = next; n < size - 1; n++) {
          if (bytes[n] !== 255) continue
          const control = bytes[++n]
          if (control === 217 && n === size - 1) {
            parts.push(bytes.subarray(i))
            return { ext: 'jpg', file: new Blob(parts, { type }) }
          }
          if (control !== 0 && !(control >= 208 && control <= 215))
            throw Error('segment')
        }
        break
      }
      if ([192, 196, 219, 221].includes(tag))
        parts.push(bytes.subarray(i, next))
      else if (!(tag >= 224 && tag <= 239) && tag !== 254) break
      i = next
    }
  }
  if (type === 'video/mp4' && size > 128 && ascii(4, 4) === 'ftyp') {
    const dv = new DataView(bytes.buffer, bytes.byteOffset, size)
    let i = 0,
      track = false,
      payload = false
    while (i + 8 <= size) {
      let n = dv.getUint32(i)
      if (n === 1) {
        if (i + 16 > size) break
        n = Number(dv.getBigUint64(i + 8))
      }
      if (n === 0) n = size - i
      if (n < 8 || i + n > size) break
      if (ascii(i + 4, 4) === 'moov' && n > 64) track = true
      if (ascii(i + 4, 4) === 'mdat' && n > 16) payload = true
      i += n
    }
    if (i === size && track && payload)
      return { ext: 'mp4', file: new Blob([bytes], { type }) }
  }
  if (
    type === 'video/webm' &&
    size > 128 &&
    ascii(0, 4) === '\x1a\x45\xdf\xa3' &&
    ascii(0, 64).includes('webm')
  ) {
    for (let i = 4; i < size - 12; i++)
      if (
        bytes[i] === 31 &&
        bytes[i + 1] === 67 &&
        bytes[i + 2] === 182 &&
        bytes[i + 3] === 117
      )
        return { ext: 'webm', file: new Blob([bytes], { type }) }
  }
  throw Error('unsupported')
}
