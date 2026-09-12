import assert from 'node:assert/strict'
import test from 'node:test'

import { extractXiaohongshuNoteDetailFromHtml } from '../src/validation/utils'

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

  const html = `<html><body><script>window.__INITIAL_STATE__=${JSON.stringify(htmlState)}</script></body></html>`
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
