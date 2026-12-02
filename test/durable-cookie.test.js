/**
 * 长期凭据：`GET /?token=` 的浏览器会话 cookie 跨远端重启有效，`/connect` 的
 * API cookie 不是。这组用例钉住三件事：
 *
 *   1. 探活优先走浏览器登录，拿到 `kind: 'browser'` 的记录；
 *   2. 换不到的部署退回 `/connect`，并记住别再试（不让每轮探活多一个请求）；
 *   3. socket / 流共用长期 cookie，不再逐条换。
 */
import test from 'node:test'
import assert from 'node:assert/strict'

import { COOKIE_KIND, exchangeBrowserCookie, exchangeDurableCookie, socketCookie } from '../lib/remote.js'
import { probeHost } from '../lib/probe.js'
import { openRemoteStream } from '../lib/stream.js'
import { createMockHost } from './support/mock-host.js'

test('浏览器会话登录：303 下发 cookie，记录标 browser', async (t) => {
  const mock = await createMockHost()
  t.after(() => mock.close())

  const issued = await exchangeBrowserCookie(mock.host(), { timeoutMs: 3000 })
  assert.equal(issued.ok, true, issued.message)
  assert.equal(issued.cookie.kind, COOKIE_KIND.browser)
  assert.match(issued.cookie.header, /^dsh-auth-mock=/)
  assert.equal(mock.calls.index, 1)
  assert.equal(mock.calls.connect, 0, '浏览器登录不该顺带走 /connect')
})

test('令牌不对：根路径登录 401 归到 auth-required', async (t) => {
  const mock = await createMockHost({ token: 'right-token' })
  t.after(() => mock.close())

  const issued = await exchangeBrowserCookie(mock.host({ token: 'wrong-token' }), { timeoutMs: 3000 })
  assert.equal(issued.ok, false)
  assert.equal(issued.code, 'auth-required')

  const durable = await exchangeDurableCookie(mock.host({ token: 'wrong-token' }), { timeoutMs: 3000 })
  assert.equal(durable.ok, false)
  assert.equal(durable.code, 'auth-required', '令牌错时不该再退回 /connect 掩盖原因')
  assert.equal(mock.calls.connect, 0)
})

test('没有浏览器登录入口：退回 /connect，并记成 api 不再重试', async (t) => {
  const mock = await createMockHost({ indexStatus: 404 })
  t.after(() => mock.close())

  const first = await exchangeDurableCookie(mock.host(), { timeoutMs: 3000 })
  assert.equal(first.ok, true, first.message)
  assert.equal(first.cookie.kind, COOKIE_KIND.api)
  assert.equal(mock.calls.index, 1)
  assert.equal(mock.calls.connect, 1)

  const second = await exchangeDurableCookie(mock.host({ cookie: first.cookie }), { timeoutMs: 3000 })
  assert.equal(second.ok, true, second.message)
  assert.equal(mock.calls.index, 1, '已知没有浏览器入口，之后不该再试')
  assert.equal(mock.calls.connect, 2)
})

test('登录换了但不下发 cookie：incompatible（契约漂移探针）', async (t) => {
  const mock = await createMockHost({ indexNoCookie: true })
  t.after(() => mock.close())

  const issued = await exchangeBrowserCookie(mock.host(), { timeoutMs: 3000 })
  assert.equal(issued.ok, false)
  assert.equal(issued.code, 'incompatible')
})

test('老记录（无 kind）探活时就地升级成浏览器会话 cookie', async (t) => {
  const mock = await createMockHost()
  t.after(() => mock.close())

  const legacy = { header: 'dsh-auth-mock=stale', savedAt: 1 }
  const result = await probeHost(mock.host({ cookie: legacy }), { timeoutMs: 3000 })
  assert.equal(result.ok, true, result.message)
  assert.equal(result.cookieRefreshed, true, '升级应换一次')
  assert.equal(result.cookie.kind, COOKIE_KIND.browser)
  assert.equal(mock.calls.index, 1)
})

test('socketCookie：有浏览器会话记录时共用，不另换', async (t) => {
  const mock = await createMockHost()
  t.after(() => mock.close())

  const issued = await exchangeBrowserCookie(mock.host(), { timeoutMs: 3000 })
  const shared = await socketCookie(mock.host({ cookie: issued.cookie }), { timeoutMs: 3000 })
  assert.equal(shared.ok, true)
  assert.equal(shared.shared, true)
  assert.equal(shared.cookie.header, issued.cookie.header)
  assert.equal(mock.calls.connect, 0)
})

test('socketCookie：没有长期记录时退回专用 /connect cookie', async (t) => {
  const mock = await createMockHost()
  t.after(() => mock.close())

  const issued = await socketCookie(mock.host(), { timeoutMs: 3000 })
  assert.equal(issued.ok, true)
  assert.equal(issued.shared, undefined)
  assert.equal(issued.cookie.kind, COOKIE_KIND.api)
  assert.equal(mock.calls.connect, 1)
})

test('流共用长期 cookie：mux 握手不再另换一次', async (t) => {
  const mock = await createMockHost({ changes: [{ kind: 'change', change: { absolutePath: '/work/a', version: 2 } }] })
  t.after(() => mock.close())

  const probed = await probeHost(mock.host(), { timeoutMs: 3000 })
  assert.equal(probed.ok, true, probed.message)
  const host = mock.host({ cookie: probed.cookie })
  const connectsBefore = mock.calls.connect
  const indexesBefore = mock.calls.index

  const values = []
  const stream = await openRemoteStream(host, 'workspaceFiles/changes', { path: '/work/a' }, {
    timeoutMs: 3000,
    onItem: (value) => values.push(value),
    onError: () => {},
  })
  await new Promise((resolve) => setTimeout(resolve, 120))
  // 先关流再让 t.after 关服务器：升级过的 socket 已不在 server 的连接表里，
  // 留着它 server.close() 的回调不会回来（测试会挂住，不是插件问题）。
  stream.close()

  assert.deepEqual(values.map((value) => value.kind), ['ready', 'change'])
  assert.equal(mock.calls.connect - connectsBefore, 0, '流不该再换 API cookie')
  assert.equal(mock.calls.index - indexesBefore, 0, '流不该重新登录')
})
