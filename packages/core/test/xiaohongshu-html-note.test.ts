import assert from 'node:assert/strict'
import test from 'node:test'

import { extractXiaohongshuNoteDetailFromHtml } from '../src/validation/utils'

const initialStateHtml = (state: string) => `<html><body><script>window.__INITIAL_STATE__=${state}</script></body></html>`

test('extracts Xiaohongshu note detail from __INITIAL_STATE__ html', () => {
  const htmlState = {
    note: {
      noteDetailMap: {
        'note-1': {
          note: {
            title: '海风会让皮肤变得黏潮',
            desc: '头发也会结成一绺一绺',
            noteId: 'note-1',
            xsecToken: 'html-token',
            interactInfo: {
              likedCount: '288',
              commentCount: '14',
              shareCount: '35'
            },
            imageList: [
              {
                urlDefault: 'https://example.com/image-1.jpg',
                urlPre: 'https://example.com/image-1-preview.jpg',
                livePhoto: false,
                stream: {},
                infoList: [
                  {
                    imageScene: 'WB_DFT',
                    url: 'https://example.com/image-1.jpg'
                  }
                ]
              }
            ],
            user: {
              userId: 'user-1',
              nickname: '古力果o',
              avatar: 'https://example.com/avatar.jpg',
              xsecToken: 'user-token'
            },
            tagList: [
              { id: 'tag-1', name: '海边拍照', type: 'topic' }
            ],
            atUserList: [],
            shareInfo: {
              unShare: false
            },
            time: 1782992536000,
            lastUpdateTime: 1782992537000,
            ipLocation: '海南',
            type: 'normal'
          }
        }
      }
    },
    global: {
      serverTime: 1783078898344
    }
  }

  const html = initialStateHtml(JSON.stringify(htmlState))
  const detail = extractXiaohongshuNoteDetailFromHtml(html, 'note-1')

  assert.ok(detail)
  assert.equal(detail.code, 0)
  assert.equal(detail.data.items[0]?.note_card?.title, '海风会让皮肤变得黏潮')
  assert.equal(detail.data.items[0]?.note_card?.desc, '头发也会结成一绺一绺')
  assert.equal(detail.data.items[0]?.note_card?.note_id, 'note-1')
  assert.equal(detail.data.items[0]?.note_card?.user?.nickname, '古力果o')
  assert.equal(detail.data.items[0]?.note_card?.user?.user_id, 'user-1')
  assert.equal(detail.data.items[0]?.note_card?.xsec_token, 'html-token')
  assert.equal(detail.data.items[0]?.note_card?.image_list?.[0]?.url_default, 'https://example.com/image-1.jpg')
  assert.equal(detail.data.items[0]?.note_card?.image_list?.[0]?.live_photo, false)
})

test('normalizes Set and undefined outside escaped JSON strings', () => {
  const title = '保留 new Set([]) 和 :undefined'
  const desc = '保留 new Set(["x"])、"引号" 和 \\:undefined'
  const html = initialStateHtml(`{
    "NoteIds":new Set([]),
    "note":{"noteDetailMap":{"note-1":{"note":{
      "noteId":"note-1",
      "title":${JSON.stringify(title)},
      "desc":${JSON.stringify(desc)},
      "atUserList":new Set(),
      "tagList":new Set ( [{"id":"tag-1","name":"new Set([])","type":"topic"}] ),
      "stateValues":new Set( [[undefined, {"text":") ]", "value": undefined}], new Set ( ["x"] )] ),
      "compactValue":undefined,
      "spacedValue": undefined
    }}}}
  }`)
  const note = extractXiaohongshuNoteDetailFromHtml(html, 'note-1')?.data.items[0]?.note_card

  assert.ok(note)
  assert.equal(note.title, title)
  assert.equal(note.desc, desc)
  assert.deepEqual(note.at_user_list, [])
  assert.deepEqual(note.tag_list, [{ id: 'tag-1', name: 'new Set([])', type: 'topic' }])
  assert.deepEqual(note.state_values, [[null, { text: ') ]', value: null }], ['x']])
  assert.equal(note.compact_value, null)
  assert.equal(note.spaced_value, null)
})

