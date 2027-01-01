// Local snapshots only. "pending" is a compact local operation descriptor,
// never a backup receipt or permission to send a guest's data off-device.
const stores = ['heads', 'previous', 'pending']
let db

// Preserve the v1 resident offsets. Only worlds retaining physical objects
// have the optional 512-byte block after the second resident. The reactor
// still checks the version, contents and integrity of the entire packet.
export function validSnapshotSize(size) {
  const base=512+2*65536
  return size===base || size===base+512
}

async function open() {
  if (db) return db
  return new Promise((resolve, reject) => {
    const request = indexedDB.open('ftlc-garden', 1)
    request.onupgradeneeded = () => {
      for (const name of stores) request.result.createObjectStore(name)
    }
    request.onerror = () => reject(request.error)
    request.onblocked = () => reject(new Error('Close the other garden tab, then retry.'))
    request.onsuccess = () => {
      db = request.result
      db.onclose = db.onversionchange = () => {
        request.result.close()
        if (db === request.result) db = null
      }
      resolve(db)
    }
  })
}

export async function readHead(key) {
  const storage = await open()
  return new Promise((resolve, reject) => {
    const tx = storage.transaction('heads', 'readonly')
    const read = tx.objectStore('heads').get(key)
    tx.oncomplete = () => resolve(read.result)
    tx.onabort = () => reject(tx.error)
  })
}

export class StaleHead extends Error {}

// Reads and writes share one strict transaction. Two workers may read the
// same revision, but only its first child can replace it. Keep one entire
// prior snapshot and the ordered input/decision stream since that snapshot.
export async function commitHead(key, head) {
  const storage = await open()
  return new Promise((resolve, reject) => {
    const tx = storage.transaction(stores, 'readwrite', { durability: 'strict' })
    const heads = tx.objectStore('heads')
    const read = heads.get(key)
    let failure
    tx.oncomplete = resolve
    tx.onabort = () => reject(failure ?? tx.error)
    read.onsuccess = () => {
      const prior = read.result
      if (prior?.id === head.id) return // retry after acknowledgement loss
      if ((prior?.id ?? null) !== head.parent) {
        failure = new StaleHead('Another tab saved first. Export this copy or reopen the garden.')
        tx.abort()
        return
      }
      try {
        if (prior) tx.objectStore('previous').put(prior, key)
        heads.put(head, key)
        const { id, revision, parent, kind, tick, visit, reed, owner, successes } = head
        tx.objectStore('pending').put({ id, revision, parent, kind, tick, visit, reed, owner, successes }, key)
      } catch (error) {
        failure = error
        tx.abort()
      }
    }
  })
}
