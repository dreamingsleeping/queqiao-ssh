// Build a public commit without changing the checkout, branches, or real index.
import { execFileSync } from 'node:child_process'
import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import { join } from 'node:path'

const publicPaths = new Set([
  '.gitignore', 'LICENSE', 'THIRD_PARTY_NOTICES.md', 'README.md', 'CHANGELOG.md',
  'package.json', 'package-lock.json', 'electron-builder.yml',
  'electron.vite.config.ts', 'tsconfig.json', 'tsconfig.node.json', 'tsconfig.web.json',
  'doc/用户手册.md', 'doc/运维文档.md', 'doc/需求文档.md'
])
const publicDirectories = ['src/', 'tests/', 'build/', 'scripts/', '.github/']
const parent = process.argv[2]
if (parent && !/^[a-f0-9]{40}$/.test(parent)) throw new Error('Expected a full public parent commit SHA')

const scratch = mkdtempSync(join(tmpdir(), 'queqiao-public-index-'))
try {
  const env = { ...process.env, GIT_INDEX_FILE: join(scratch, 'index') }
  const git = (args, input) => execFileSync('git', args, { env, input, encoding: 'utf8' }).trim()
  if (git(['branch', '--show-current']) !== 'main') throw new Error('Export requires the existing main branch')
  if (execFileSync('git', ['status', '--porcelain'], { encoding: 'utf8' }).trim()) {
    throw new Error('Commit or preserve workspace changes before exporting')
  }
  const source = git(['rev-parse', 'HEAD'])
  if (parent) git(['cat-file', '-e', `${parent}^{commit}`])
  git(['read-tree', 'HEAD'])
  const entries = git(['ls-tree', '-r', '-z', '--name-only', 'HEAD']).split('\0').filter(Boolean)
  const excluded = entries.filter(path => !publicPaths.has(path) && !publicDirectories.some(prefix => path.startsWith(prefix)))
  if (excluded.length) git(['update-index', '--force-remove', '-z', '--stdin'], `${excluded.join('\0')}\0`)
  const tree = git(['write-tree'])
  const args = ['commit-tree', tree]
  if (parent) args.push('-p', parent)
  const commit = git(args, 'Publish QueQiao SSH public source\n')
  console.log(JSON.stringify({ source, tree, commit, files: entries.length - excluded.length, excluded }, null, 2))
} finally {
  rmSync(scratch, { recursive: true, force: true })
}
