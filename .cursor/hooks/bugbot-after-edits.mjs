/**
 * Stop hook: after a completed turn with a major source diff, ask for one
 * Bugbot review, then one confirmation review if that pass changes the diff.
 * State for each conversation lives in .cursor/hooks/state.
 *
 * A change is major when reviewable files under apps/ or packages/ total at
 * least MIN_CHANGED_FILES, or at least MIN_CHANGED_LINES. Specs, markdown,
 * and packages/payload-types are ignored, so a small doc or test-only edit
 * does not start a review.
 */
import { execFileSync } from 'node:child_process'
import { createHash } from 'node:crypto'
import { closeSync, existsSync, mkdirSync, openSync, readFileSync, readSync, statSync, writeFileSync } from 'node:fs'
import { join } from 'node:path'

const MIN_CHANGED_FILES = 2
const MIN_CHANGED_LINES = 30
const STATE_VERSION = 1

function main() {
  try {
    const input = readInput()
    const output = decide(input)
    process.stdout.write(`${JSON.stringify(output)}\n`)
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`[bugbot-after-edits] ${message}\n`)
    process.stdout.write('{}\n')
  }
}

function decide(input) {
  if (input.status !== 'completed') return {}
  if (isBugbotTranscript(input.transcript_path)) return {}

  const root = repoRoot(input)
  const headSha = git(root, ['rev-parse', 'HEAD'])
  const dirty = collectDirty(root)
  const previous = loadState(root, input.conversation_id)
  const committed =
    previous && previous.headSha !== headSha
      ? collectRange(root, previous.headSha, headSha)
      : { files: [], lines: 0 }

  const snapshot = {
    committed,
    dirty,
    headSha,
    previousHead: previous?.headSha ?? null,
    root,
    signature: hashText(`${headSha}\n${dirty.patchId}`),
  }

  if (!previous) {
    return isMajor(dirty) ? begin(input, snapshot, 'reviewing') : settle(root, input, snapshot)
  }

  if (previous.phase === 'rereviewing') return settle(root, input, snapshot)

  if (previous.phase === 'reviewing') {
    const unchanged = previous.signature === snapshot.signature
    const nothingLeft = dirty.files.length === 0 && committed.files.length === 0
    if (unchanged || nothingLeft) return settle(root, input, snapshot)
    return begin(input, snapshot, 'rereviewing')
  }

  if (previous.signature === snapshot.signature) return {}
  if (isMajor(dirty) || isMajor(committed)) return begin(input, snapshot, 'reviewing')
  return settle(root, input, snapshot)
}

function begin(input, snapshot, phase) {
  const target = reviewTarget(snapshot)
  if (target.files.length === 0) return settle(snapshot.root, input, snapshot)

  saveState(snapshot.root, input.conversation_id, {
    headSha: snapshot.headSha,
    phase,
    signature: snapshot.signature,
    version: STATE_VERSION,
  })
  process.stderr.write(`[bugbot-after-edits] ${phase} ${target.diff} ${target.files.length} files\n`)

  return { followup_message: followup({ ...target, phase, repo: snapshot.root }) }
}

function settle(root, input, snapshot) {
  saveState(root, input.conversation_id, {
    headSha: snapshot.headSha,
    phase: 'idle',
    signature: snapshot.signature,
    version: STATE_VERSION,
  })
  return {}
}

function reviewTarget(snapshot) {
  if (snapshot.committed.files.length > 0) {
    return {
      diff: 'branch changes',
      files: uniqueSorted([...snapshot.committed.files, ...snapshot.dirty.files]),
      sinceSha: snapshot.previousHead,
    }
  }

  return { diff: 'uncommitted changes', files: snapshot.dirty.files, sinceSha: null }
}

