// Знаходить усі українські тексти, які може побачити користувач, і перевіряє, чи є для них англійський переклад.
// Запуск: pnpm --filter @alterwear/web i18n
import { readdirSync, readFileSync } from 'node:fs';
import { join } from 'node:path';
import { fileURLToPath } from 'node:url';
import ts from 'typescript';

const root = fileURLToPath(new URL('../../../', import.meta.url));
const CYRILLIC = /[а-яіїєґ]/i;
/** Тексти для розробника: описи API, журнал сервера, налаштування запуску. */
const HIDDEN_CALLS = /^(Api\w+|this\.logger\.\w+|console\.\w+|Error|DocumentBuilder|sql.*)$/;
const HIDDEN_FILES = /[\\/](config|main|seed|demo|env|make-staff|migrate|prepare-cloud|health\.module|language-switch)\.tsx?$/;

const filesIn = (folder) =>
  readdirSync(join(root, folder), { recursive: true, withFileTypes: true })
    .filter((entry) => entry.isFile() && /\.tsx?$/.test(entry.name))
    .map((entry) => join(entry.parentPath, entry.name))
    .filter((file) => !/[\\/]i18n[\\/]/.test(file) && !HIDDEN_FILES.test(file));

/** Правила JSX: переноси рядків із відступами стають одним пробілом. */
const jsxText = (text) =>
  text
    .split(/\r?\n/)
    .map((line, index, lines) => (index > 0 ? line.trimStart() : line).replace(index < lines.length - 1 ? /\s+$/ : /$^/, ''))
    .filter(Boolean)
    .join(' ');

export function findTexts() {
  const texts = new Map();
  const add = (text, file) => {
    const key = text.replace(/&nbsp;/g, '\u00a0').trim();
    // Листи надсилаються українською, тому їхня розмітка не потрібна.
    if (CYRILLIC.test(key) && !key.startsWith('<') && !texts.has(key)) texts.set(key, file.slice(root.length));
  };
  for (const file of ['apps/web/src', 'packages/shared/src', 'apps/api/src'].flatMap(filesIn)) {
    const source = ts.createSourceFile(file, readFileSync(file, 'utf8'), ts.ScriptTarget.Latest, true);
    const visit = (node) => {
      if ((ts.isCallExpression(node) || ts.isNewExpression(node)) && HIDDEN_CALLS.test(node.expression.getText())) return;
      if (ts.isTaggedTemplateExpression(node)) return node.template.forEachChild(visit);
      if (ts.isPropertyAssignment(node)) return visit(node.initializer);
      if (ts.isJsxElement(node) || ts.isJsxFragment(node)) addChildren(node.children, file, add);
      if (ts.isStringLiteral(node) || ts.isNoSubstitutionTemplateLiteral(node)) add(node.text, file);
      if (ts.isTemplateExpression(node)) {
        add(node.head.text + node.templateSpans.map(({ literal }, index) => `{${index}}${literal.text}`).join(''), file);
      }
      node.forEachChild(visit);
    };
    visit(source);
  }
  return texts;
}

/** Текст і вирази, що стоять поруч, на сторінці стають одним реченням. */
function addChildren(children, file, add) {
  let run = '';
  let count = 0;
  const flush = () => {
    add(run, file);
    run = '';
    count = 0;
  };
  for (const child of children) {
    if (ts.isJsxText(child)) run += jsxText(child.text);
    else if (ts.isJsxExpression(child)) {
      if (!child.expression) continue;
      if (ts.isStringLiteral(child.expression)) run += child.expression.text;
      else if (/<[A-Za-z>]/.test(child.expression.getText())) flush();
      else run += `{${count++}}`;
    } else flush();
  }
  flush();
}

if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const { default: en } = await import('../src/shared/i18n/en.ts');
  const texts = findTexts();
  const missing = [...texts].filter(([text]) => !(text in en));
  for (const [text, file] of missing) console.log(`${file}\n  ${JSON.stringify(text)}`);
  console.log(`Текстів: ${texts.size}, без перекладу: ${missing.length}`);
  process.exitCode = missing.length > 0 ? 1 : 0;
}
