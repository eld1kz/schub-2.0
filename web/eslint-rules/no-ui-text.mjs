// No hardcoded interface text in components: it belongs in messages/en.json and ru.json (next-intl).
// Looks at text between tags, and at strings given to the attributes people read or hear.

// Names that read the same in every language, example ones in placeholders included
const NAMES = new Set(["schub", "Schub", "Google", "GitHub", "Kakao", "LinkedIn", "Telegram", "Ctrl K", "Bus Buddy", "HackNU 2026", "Microsoft Imagine Cup 2027", "Microsoft for Startups"]);
// An address, a path or an email: no spaces, with a slash or an @
const address = (value) => /^\S*[/@]\S*$/.test(value.trim());
const ATTRIBUTES = new Set(["aria-label", "aria-description", "aria-roledescription", "aria-placeholder", "aria-valuetext", "title", "alt", "placeholder", "label", "heading", "text", "empty", "hint", "more", "about", "pendingLabel", "confirm", "description"]);

const readable = (value) => /\p{L}{2,}/u.test(value) && !NAMES.has(value.trim()) && !address(value);

// Every piece of literal text an expression can evaluate to
function literals(node) {
  if (!node) return [];
  if (node.type === "Literal") return typeof node.value === "string" ? [node] : [];
  if (node.type === "TemplateLiteral") return [...node.quasis.filter((q) => readable(q.value.cooked ?? "")).map((q) => ({ ...q, value: q.value.cooked })), ...node.expressions.flatMap(literals)];
  if (node.type === "ConditionalExpression") return [...literals(node.consequent), ...literals(node.alternate)];
  if (node.type === "LogicalExpression") return [...(node.operator === "&&" ? [] : literals(node.left)), ...literals(node.right)];
  if (node.type === "BinaryExpression" && node.operator === "+") return [...literals(node.left), ...literals(node.right)];
  return [];
}

const rule = {
  meta: { type: "problem", schema: [], messages: { text: 'Interface text "{{text}}" goes in messages/en.json and ru.json.' } },
  create(context) {
    const report = (node, value) => {
      if (readable(value)) context.report({ node, messageId: "text", data: { text: value.trim().slice(0, 40) } });
    };
    return {
      JSXText: (node) => report(node, node.value.replace(/&\w+;/g, " ")),
      JSXExpressionContainer(node) {
        const attribute = node.parent.type === "JSXAttribute" ? node.parent.name.name : null;
        if (attribute && !ATTRIBUTES.has(attribute)) return;
        for (const found of literals(node.expression)) report(found.loc ? found : node, found.value);
      },
      JSXAttribute(node) {
        if (ATTRIBUTES.has(node.name.name) && node.value?.type === "Literal") report(node.value, String(node.value.value));
      },
    };
  },
};

const plugin = { rules: { "no-ui-text": rule } };
export default plugin;
