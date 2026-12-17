import type { Workspace } from '../domain/types'
import { restoreUnactivatedSubstats } from '../domain/import'
const DB = 'genshin-artifacts-calculator'
let opening: Promise<IDBDatabase> | undefined
function open(): Promise<IDBDatabase> {
  return (opening ??= new Promise((resolve, reject) => {
    const request = indexedDB.open(DB, 1)
    request.onupgradeneeded = () => request.result.createObjectStore('workspace')
    request.onsuccess = () => {
      const db = request.result
      db.onversionchange = () => {
        db.close()
        opening = undefined
      }
      resolve(db)
    }
    request.onerror = () => {
      opening = undefined
      reject(request.error)
    }
    request.onblocked = () => {
      opening = undefined
      reject(new Error('请关闭其他配装页面后重试。'))
    }
  }))
}
export async function loadWorkspace(): Promise<Workspace | undefined> {
  const db = await open()
  return new Promise((resolve, reject) => {
    const req = db.transaction('workspace').objectStore('workspace').get('current')
    req.onsuccess = () => {
      try {
        const workspace = req.result as Workspace | undefined
        if (workspace?.version === 1) {
          // 可选展示字段从原始内容校验后补回，下次正常保存时写回，无需升级数据库。
          for (const snapshot of workspace.snapshots) restoreUnactivatedSubstats(snapshot)
          // 只移除废弃字段，结构版本和原有快照、收藏不变；下次保存时写回。
          for (const config of [
            workspace.config,
            ...workspace.saved.map((build) => build.config),
          ]) {
            Reflect.deleteProperty(config, 'seconds')
          }
        }
        resolve(workspace)
      } catch (cause) {
        reject(cause)
      }
    }
    req.onerror = () => reject(req.error)
  })
}
export async function saveWorkspace(workspace: Workspace): Promise<void> {
  const db = await open()
  const plain = JSON.parse(JSON.stringify(workspace)) as Workspace
  return new Promise((resolve, reject) => {
    const tx = db.transaction('workspace', 'readwrite')
    tx.objectStore('workspace').put(plain, 'current')
    tx.oncomplete = () => resolve()
    tx.onerror = () => reject(tx.error)
    tx.onabort = () => reject(tx.error ?? new Error('保存被中断'))
  })
}