test('rejects malformed or unsupported initial state without logging the payload', t => {
  const log = t.mock.method(console, 'error', () => {})
  for (const value of ['undefinedValue', 'new Map([])', 'new Set([1]', 'new Set([1], [2])', '"unterminated']) {
    const html = initialStateHtml(`{"note":{"noteDetailMap":{"note-1":{"note":{"title":${value}}}}}}`)
    assert.equal(extractXiaohongshuNoteDetailFromHtml(html, 'note-1'), null, value)
  }
  assert.equal(log.mock.callCount(), 0)
})

test('never falls back to another note when an explicit ID is missing or conflicts', () => {
  const otherNote = { note: { noteId: 'note-B', title: '其他笔记' } }
  for (const entries of [
    {},
    { 'note-A': otherNote },
    { 'note-A': { note: { note_id: 'note-B' } } },
    { 'note-A': { note: { noteId: 'note-A', note_id: 'note-B' } } }
  ]) {
    const html = initialStateHtml(JSON.stringify({
      note: { currentNoteId: 'note-B', noteDetailMap: { 'note-B': otherNote, ...entries } }
    }))
    assert.equal(extractXiaohongshuNoteDetailFromHtml(html, 'note-A'), null)
  }
})

test('only infers the current note or first entry when the request omits the ID', () => {
  const noteDetailMap = {
    'note-A': { note: { title: '首项' } },
    'note-B': { note: { title: '当前笔记' } }
  }
  const html = initialStateHtml(JSON.stringify({ note: { currentNoteId: 'note-B', noteDetailMap } }))
  const withoutCurrent = initialStateHtml(JSON.stringify({ note: { noteDetailMap } }))

  assert.equal(extractXiaohongshuNoteDetailFromHtml(html)?.data.items[0]?.id, 'note-B')
  assert.equal(extractXiaohongshuNoteDetailFromHtml(html, '')?.data.items[0]?.id, 'note-B')
  assert.equal(extractXiaohongshuNoteDetailFromHtml(withoutCurrent)?.data.items[0]?.id, 'note-A')
  const explicit = extractXiaohongshuNoteDetailFromHtml(html, 'note-A', 'fallback-token')?.data.items[0]
  assert.equal(explicit?.id, 'note-A')
  assert.equal(explicit?.note_card?.note_id, 'note-A')
  assert.equal(explicit?.note_card?.xsec_token, 'fallback-token')
})

test('normalizes video and live photo streams along with author and interaction fields', () => {
  const stream = { h264: [{ masterUrl: 'https://example.com/video.mp4' }] }
  const user = { avatar: 'https://example.com/avatar.jpg', nickname: '笔记作者' }
  const interactInfo = { likedCount: '288', commentCount: '14', shareCount: '35' }
  const html = initialStateHtml(JSON.stringify({
    note: {
      noteDetailMap: {
        'video-note': { note: { type: 'video', video: { media: { stream } }, user, interactInfo } },
        'live-note': {
          note: {
            type: 'normal',
            imageList: [{ urlDefault: 'https://example.com/live.jpg', livePhoto: true, stream }],
            user,
            interactInfo
          }
        }
      }
    }
  }))
  const video = extractXiaohongshuNoteDetailFromHtml(html, 'video-note')?.data.items[0]?.note_card
  const live = extractXiaohongshuNoteDetailFromHtml(html, 'live-note')?.data.items[0]?.note_card
  const normalizedStream = { h264: [{ master_url: 'https://example.com/video.mp4' }] }

  assert.deepEqual(video?.video?.media?.stream, normalizedStream)
  assert.equal(live?.image_list?.[0]?.url_default, 'https://example.com/live.jpg')
  assert.equal(live?.image_list?.[0]?.live_photo, true)
  assert.deepEqual(live?.image_list?.[0]?.stream, normalizedStream)
  for (const note of [video, live]) {
    assert.equal(note?.user?.avatar, user.avatar)
    assert.equal(note?.user?.nickname, user.nickname)
    assert.deepEqual(note?.interact_info, { liked_count: '288', comment_count: '14', share_count: '35' })
  }
})
