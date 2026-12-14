import assert from 'node:assert/strict'
import test from 'node:test'

import vectors from './fixtures/xhshow-vectors.json'

test('inline xhshow matches common signature vectors, b1 encoding and the dynamic x12 clock', async t => {
  // The vector captures the module clock at load and a separate clock for signing.
  const sessionStart = 1791775913339
  let now = sessionStart
  t.mock.method(Date, 'now', () => now)
  const { createXiaohongshuCryptoConfig, Xhshow } = await import('../src/platform/xiaohongshu/sign')
  const { Base64Encoder, FingerprintGenerator } = await import('../src/platform/xiaohongshu/sign/xhshow')
  const config = createXiaohongshuCryptoConfig()
  const client = new Xhshow(config)
  const b1 = vectors['fingerprint.b1']

  now = vectors.getXT
  assert.equal(client.getXT(), vectors.getXT)
  const referenceA1 = client.decodeXs(vectors['signXsCommon.dict']).x5
  assert.equal(Xhshow.generateWebId(referenceA1), vectors['Xhshow.generateWebId'])
  for (const key of ['signXsCommon.dict', 'signXsCommon.otherA1'] as const) {
    const vector = vectors[key]
    const envelope = client.decodeXs(vector)
    assert.equal(envelope.x8, b1)
    assert.equal(client.signXsCommon({ a1: envelope.x5 }, { b1 }), vector)
  }

  const fingerprints = new FingerprintGenerator(config)
  const fingerprint = fingerprints.generate({ a1: vectors['Xhshow.generateA1'] }, config.PUBLIC_USERAGENT)
  assert.deepEqual(Object.keys(fingerprint).sort(), vectors['fingerprint.keys'])
  for (const value of [b1, fingerprints.generateB1(fingerprint)]) {
    const decoded = new Base64Encoder(config).decode(value)
    assert.equal(Buffer.from(decoded, 'latin1').toString('latin1'), decoded)
    assert.match(decoded, /[\x80-\xff]/)
    assert.throws(() => JSON.parse(decoded), SyntaxError)
  }

  assert.equal(config.SIGNATURE_XSCOMMON_TEMPLATE.x12, `${now};${sessionStart}`)
  now += 73
  const signature = client.signXsCommon({ a1: vectors['Xhshow.generateA1'] }, { b1 })
  assert.equal(client.decodeXs(signature).x12, `${now};${sessionStart}`)
})

test('inline xhshow GET and POST envelopes match the reference wire format', async () => {
  const { createXiaohongshuCryptoConfig, Xhshow } = await import('../src/platform/xiaohongshu/sign')
  const client = new Xhshow(createXiaohongshuCryptoConfig())
  const a1 = vectors['Xhshow.generateA1']
  const signatures = {
    'signXs.GET': client.signXsGet('/api/sns/web/v2/comment/page', a1, 'xhs-pc-web', { note_id: 'test-note' }),
    'signXs.POST': client.signXsPost('/api/sns/web/v1/feed', a1, 'xhs-pc-web', { source_note_id: 'test-note' })
  }

  for (const key of ['signXs.GET', 'signXs.POST'] as const) {
    assert.match(signatures[key], /^XYS_/)
    const { x3: referencePayload, x5: referenceId, ...referenceFields } = client.decodeXs(vectors[key])
    const { x3: payload, x5: id, ...fields } = client.decodeXs(signatures[key])
    assert.deepEqual(fields, referenceFields)
    assert.equal(typeof payload, typeof referencePayload)
    assert.equal(payload.length, referencePayload.length)
    assert.match(id, /^[0-9a-f]+$/)
    assert.equal(id.length, referenceId.length)
  }
})