function followup({ diff, files, phase, repo, sinceSha }) {
  const listed = files.slice(0, 40).join(', ')
  const extra = files.length > 40 ? `, and ${files.length - 40} more` : ''
  const since = sinceSha ? ` Cover changes since ${sinceSha.slice(0, 12)} and any uncommitted edits in those files.` : ''
  const retry = sinceSha
    ? `If Bugbot reports that there was no diff, launch it once more with Diff: natural language and a Change Description for each listed file covering changes since ${sinceSha.slice(0, 12)}.`
    : 'If Bugbot reports that there was no diff, say so and stop.'
  const closing =
    phase === 'rereviewing'
      ? 'This is the confirmation pass. Fix confirmed findings from this review, then stop. Do not launch another review. List anything you did not fix.'
      : 'Fix every finding you can confirm, highest severity first, then stop. Do not launch a second review yourself.'

  return [
    'Run a Bugbot review of the edits you just made.',
    'If you are already the Bugbot reviewer, stop without launching another review.',
    'If you cannot edit files, report the findings and stop.',
    '',
    'Launch exactly one bugbot subagent, in the foreground, with description "Bugbot" and subagent_type "bugbot". If that subagent type is not available, review the same scope yourself. Prompt:',
    '',
    `Full Repository Path: ${repo}`,
    `Diff: ${diff}`,
    `Custom Instructions: Review only these files: ${listed}${extra}.${since} Report correctness bugs in the edits. Skip style nits and issues in untouched code.`,
    '',
    'Verify each finding against the current code. Leave a finding alone when you can show it is wrong, and say why in one line. Do not refactor beyond the finding.',
    closing,
    retry,
  ].join('\n')
}

function isMajor(work) {
  return work.files.length >= MIN_CHANGED_FILES || work.lines >= MIN_CHANGED_LINES
}

function collectDirty(root) {
  const tracked = parseNumstat(git(root, ['diff', 'HEAD', '--numstat', '--', 'apps', 'packages'])).filter((entry) =>
    isReviewable(entry.path),
  )
  const untracked = gitZ(root, ['ls-files', '-z', '--others', '--exclude-standard', '--', 'apps', 'packages']).filter(
    isReviewable,
  )
  const files = uniqueSorted([...tracked.map((entry) => entry.path), ...untracked])
  const lines = tracked.reduce((sum, entry) => sum + entry.lines, 0) + untracked.reduce((sum, path) => sum + lineCount(join(root, path)), 0)

  return { files, lines, patchId: patchId(root, files) }
}

function collectRange(root, from, to) {
  try {
    const tracked = parseNumstat(git(root, ['diff', '--numstat', from, to, '--', 'apps', 'packages'])).filter((entry) =>
      isReviewable(entry.path),
    )
    const files = uniqueSorted(tracked.map((entry) => entry.path))
    const lines = tracked.reduce((sum, entry) => sum + entry.lines, 0)
    return { files, lines }
  } catch (error) {
    const message = error instanceof Error ? error.message : String(error)
    process.stderr.write(`[bugbot-after-edits] commit range skipped: ${message}\n`)
    return { files: [], lines: 0 }
  }
}

function patchId(root, files) {
  const present = files.filter((path) => existsSync(join(root, path)))
  const blobs = blobIds(root, present)
  return hashText(files.map((path) => `${path}:${blobs.get(path) ?? 'deleted'}`).join('\n'))
}

function blobIds(root, paths) {
  const ids = new Map()
  for (let index = 0; index < paths.length; index += 40) {
    const batch = paths.slice(index, index + 40)
    const lines = git(root, ['hash-object', '--', ...batch]).split('\n')
    batch.forEach((path, line) => ids.set(path, lines[line] ?? 'missing'))
  }
  return ids
}

function parseNumstat(output) {
  return output.split('\n').flatMap((line) => {
    if (!line) return []
    const [added, deleted, ...pathParts] = line.split('\t')
    const rawPath = pathParts.join('\t')
    if (!rawPath) return []
    return [{ lines: countStat(added) + countStat(deleted), path: destinationPath(rawPath) }]
  })
}

function countStat(value) {
  const parsed = Number(value)
  return Number.isFinite(parsed) ? parsed : 0
}

function destinationPath(raw) {
  const braced = raw.match(/^(.*)\{.*? => (.*?)\}(.*)$/)
  if (braced) return `${braced[1]}${braced[2]}${braced[3]}`.replaceAll('//', '/')
  const parts = raw.split(' => ')
  return parts[parts.length - 1]
}

