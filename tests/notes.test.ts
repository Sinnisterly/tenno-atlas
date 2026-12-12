import { test } from 'node:test'
import assert from 'node:assert/strict'
import { highlight } from '../server/notes.ts'

test('Patch previews prefer changes to contents and navigation', () => {
  const note = highlight(
    '<date class="date">Dec 10, 2026</date><div class="content"><p>Table of contents and information about the changes.</p><ul><li>Fixed <b>missing rewards</b> on the mission results screen.</li></ul><img src="https://example.com/cover.png">',
  )
  assert.equal(note.date, 'Dec 10, 2026')
  assert.equal(
    note.summary,
    'Fixed missing rewards on the mission results screen.',
  )
  assert.equal(note.image, undefined)
})

test('Missing article content leaves the source link available without an invented highlight', () => {
  assert.equal(highlight('<nav>No article</nav>').summary, '')
})
