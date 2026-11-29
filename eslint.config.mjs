import firebaseRulesPlugin from '@firebase/eslint-plugin-security-rules';

export default [
  {
    ignores: [
      'dist/**/*',
      'android/**/*',
      'src/**/*',
      'node_modules/**/*',
      'public/**/*',
      'server.ts',
      '*.config.*'
    ]
  },
  firebaseRulesPlugin.configs['flat/recommended']
];