function isReviewable(filePath) {
  const path = filePath.replaceAll('\\', '/')
  if (!path.startsWith('apps/') && !path.startsWith('packages/')) return false
  if (path.startsWith('packages/payload-types/')) return false
  if (path.endsWith('.md') || path.endsWith('.mdx')) return false
  if (/\.spec\.tsx?$/.test(path)) return false
  return true
}

function lineCount(path) {
  const info = statSync(path, { throwIfNoEntry: false })
  if (!info?.isFile()) return 0
  if (info.size > 200_000) return MIN_CHANGED_LINES
  const text = readFileSync(path, 'utf8')
  return text.length === 0 ? 0 : text.split(/\r?\n/).length
}

function isBugbotTranscript(transcriptPath) {
  if (!transcriptPath) return false
  try {
    const line = readFirstLine(transcriptPath, 32_768)
    const queryAt = line.indexOf('<user_query>')
    const slice = queryAt === -1 ? line.slice(0, 2000) : line.slice(queryAt, queryAt + 2000)
    return slice.includes('Full Repository Path:') && /Diff:\s*(branch changes|uncommitted changes|natural language)/.test(slice)
  } catch {
    return false
  }
}

function readFirstLine(path, maxBytes) {
  const file = openSync(path, 'r')
  try {
    const chunks = []
    let total = 0
    const buffer = Buffer.alloc(4096)
    while (total < maxBytes) {
      const read = readSync(file, buffer, 0, Math.min(4096, maxBytes - total), total)
      if (read <= 0) break
      const slice = buffer.subarray(0, read)
      const newline = slice.indexOf(0x0a)
      if (newline !== -1) {
        chunks.push(Buffer.from(slice.subarray(0, newline)))
        break
      }
      chunks.push(Buffer.from(slice))
      total += read
    }
    return Buffer.concat(chunks).toString('utf8')
  } finally {
    closeSync(file)
  }
}

function repoRoot(input) {
  const start = process.env.CURSOR_PROJECT_DIR || input.workspace_roots?.[0] || process.cwd()
  try {
    return git(start, ['rev-parse', '--show-toplevel'])
  } catch {
    return start
  }
}

function git(cwd, args) {
  return execGit(cwd, args).toString('utf8').trim()
}

function gitZ(cwd, args) {
  return execGit(cwd, args).toString('utf8').split('\0').filter(Boolean)
}

function execGit(cwd, args) {
  return execFileSync('git', args, {
    cwd,
    env: { ...process.env, GIT_OPTIONAL_LOCKS: '0' },
    maxBuffer: 16 * 1024 * 1024,
    stdio: ['ignore', 'pipe', 'pipe'],
    timeout: 15_000,
    windowsHide: true,
  })
}

function loadState(root, conversationId) {
  try {
    const state = JSON.parse(readFileSync(statePath(root, conversationId), 'utf8'))
    if (state?.version !== STATE_VERSION || typeof state.signature !== 'string' || typeof state.headSha !== 'string') {
      return null
    }
    return state
  } catch {
    return null
  }
}

function saveState(root, conversationId, state) {
  const path = statePath(root, conversationId)
  mkdirSync(join(root, '.cursor', 'hooks', 'state'), { recursive: true })
  writeFileSync(path, `${JSON.stringify(state, null, 2)}\n`, 'utf8')
}

function statePath(root, conversationId) {
  const safe = String(conversationId || 'unknown').replace(/[^a-zA-Z0-9_-]/g, '_')
  return join(root, '.cursor', 'hooks', 'state', `${safe}.json`)
}

function uniqueSorted(paths) {
  return [...new Set(paths)].sort((left, right) => left.localeCompare(right))
}

function hashText(value) {
  return createHash('sha256').update(value).digest('hex')
}

function readInput() {
  const buffer = readFileSync(0)
  if (buffer.length === 0) throw new Error('empty stdin')
  return JSON.parse(decodeStdin(buffer))
}

function decodeStdin(buffer) {
  if (buffer.length >= 2 && buffer[0] === 0xff && buffer[1] === 0xfe) {
    return buffer.subarray(2).toString('utf16le')
  }
  if (buffer.length >= 4 && buffer[1] === 0 && buffer[3] === 0) return buffer.toString('utf16le')
  const text = buffer.toString('utf8')
  return text.charCodeAt(0) === 0xfeff ? text.slice(1) : text
}

main()