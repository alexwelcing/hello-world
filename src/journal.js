// Local snapshots only. "pending" is a compact local operation descriptor,
// never a backup receipt or permission to send a guest's data off-device.
const stores = ['heads', 'previous', 'pending']
let db

// The two resident packets keep their v1 offsets. Schema 2 adds PHYS,
// schema 3 adds HAND, schema 4 adds ATLS and one 135-word patch per site.
// Schema 5 inserts a 512-byte market ledger ahead of all atlas patches.
// Schema 6 inserts ROAD after the ledger, including eight bytes per county.
// Schema 7 inserts HOME after ROAD and appends a 27-word record per patch.
// Schema 8 adds a 4,092-byte yard block, distinct modulo the HOME stride.
// Schema 9 reserves the same yard range and adds the claim and labor record.
// Schema 10 holds one live band and four memory bytes per animal per site.
// The WLD2 subrecord widens species to 12 bits within those four bytes.
// Bound the copy into Wasm first. The reactor checks the count and contents.
export function validSnapshotSize(size) {
  const base=512+2*65536
  const atlas=base+3*512, market=atlas+512, road=market+9216, stride=4*135
  const valid=(start,bytes=stride)=>size>=start && size<=start+4096*bytes && (size-start)%bytes===0
  return size===base || size===base+512 || size===base+1024 ||
    (Number.isInteger(size) && (valid(atlas)||valid(market)||valid(road)||valid(road+512,stride+4*27)||valid(road+512+4092,stride+4*27)||
      valid(road+512+4092+9216,stride+4*27)||valid(road+512+4092+9216+99384,stride+4*27)))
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
