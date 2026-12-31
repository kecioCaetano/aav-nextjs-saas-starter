import nextVitals from 'eslint-config-next/core-web-vitals';
import nextTypescript from 'eslint-config-next/typescript';
import reactHooks from 'eslint-plugin-react-hooks';

const sources = '**/*.{ts,tsx,js,jsx,mjs,cjs}';
// The data layer itself, and tests, which mock or inspect it.
const dataLayer = ['lib/db/**', 'lib/effect/**', 'tests/**'];

const queryMessage = 'Query through the Repositories service (lib/db/repositories).';
const extension = '(\\.[cm]?[jt]s)?';
const modules = {
  orm: '^drizzle-orm(/.*)?$',
  client: '(^|/)db/drizzle' + extension + '$',
  repositories: '(^|/)db/repositories(/.*)?$',
  schema: '(^|/)db/schema(/.*)?$'
};

// .claude/rules/web/performance.md: hundreds of kilobytes of dictionaries.
const estimatorImports = ['^@zxcvbn-ts/', '(^|/)password-strength' + extension + '$'].map((regex) => ({
  regex,
  allowTypeImports: true,
  message: 'Load the strength estimator on demand with import().'
}));
const dataImports = [
  { regex: modules.orm, message: queryMessage },
  { regex: modules.client, message: queryMessage },
  {
    regex: modules.repositories,
    allowTypeImports: true,
    message: 'Use the Repositories service; only types may be imported from here.'
  },
  {
    regex: modules.schema,
    allowTypeImports: true,
    allowImportNames: ['ActivityType'],
    message: 'Import schema types with "import type"; tables belong to the repositories.'
  }
];
const restrictedImports = [...dataImports, ...estimatorImports];

// no-restricted-imports does not see import() or require().
const restrictedDynamicImports = Object.values(modules).flatMap((pattern) => {
  const source = '/' + pattern.replaceAll('/', '\\u002F') + '/';
  return [
    'ImportExpression > Literal[value=' + source + ']',
    'ImportExpression > TemplateLiteral > TemplateElement[value.raw=' + source + ']',
    'CallExpression[callee.name="require"] > Literal[value=' + source + ']'
  ].map((selector) => ({ selector, message: queryMessage }));
});

const envelopeMessage = 'Return JSON through apiSuccess, apiError or apiRoute (lib/api/response).';
const rawResponses = [
  'CallExpression[callee.property.name="json"][callee.object.name=/^(Next)?Response$/]',
  // Any constructed body, however it was serialized; bodiless responses are fine.
  'NewExpression[callee.name=/^(Next)?Response$/][arguments.length>0]:not([arguments.0.raw="null"])'
].map((selector) => ({ selector, message: envelopeMessage }));

