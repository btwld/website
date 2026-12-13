import { readFileSync, writeFileSync } from 'node:fs'
import { join, posix, resolve } from 'node:path'

// Run against a reviewed Ack checkout. Only the documentation is copied.
const checkout = process.argv[2]
if (!checkout) throw new Error('Usage: node scripts/sync-ack-docs.mjs ../ack')
const root = resolve(import.meta.dirname, '..')
const read = file => readFileSync(join(checkout, file), 'utf8')
const { sidebar, variables } = JSON.parse(read('docs.json'))
const version = variables.versions.default
const prefix = '/documentation/ack/'
const pages = new Map([
  ['index', 'getting-started/overview'],
  ['getting-started/installation', 'getting-started/installation'],
  ['getting-started/quickstart-tutorial', 'getting-started/quickstart-tutorial'],
  ['getting-started/migration-guide', 'getting-started/migration-guide'],
  ['core-concepts/schemas', 'essentials/schemas'],
  ['core-concepts/validation', 'essentials/validation'],
  ['core-concepts/error-handling', 'essentials/error-handling'],
  ['core-concepts/json-serialization', 'essentials/json-serialization'],
  ['guides/flutter-form-validation', 'how-to-guides/flutter-form-validation'],
  ['guides/common-recipes', 'how-to-guides/common-recipes'],
  ['guides/custom-validation', 'how-to-guides/custom-validation'],
  ['guides/ecosystem-integrations', 'how-to-guides/ecosystem-integrations'],
  ['core-concepts/codecs', 'advanced/codecs'],
  ['core-concepts/typesafe-schemas', 'advanced/typesafe-schemas'],
  ['guides/json-schema-integration', 'advanced/json-schema-integration'],
  ['core-concepts/configuration', 'advanced/configuration'],
  ['guides/creating-schema-converter-packages', 'advanced/creating-schema-converter-packages'],
  ['guides/schema-converter-quickstart', 'advanced/schema-converter-quickstart'],
  ['api-reference/index', 'reference/api-reference'],
])

function route(path) {
  const target = pages.get(path.replace(/\.mdx$/, ''))
  if (!target) throw new Error('Missing Ack route for ' + path)
  return prefix + target
}

// Fail if Ack adds a guide before the site has a route for it.
for (const group of sidebar) {
  for (const { href } of group.pages) {
    route(href.slice(1) + (href.endsWith('/') ? 'index' : ''))
  }
}

for (const [source, destination] of pages) {
  const file = join(root, 'src/content', prefix, destination + '.mdx')
  const metadata = readFileSync(file, 'utf8').match(/^---\n[\s\S]*?\n---\n\n# [^\n]+/)
  if (!metadata) throw new Error('Missing website metadata for ' + destination)
  const body = read('docs/' + source + '.mdx')
    .replace(/^---\n[\s\S]*?\n---\n+/, '')
    .replace(/^( *```dart[^\n]*?) compile=[\w-]+/gm, '$1')
    .replace(/^(```\w+) title=/gm, '$1 filename=')
    .replace(/\]\((\.{0,2}\/[^)#]+)(#[^)]*)?\)/g, (_, link, hash = '') => {
      const path = link.startsWith('/') ? link.slice(1) : posix.join(posix.dirname(source), link)
      return '](' + route(path) + hash + ')'
    })
  writeFileSync(file, metadata[0] + '\n\n' + body)
}

const index = read('llms.txt')
  .replace(/^# Ack .*/, '# Ack ' + version)
  .replace(/This checkout documents [\s\S]*?## Find the owning guide/, '## Guides')
  .replace(/\nKeep API examples [\s\S]*$/, '')
  .replace(/\]\(([^)]+)\)/g, (match, target) => {
    if (target.startsWith('docs/')) return '](https://concepta.dev' + route(target.slice(5)) + ')'
    if (target.startsWith('https://')) return match
    const type = target.endsWith('.md') ? 'blob' : 'tree'
    return '](https://github.com/btwld/ack/' + type + '/v' + version + '/' + target + ')'
  })
writeFileSync(join(root, 'public/ack/llms.txt'), index)
