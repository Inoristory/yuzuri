const fs = require('node:fs')
const path = require('node:path')

const root = path.resolve(__dirname, '..', 'src', 'renderer', 'src')
const errors = []

function walk(dir) {
  for (const entry of fs.readdirSync(dir, { withFileTypes: true })) {
    const fullPath = path.join(dir, entry.name)
    if (entry.isDirectory()) walk(fullPath)
    else if (entry.isFile() && fullPath.endsWith('.vue')) checkVue(fullPath)
  }
}

function checkVue(filePath) {
  const source = fs.readFileSync(filePath, 'utf8')
  const templateMatch = source.match(/<template(?:\s[^>]*)?>([\s\S]*?)<\/template>/)
  if (!templateMatch) return
  const template = templateMatch[1]
  if (/\\u[0-9a-fA-F]{4}/.test(template)) {
    errors.push(`${path.relative(process.cwd(), filePath)}: template contains a literal \\uXXXX escape`)
  }
  if (/\uFFFD/.test(template)) {
    errors.push(`${path.relative(process.cwd(), filePath)}: template contains the replacement character` )
  }
}

walk(root)
if (errors.length) {
  console.error('Encoding check failed:')
  for (const error of errors) console.error(`- ${error}`)
  process.exitCode = 1
} else {
  console.log('Encoding check passed.')
}