// .claude/rules/typescript/coding-style.md.
const formDataCast = {
  selector: 'TSAsExpression > CallExpression.expression[callee.object.name="formData"][callee.property.name="get"]',
  message: 'Validate form values with a Zod schema instead of casting them.'
};
const inlineProps = {
  selector: ':matches(FunctionDeclaration, FunctionExpression, ArrowFunctionExpression) > ObjectPattern.params > TSTypeAnnotation.typeAnnotation TSTypeLiteral',
  message: 'Name the props type (interface or type).'
};
const directServerRead = {
  selector: 'CallExpression[callee.name="useSWR"][arguments.0.value=/^\\u002Fapi\\u002F(user|team)$/]',
  message: 'Read the user and team with useUser and useTeam (hooks/).'
};
// .claude/rules/react/coding-style.md.
const reactFiles = ['**/*.{jsx,tsx}', 'components/**/*.{js,ts}', 'hooks/**/*.{js,ts}'];
const routeFiles = ['app/**/{page,layout,loading,error,not-found}.tsx'];
const classComponent = {
  selector: ':matches(ClassDeclaration, ClassExpression):matches([superClass.name=/^(Pure)?Component$/], [superClass.property.name=/^(Pure)?Component$/])',
  message: 'Write a function component.'
};
const inlineJsxLogic = {
  selector: 'JSXExpressionContainer ArrowFunctionExpression > BlockStatement.body',
  message: 'Move multi-line logic out of the JSX into a function or component.'
};
// .claude/rules/react/patterns.md.
const forwardedRef = {
  selector: ':matches(ImportSpecifier[imported.name="forwardRef"], MemberExpression[property.name="forwardRef"])',
  message: 'Accept ref as a regular prop.'
};
const propsMessage = 'Load data in a container and pass it as props.';
const containerImports = [
  ...restrictedImports,
  { regex: '^swr(/.*)?$', message: propsMessage },
  { regex: '(^|/)hooks/use-(user|team)' + extension + '$', message: propsMessage },
  { regex: '(^|/)db/queries' + extension + '$', allowTypeImports: true, message: propsMessage }
];
// .claude/rules/react/hooks.md.
const effectCall = ':matches(CallExpression[callee.name="useEffect"], CallExpression[callee.property.name="useEffect"])';
const browserStoreMessage = 'Read browser state with useSyncExternalStore.';
const hookSyntax = [
  {
    selector: effectCall + ' CallExpression[callee.property.name="addEventListener"][arguments.0.value=/^(hashchange|popstate|visibilitychange|online|offline|storage)$/]',
    message: browserStoreMessage
  },
  {
    selector: effectCall + ' CallExpression:matches([callee.name="matchMedia"], [callee.property.name="matchMedia"])',
    message: browserStoreMessage
  },
  {
    selector: 'CallExpression[callee.name=/^set[A-Z]/] > UnaryExpression.arguments[operator="!"] > Identifier',
    message: 'Toggle with a functional updater: setX((x) => !x).'
  },
  {
    selector: effectCall + ' CallExpression[callee.name="apiFetcher"]',
    message: 'Load server state with SWR (hooks/).'
  }
];
// .claude/rules/common/security.md and .claude/rules/web/security.md.
const escapedMessage = 'Render text through React, which escapes it.';
// .claude/rules/react/security.md.
const webStorage = ['localStorage', 'sessionStorage'].map((name) => ({
  name,
  message: 'Any injected script can read web storage. Keep sessions and preferences in cookies set by the server.'
}));
const unsafeProperties = [
  { object: 'sql', property: 'raw', message: 'Pass values as query parameters.' },
  { property: 'unsafe', message: 'Pass values as query parameters.' },
  ...[
    'innerHTML', 'outerHTML', 'insertAdjacentHTML', 'setHTMLUnsafe', 'srcdoc',
    'createContextualFragment', 'parseFromString', 'dangerouslySetInnerHTML'
  ].map((property) => ({ property, message: escapedMessage })),
  ...['write', 'writeln'].map((property) => ({ object: 'document', property, message: escapedMessage })),
  ...webStorage.flatMap(({ name, message }) =>
    ['window', 'globalThis'].map((object) => ({ object, property: name, message })))
];
const envMessage = 'Read settings through lib/env, and add required ones to lib/required-env.';
const directEnv = [
  { object: 'process', property: 'env', message: envMessage },
  ...['globalThis', 'global'].map((object) => ({ object, property: 'process', message: envMessage }))
];
const componentType = { message: 'Type the props parameter instead of using React.FC.' };
// .claude/rules/web/security.md.
const embeddedMessage = 'Bundle the code instead. An external resource needs a review, async loading, an integrity hash (SRI) and an entry in lib/security-headers.ts.';
const embeddedElements = '/^(script|iframe|object|embed|link|base)$/';
const embeddedContent = [
  { selector: 'JSXOpeningElement[name.name=' + embeddedElements + ']', message: embeddedMessage },
  {
    selector: 'CallExpression[callee.property.name="createElement"][arguments.0.value=' + embeddedElements + ']',
    message: embeddedMessage
  },
  {
    selector: 'ImportDeclaration[source.value=/^(next\\u002Fscript|@next\\u002Fthird-parties)/]',
    message: embeddedMessage
  },
  { selector: 'JSXAttribute[name.name=/^srcdoc$/i]', message: escapedMessage },
  // react/no-danger sees only the JSX attribute.
  {
    selector: 'Property:matches([key.name="dangerouslySetInnerHTML"], [key.value="dangerouslySetInnerHTML"])',
    message: escapedMessage
  }
];
const unlimitedInput = {
  selector: 'JSXOpeningElement[name.name=/^(input|Input|PasswordInput)$/]' +
    ':not(:has(> JSXAttribute[name.name="maxLength"]))' +
    ':not(:has(> JSXAttribute[name.name="type"][value.value="hidden"]))' +
    ':not(:has(> JSXSpreadAttribute))',
  message: 'Set maxLength to the limit in the Zod schema (lib/auth/constants).'
};
// .claude/rules/web/performance.md.
const slowPatterns = [
  {
    selector: 'JSXOpeningElement[name.name="Image"] > JSXAttribute[name.name="priority"]',
    message: 'Give hero images preload, loading="eager" and fetchPriority="high".'
  },
  {
    selector: 'CallExpression[callee.property.name="addEventListener"][arguments.0.value=/^(scroll|resize)$/]',
    message: 'Use IntersectionObserver, ResizeObserver or CSS.'
  }
];
const sourceSyntax = [...restrictedDynamicImports, formDataCast, ...embeddedContent, ...slowPatterns];

