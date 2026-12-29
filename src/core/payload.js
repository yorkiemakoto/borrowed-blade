/** Read an embedded offline resource or its same-origin Pages equivalent. */
export async function readPayload(item, signal) {
  const path = item.dataset.src
  if (path) {
    const response = await fetch(path, { mode: 'same-origin', credentials: 'omit', signal })
    if (!response.ok) throw new Error(`Failed to load ${path} (HTTP ${response.status})`)
    return new Uint8Array(await response.arrayBuffer())
  }
  const encoded = item.textContent.trim()
  if (Uint8Array.fromBase64) return Uint8Array.fromBase64(encoded)
  const data = atob(encoded)
  const bytes = new Uint8Array(data.length)
  for (let i = 0; i < data.length; i++) bytes[i] = data.charCodeAt(i)
  return bytes
}
