import assert from 'node:assert/strict'
import { readdirSync, readFileSync, statSync } from 'node:fs'
import path from 'node:path'
import test from 'node:test'
import { fileURLToPath } from 'node:url'

import ts from 'typescript'

const testDir = path.dirname(fileURLToPath(import.meta.url))
const sourceRoot = path.resolve(testDir, '../src')
const qtparamPath = path.join(sourceRoot, 'platform/bilibili/qtparam.ts')

const listTypeScriptFiles = (directory: string): string[] => readdirSync(directory)
  .flatMap((name) => {
    const entry = path.join(directory, name)
    if (statSync(entry).isDirectory()) return listTypeScriptFiles(entry)
    return !name.endsWith('.d.ts') && name.endsWith('.ts') ? [entry] : []
  })

const getRuntimeDependencySpecifiers = (filePath: string): string[] => {
  const source = readFileSync(filePath, 'utf8')
  const output = ts.transpileModule(source, {
    compilerOptions: {
      module: ts.ModuleKind.ESNext,
      target: ts.ScriptTarget.ESNext
    },
    fileName: filePath
  }).outputText
  const sourceFile = ts.createSourceFile(filePath, output, ts.ScriptTarget.Latest, true)

  return sourceFile.statements.flatMap((statement) => {
    if (
      ts.isExportDeclaration(statement) &&
      statement.moduleSpecifier &&
      ts.isStringLiteral(statement.moduleSpecifier)
    ) {
      if (statement.isTypeOnly) return []
      if (statement.exportClause && ts.isNamedExports(statement.exportClause)) {
        return statement.exportClause.elements.some(element => !element.isTypeOnly)
          ? [statement.moduleSpecifier.text]
          : []
      }
      return [statement.moduleSpecifier.text]
    }

    if (!ts.isImportDeclaration(statement) || !ts.isStringLiteral(statement.moduleSpecifier)) return []
    return [statement.moduleSpecifier.text]
  })
}

const resolveLocalDependency = (importer: string, specifier: string): string | undefined => {
  let candidate: string
  if (specifier.startsWith('amagi/')) {
    candidate = path.join(sourceRoot, specifier.slice('amagi/'.length))
  } else if (specifier.startsWith('.')) {
    candidate = path.resolve(path.dirname(importer), specifier)
  } else {
    return undefined
  }

  for (const resolved of [
    candidate,
    `${candidate}.ts`,
    path.join(candidate, 'index.ts')
  ]) {
    try {
      if (statSync(resolved).isFile()) return resolved
    } catch {}
  }
  return undefined
}

const buildRuntimeImportGraph = (): Map<string, string[]> => new Map(
  listTypeScriptFiles(sourceRoot).map(filePath => [
    filePath,
    getRuntimeDependencySpecifiers(filePath)
      .map(specifier => resolveLocalDependency(filePath, specifier))
      .filter((dependency): dependency is string => Boolean(dependency))
  ])
)

const findStronglyConnectedComponents = (graph: Map<string, string[]>): string[][] => {
  let nextIndex = 0
  const index = new Map<string, number>()
  const lowLink = new Map<string, number>()
  const stack: string[] = []
  const onStack = new Set<string>()
  const components: string[][] = []

  const visit = (node: string): void => {
    index.set(node, nextIndex)
    lowLink.set(node, nextIndex)
    nextIndex += 1
    stack.push(node)
    onStack.add(node)

    for (const dependency of graph.get(node) ?? []) {
      if (!index.has(dependency)) {
        visit(dependency)
        lowLink.set(node, Math.min(lowLink.get(node)!, lowLink.get(dependency)!))
      } else if (onStack.has(dependency)) {
        lowLink.set(node, Math.min(lowLink.get(node)!, index.get(dependency)!))
      }
    }

    if (lowLink.get(node) !== index.get(node)) return

    const component: string[] = []
    let member: string
    do {
      member = stack.pop()!
      onStack.delete(member)
      component.push(member)
    } while (member !== node)
    components.push(component)
  }

  for (const node of graph.keys()) {
    if (!index.has(node)) visit(node)
  }
  return components
}

test('qtparam imports runtime dependencies from leaf modules', () => {
  assert.deepEqual(getRuntimeDependencySpecifiers(qtparamPath).sort(), [
    '../../model/networks',
    './API',
    './sign/wbi'
  ])
})

test('source modules have no static runtime import cycles', () => {
  const components = findStronglyConnectedComponents(buildRuntimeImportGraph())
    .filter(candidate => candidate.length > 1)
    .map(component => component.map(file => path.relative(sourceRoot, file)).sort())

  assert.deepEqual(components, [])
})