const config = [
  { ignores: ['.next/**', '.next-e2e/**', 'node_modules/**', 'next-env.d.ts', 'lib/db/migrations/**'] },
  ...nextVitals,
  ...nextTypescript,
  reactHooks.configs.flat.recommended,
  {
    // .claude/rules/react/hooks.md.
    rules: {
      'react-hooks/exhaustive-deps': 'error',
      'react-hooks/set-state-in-effect': 'error'
    }
  },
  {
    // .claude/rules/web/performance.md: next/image sets dimensions, formats and lazy loading.
    rules: { '@next/next/no-img-element': 'error' }
  },
  {
    // .claude/rules/typescript/coding-style.md.
    rules: {
      '@typescript-eslint/no-explicit-any': 'error',
      '@typescript-eslint/no-restricted-types': ['error', {
        types: {
          FC: componentType,
          'React.FC': componentType,
          FunctionComponent: componentType,
          'React.FunctionComponent': componentType
        }
      }],
      'no-param-reassign': ['error', { props: true }],
      'no-var': 'error',
      'prefer-const': 'error'
    }
  },
  {
    // Component return types stay inferred (.claude/rules/react/coding-style.md).
    files: ['**/*.ts'],
    rules: { '@typescript-eslint/explicit-module-boundary-types': 'error' }
  },
  {
    // .claude/rules/common/coding-style.md limits.
    rules: {
      'max-lines': ['error', { max: 800, skipBlankLines: true, skipComments: true }],
      'max-lines-per-function': ['error', { max: 50, skipBlankLines: true, skipComments: true }],
      'max-depth': ['error', 4],
      'no-console': 'error'
    }
  },
  {
    // The security.md files in .claude/rules. Endpoints are covered by tests/security-style.test.mjs.
    settings: { linkComponents: ['Link'] },
    rules: {
      'no-restricted-globals': ['error', ...webStorage],
      'react/jsx-no-target-blank': ['error', { allowReferrer: false, forms: true }],
      'no-restricted-properties': ['error', ...directEnv, ...unsafeProperties],
      // The core rule, so it does not replace the options of the @typescript-eslint one below.
      'no-restricted-imports': ['error', {
        paths: ['process', 'node:process'].map((name) => ({ name, message: envMessage }))
      }],
      'react/no-danger': ['error', { customComponentNames: ['*'] }],
      'no-script-url': 'error',
      'no-eval': 'error',
      'no-implied-eval': 'error',
      'no-new-func': 'error'
    }
  },
  {
    // Where settings are read or checked; these two configs run outside the app.
    files: ['lib/env.ts', 'instrumentation.ts', 'next.config.ts', 'playwright.config.mjs', 'playwright.performance.config.mjs'],
    rules: { 'no-restricted-properties': ['error', ...unsafeProperties] }
  },
  {
    // .claude/rules/common/patterns.md: business logic reaches data through the repositories.
    files: [sources],
    ignores: dataLayer,
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', { patterns: restrictedImports }],
      'no-restricted-syntax': ['error', ...sourceSyntax]
    }
  },
  {
    // The estimator itself, and the server's check for common passwords.
    files: ['lib/auth/password-strength.ts', 'lib/auth/password.ts'],
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns: dataImports }] }
  },
  {
    // Every JSON response uses the ApiResponse envelope. A later block replaces a rule's
    // options, so the dynamic import selectors are repeated here.
    files: ['app/api/**/' + sources.slice(3), 'app/**/route.{ts,tsx,js,jsx,mjs}'],
    rules: {
      'no-restricted-syntax': ['error', ...sourceSyntax, ...rawResponses]
    }
  },
  {
    // Props types are named. A later block replaces a rule's options, so sourceSyntax is repeated.
    files: ['app/**/*.tsx', 'components/**/*.tsx', 'src/**/*.tsx'],
    ignores: ['app/api/**', 'app/**/route.tsx'],
    rules: {
      'no-restricted-syntax': ['error', ...sourceSyntax, inlineProps, directServerRead, classComponent, inlineJsxLogic, forwardedRef, unlimitedInput, ...hookSyntax]
    }
  },
  {
    // .claude/rules/react/hooks.md. A later block replaces a rule's options, so sourceSyntax is repeated.
    files: ['hooks/**/*.ts'],
    rules: {
      'no-restricted-syntax': ['error', ...sourceSyntax, ...hookSyntax]
    }
  },
  {
    // .claude/rules/react/coding-style.md. File names are covered by tests/react-style.test.mjs.
    files: reactFiles,
    rules: {
      'react/self-closing-comp': 'error',
      // .claude/rules/react/patterns.md.
      'react/no-array-index-key': 'error',
      'react/jsx-no-leaked-render': ['error', { validStrategies: ['ternary', 'coerce'] }],
      // disabled, asChild and inset mirror HTML, Radix and shadcn.
      'react/boolean-prop-naming': ['error', {
        rule: '^((is|has|can|should)[A-Z]|(disabled|asChild|inset)$)',
        message: 'Name the boolean prop "{{propName}}" isX, hasX, canX or shouldX.'
      }],
      'react/destructuring-assignment': ['error', 'always'],
      'react/jsx-filename-extension': ['error', { extensions: ['.tsx'] }],
      'no-nested-ternary': 'error',
      'import/order': ['error', {
        groups: ['builtin', 'external', 'internal', 'parent', 'sibling', 'index'],
        pathGroups: [
          { pattern: 'react', group: 'builtin', position: 'before' },
          { pattern: '@/**', group: 'internal' }
        ],
        pathGroupsExcludedImportTypes: ['react']
      }],
      '@typescript-eslint/consistent-type-imports': 'error',
      'import/consistent-type-specifier-style': ['error', 'prefer-top-level']
    }
  },
  {
    // Next.js loads route files by their default export.
    files: ['app/**/*.tsx', 'components/**/*.tsx', 'src/**/*.tsx'],
    ignores: routeFiles,
    rules: { 'import/no-default-export': 'error' }
  },
  {
    // .claude/rules/web/patterns.md: server state goes through SWR and apiFetcher.
    // A later block replaces a rule's options, so webStorage is repeated.
    files: ['components/**', 'hooks/**', 'src/**', 'app/**/*.tsx'],
    rules: {
      'no-restricted-globals': ['error', ...webStorage, { name: 'fetch', message: 'Load server state with SWR and apiFetcher (lib/api/fetcher).' }]
    }
  },
  {
    // .claude/rules/web/patterns.md: shared components get data and actions through props.
    files: ['components/**'],
    rules: {
      '@typescript-eslint/no-restricted-imports': ['error', {
        patterns: [
          ...containerImports,
          { regex: '(^|/)actions' + extension + '$', allowTypeImports: true, message: 'Take the Server Action as a prop.' }
        ]
      }]
    }
  },
  {
    // Self-contained containers that save a preference themselves (.claude/rules/react/patterns.md).
    files: ['components/preferences/{LanguageSwitcher,FontScaleSwitcher}.tsx'],
    rules: { '@typescript-eslint/no-restricted-imports': ['error', { patterns: containerImports }] }
  },
  {
    // .claude/rules/typescript/patterns.md: lookups return T | null.
    files: ['lib/db/repositories/**'],
    rules: {
      'no-restricted-syntax': ['error', {
        selector: 'TSInterfaceDeclaration TSUndefinedKeyword',
        message: 'Repositories report a miss as null.'
      }]
    }
  },
  {
    // Tests may exceed size limits; the pgView builders are declarative SQL views.
    files: ['tests/**', 'lib/db/schema/quotes-orders.ts'],
    rules: { 'max-lines-per-function': 'off' }
  },
  {
    // Tests set the environment, and create schemas and triggers with raw SQL.
    files: ['tests/**'],
    rules: { 'max-lines': 'off', 'no-restricted-properties': 'off', 'no-console': 'off' }
  },
  {
    // The logger, which leaves out error messages, and CLI scripts that report progress.
    files: ['lib/log.ts', 'lib/db/seed.ts', 'lib/db/setup.ts'],
    rules: { 'no-console': 'off' }
  }
];

export default config;
