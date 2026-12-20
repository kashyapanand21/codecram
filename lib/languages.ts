const BY_EXT: Record<string, string> = {
  ts: 'ts', mts: 'ts', cts: 'ts', tsx: 'tsx', js: 'js', mjs: 'js', cjs: 'js', jsx: 'jsx', json: 'json', jsonc: 'jsonc',
  html: 'html', htm: 'html', css: 'css', scss: 'scss', sass: 'sass', less: 'less', vue: 'vue', svelte: 'svelte', astro: 'astro',
  py: 'python', ipynb: 'json', rb: 'ruby', php: 'php', java: 'java', kt: 'kotlin', kts: 'kotlin', scala: 'scala', swift: 'swift',
  c: 'c', h: 'c', cpp: 'cpp', cc: 'cpp', cxx: 'cpp', hpp: 'cpp', cs: 'csharp', go: 'go', rs: 'rust', dart: 'dart', lua: 'lua',
  r: 'r', jl: 'julia', ex: 'elixir', exs: 'elixir', erl: 'erlang', hs: 'haskell', clj: 'clojure', zig: 'zig', sol: 'solidity',
  sh: 'bash', bash: 'bash', zsh: 'bash', ps1: 'powershell', bat: 'bat', cmd: 'bat', sql: 'sql', graphql: 'graphql', gql: 'graphql',
  proto: 'protobuf', prisma: 'prisma', tf: 'hcl', yml: 'yaml', yaml: 'yaml', toml: 'toml', ini: 'ini', xml: 'xml', svg: 'xml',
  md: 'markdown', mdx: 'mdx', diff: 'diff', patch: 'diff',
};
const BY_NAME: Record<string, string> = { dockerfile: 'dockerfile', makefile: 'makefile', gemfile: 'ruby', rakefile: 'ruby', 'cmakelists.txt': 'cmake' };

export function languageFor(path: string): string {
  const name = (path.split('/').pop() ?? '').toLowerCase();
  if (Object.hasOwn(BY_NAME, name)) return BY_NAME[name];
  const ext = name.includes('.') ? name.split('.').pop()! : '';
  return Object.hasOwn(BY_EXT, ext) ? BY_EXT[ext] : '';
}
