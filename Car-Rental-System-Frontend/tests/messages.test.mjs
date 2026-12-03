import assert from "node:assert/strict"
import { readdirSync, readFileSync } from "node:fs"
import { join } from "node:path"
import { describe, test } from "node:test"
import { fileURLToPath } from "node:url"
import ts from "typescript"

const root = fileURLToPath(new URL("..", import.meta.url))
const ARABIC = /[؀-ۿ]/
const PLURAL_FORMS = ["zero", "one", "two", "few", "many", "other"]

/** { a: { b: "x" } } -> Map { "a.b" => "x" } */
function flatten(node, prefix = "", out = new Map()) {
  for (const [name, value] of Object.entries(node)) {
    const key = prefix ? `${prefix}.${name}` : name
    if (typeof value === "object") flatten(value, key, out)
    else out.set(key, value)
  }
  return out
}

const load = (locale) =>
  flatten(JSON.parse(readFileSync(join(root, "messages", `${locale}.json`), "utf8")))

/** Index of the brace that closes the one at `open`. */
function closing(message, open) {
  let depth = 0
  for (let i = open; i < message.length; i++) {
    if (message[i] === "{") depth++
    if (message[i] === "}" && --depth === 0) return i
  }
  throw new Error(`Unbalanced braces in "${message}"`)
}

/** Every ICU argument in a message, including those nested inside plural branches. */
function parseArguments(message, found = []) {
  for (let open = message.indexOf("{"); open !== -1; ) {
    const end = closing(message, open)
    const [name, type, ...rest] = message.slice(open + 1, end).split(",")
    const argument = { name: name.trim(), type: type?.trim(), forms: [] }
    found.push(argument)

    if (["plural", "select", "selectordinal"].includes(argument.type)) {
      const branches = rest.join(",")
      for (let start = branches.indexOf("{"), from = 0; start !== -1; ) {
        const stop = closing(branches, start)
        argument.forms.push(branches.slice(from, start).trim())
        parseArguments(branches.slice(start + 1, stop), found)
        from = stop + 1
        start = branches.indexOf("{", from)
      }
    }

    open = message.indexOf("{", end + 1)
  }
  return found
}

const placeholderNames = (message) =>
  [...new Set(parseArguments(message).map((argument) => argument.name))].sort()

function sourceFiles() {
  return ["app", "components", "hooks", "contexts", "lib"].flatMap((dir) =>
    readdirSync(join(root, dir), { recursive: true })
      .filter((file) => /\.(ts|tsx)$/.test(file))
      .map((file) => `${dir}/${file}`),
  )
}

const escape = (text) => text.replace(/[.*+?^${}()|[\]\\]/g, "\\$&")

/** The string literals in a file, and its template literals as patterns. */
function literalsIn(file) {
  const source = ts.createSourceFile(
    file,
    readFileSync(join(root, file), "utf8"),
    ts.ScriptTarget.Latest,
  )
  const strings = new Set()
  const patterns = []

  const visit = (node) => {
    if (ts.isStringLiteralLike(node)) strings.add(node.text)
    if (ts.isTemplateExpression(node)) {
      const parts = [node.head.text, ...node.templateSpans.map((span) => span.literal.text)]
      const fixed = parts.join("")
      // A bare `${x}` or a class list would match almost anything.
      if (fixed && !/\s/.test(fixed)) {
        patterns.push(new RegExp(`^${parts.map(escape).join("[^.]+")}$`))
      }
    }
    ts.forEachChild(node, visit)
  }
  visit(source)

  return { strings, patterns }
}

const mentions = ({ strings, patterns }, text) =>
  strings.has(text) || patterns.some((pattern) => pattern.test(text))

/** True if a file names the whole key, or names a namespace and then the rest of the key. */
function isUsed(key, files) {
  const parts = key.split(".")
  return files.some(
    (file) =>
      mentions(file, key) ||
      parts.slice(1).some((_, i) => {
        const namespace = parts.slice(0, i + 1).join(".")
        return file.strings.has(namespace) && mentions(file, parts.slice(i + 1).join("."))
      }),
  )
}

describe("message files", () => {
  test("have the same keys", () => {
    assert.deepEqual([...load("ar").keys()].sort(), [...load("en").keys()].sort())
  })

  test("use the same placeholder names", () => {
    const ar = load("ar")
    for (const [key, message] of load("en")) {
      assert.deepEqual(placeholderNames(ar.get(key) ?? ""), placeholderNames(message), key)
    }
  })

  test("have no empty values", () => {
    for (const locale of ["en", "ar"]) {
      const empty = [...load(locale)].filter(([, message]) => !message.trim()).map(([key]) => key)
      assert.deepEqual(empty, [], locale)
    }
  })

  test("give every Arabic plural all six forms", () => {
    for (const [key, message] of load("ar")) {
      for (const argument of parseArguments(message).filter((a) => a.type === "plural")) {
        const missing = PLURAL_FORMS.filter((form) => !argument.forms.includes(form))
        assert.deepEqual(missing, [], key)
      }
    }
  })
})

describe("source", () => {
  test("keeps Arabic text out of the code and the English messages", () => {
    const inCode = sourceFiles()
      .filter((file) => file !== "lib/colors.ts")
      .filter((file) => ARABIC.test(readFileSync(join(root, file), "utf8")))
    const inEnglish = [...load("en")]
      .filter(([key, message]) => key !== "settings.arabic" && ARABIC.test(message))
      .map(([key]) => key)

    assert.deepEqual([...inCode, ...inEnglish], [])
  })

  test("uses every message key", () => {
    const files = sourceFiles().map(literalsIn)
    const unused = [...load("en").keys()]
      // Looked up from API values, so no literal names them.
      .filter((key) => !/^(enums|notifications\.titles|notifications\.bodies)\./.test(key))
      .filter((key) => !isUsed(key, files))

    assert.deepEqual(unused, [])
  })
})
