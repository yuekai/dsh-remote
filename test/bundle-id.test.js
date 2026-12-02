/**
 * 包名是三处名字的唯一来源：宿主按包名把 client bundle 排进 boot manifest
 * （`dsh-client-modules` 里 entry id 就是包名），浏览器端 `require('<包名>')`
 * 也按同一个 id 找 factory。三处不一致时运行时只报一句
 * `no registered factory for ...`，页面白屏、宿主日志却是干净的。
 */

import assert from 'node:assert/strict'
import { readFileSync } from 'node:fs'
import test from 'node:test'

const read = (name) => readFileSync(new URL(`../${name}`, import.meta.url), 'utf8')

test('客户端 bundle id 与包名一致', () => {
  const pkg = JSON.parse(read('package.json'))
  const id = /__ModuleLoader__\.load\(\{\s*id:\s*'([^']+)'/.exec(read('lib/client.js'))?.[1]
  assert.ok(id, 'lib/client.js 里找不到 __ModuleLoader__.load({ id })')
  assert.equal(id, pkg.name)
})

test('cordis.patch.yml 的 name 与包名一致', () => {
  const pkg = JSON.parse(read('package.json'))
  const name = /^\s*name:\s*(\S+)\s*$/m.exec(read('cordis.patch.yml'))?.[1]
  assert.ok(name, 'cordis.patch.yml 里找不到 name')
  assert.equal(name, pkg.name)
})
