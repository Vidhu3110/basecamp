import { useState, useEffect, useRef, useCallback } from 'react'
import Editor, { useMonaco } from '@monaco-editor/react'
import { useTheme } from '../hooks/useTheme'
import { api } from '../utils/api'
import { useToast } from '../components/Toast'
import ReactMarkdown from 'react-markdown'
import remarkGfm from 'remark-gfm'
import {
  Plus, Trash2, Save, FileCode2, Loader2, Check, Pencil,
  X, Play, Copy, WrapText, ChevronDown, ChevronRight,
  Terminal, Minus, Map, Type, Wand2, Sparkles,
  Trophy, Code2, Layers, Database, Layout, Search, Clock, Settings
} from 'lucide-react'

const FONT_OPTIONS = [
  { id: "'JetBrains Mono',monospace",   label: 'JetBrains Mono' },
  { id: "'Fira Code',monospace",         label: 'Fira Code'      },
  { id: "'Cascadia Code',monospace",     label: 'Cascadia Code'  },
  { id: "'Comic Mono',monospace",        label: 'Comic Mono 😄'  },
]

const LANGUAGES = [
  { id: 'python',     label: 'Python',     ext: '.py'   },
  { id: 'cpp',        label: 'C++',        ext: '.cpp'  },
  { id: 'c',          label: 'C',          ext: '.c'    },
  { id: 'java',       label: 'Java',       ext: '.java' },
  { id: 'javascript', label: 'JavaScript', ext: '.js'   },
  { id: 'typescript', label: 'TypeScript', ext: '.ts'   },
  { id: 'go',         label: 'Go',         ext: '.go'   },
  { id: 'rust',       label: 'Rust',       ext: '.rs'   },
  { id: 'sql',        label: 'SQL',        ext: '.sql'  },
  { id: 'html',       label: 'HTML',       ext: '.html' },
  { id: 'css',        label: 'CSS',        ext: '.css'  },
  { id: 'markdown',   label: 'Markdown',   ext: '.md'   },
  { id: 'json',       label: 'JSON',       ext: '.json' },
  { id: 'bash',       label: 'Bash',       ext: '.sh'   },
  { id: 'plaintext',  label: 'Plain Text', ext: '.txt'  },
]

const LANG_COLORS = {
  python: '#3b82f6', cpp: '#06b6d4', c: '#0ea5e9',
  java: '#f97316', javascript: '#eab308', typescript: '#3b82f6',
  go: '#06b6d4', rust: '#f97316', sql: '#a855f7',
  html: '#ef4444', css: '#6366f1', markdown: '#10b981',
  json: '#f59e0b', bash: '#84cc16', plaintext: '#6b7280',
}

const RUNNABLE = new Set(['python', 'javascript', 'cpp', 'c', 'java', 'bash'])

const SNIPPETS = {
  python: [
    { label: 'def',    detail: 'Function definition', insert: 'def ${1:name}(${2:args}):\n\t${3:pass}' },
    { label: 'class',  detail: 'Class definition',    insert: 'class ${1:Name}:\n\tdef __init__(self):\n\t\t${2:pass}' },
    { label: 'for',    detail: 'For loop',            insert: 'for ${1:i} in ${2:range(10)}:\n\t${3:pass}' },
    { label: 'while',  detail: 'While loop',          insert: 'while ${1:condition}:\n\t${2:pass}' },
    { label: 'if',     detail: 'If statement',        insert: 'if ${1:condition}:\n\t${2:pass}' },
    { label: 'try',    detail: 'Try/except',          insert: 'try:\n\t${1:pass}\nexcept ${2:Exception} as e:\n\t${3:print(e)}' },
    { label: 'main',   detail: 'Main guard',          insert: 'if __name__ == "__main__":\n\t${1:main()}' },
    { label: 'lc',     detail: 'List comprehension',  insert: '[${1:x} for ${2:x} in ${3:iterable}]' },
    { label: 'dc',     detail: 'Dict comprehension',  insert: '{${1:k}: ${2:v} for ${3:k}, ${4:v} in ${5:items}}' },
    { label: 'print',  detail: 'print()',             insert: 'print(${1})' },
    { label: 'import', detail: 'Import module',       insert: 'import ${1:module}' },
    { label: 'from',   detail: 'From import',         insert: 'from ${1:module} import ${2:name}' },
  ],
  cpp: [
    { label: 'main',     detail: 'Main with bits/stdc++', insert: '#include <bits/stdc++.h>\nusing namespace std;\n\nint main() {\n\t${1:// code}\n\treturn 0;\n}' },
    { label: '#include', detail: 'Include header',        insert: '#include <${1:iostream}>' },
    { label: 'cout',     detail: 'Print to stdout',       insert: 'cout << ${1:"Hello"} << endl;' },
    { label: 'cin',      detail: 'Read from stdin',       insert: 'cin >> ${1:var};' },
    { label: 'for',      detail: 'For loop',              insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'while',    detail: 'While loop',            insert: 'while (${1:condition}) {\n\t${2}\n}' },
    { label: 'vector',   detail: 'Vector',                insert: 'vector<${1:int}> ${2:v};' },
    { label: 'map',      detail: 'Map',                   insert: 'map<${1:string}, ${2:int}> ${3:m};' },
    { label: 'sort',     detail: 'Sort',                  insert: 'sort(${1:v}.begin(), ${1:v}.end());' },
    { label: 'class',    detail: 'Class',                 insert: 'class ${1:Name} {\npublic:\n\t${2}\n};' },
    { label: 'struct',   detail: 'Struct',                insert: 'struct ${1:Name} {\n\t${2}\n};' },
  ],
  javascript: [
    { label: 'fn',      detail: 'Function',          insert: 'function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'arrow',   detail: 'Arrow function',    insert: 'const ${1:name} = (${2:args}) => {\n\t${3}\n}' },
    { label: 'async',   detail: 'Async function',    insert: 'async function ${1:name}(${2:args}) {\n\t${3}\n}' },
    { label: 'log',     detail: 'console.log',       insert: 'console.log(${1})' },
    { label: 'class',   detail: 'Class',             insert: 'class ${1:Name} {\n\tconstructor(${2}) {\n\t\t${3}\n\t}\n}' },
    { label: 'for',     detail: 'For loop',          insert: 'for (let ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'forof',   detail: 'For...of',          insert: 'for (const ${1:item} of ${2:items}) {\n\t${3}\n}' },
    { label: 'map',     detail: 'Array.map',         insert: '${1:arr}.map(${2:item} => ${3})' },
    { label: 'filter',  detail: 'Array.filter',      insert: '${1:arr}.filter(${2:item} => ${3})' },
    { label: 'promise', detail: 'New Promise',       insert: 'new Promise((resolve, reject) => {\n\t${1}\n})' },
  ],
  java: [
    { label: 'main',    detail: 'Main method',        insert: 'public static void main(String[] args) {\n\t${1}\n}' },
    { label: 'class',   detail: 'Class',              insert: 'public class ${1:Name} {\n\t${2}\n}' },
    { label: 'sout',    detail: 'System.out.println', insert: 'System.out.println(${1});' },
    { label: 'for',     detail: 'For loop',           insert: 'for (int ${1:i} = 0; ${1:i} < ${2:n}; ${1:i}++) {\n\t${3}\n}' },
    { label: 'foreach', detail: 'Enhanced for',       insert: 'for (${1:Type} ${2:item} : ${3:list}) {\n\t${4}\n}' },
    { label: 'list',    detail: 'ArrayList',          insert: 'List<${1:String}> ${2:list} = new ArrayList<>();' },
    { label: 'map',     detail: 'HashMap',            insert: 'Map<${1:String}, ${2:Integer}> ${3:map} = new HashMap<>();' },
  ],
}

const TEMPLATE_SNIPPETS = {
  cpp: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based traversal of a graph",
      code: `void bfs(int start, const vector<vector<int>>& adj) {\n    vector<bool> visited(adj.size(), false);\n    queue<int> q;\n    visited[start] = true;\n    q.push(start);\n    while (!q.empty()) {\n        int u = q.front(); q.pop();\n        // Process node u\n        for (int v : adj[u]) {\n            if (!visited[v]) {\n                visited[v] = true;\n                q.push(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive traversal of a graph",
      code: `void dfs(int u, const vector<vector<int>>& adj, vector<bool>& visited) {\n    visited[u] = true;\n    // Process node u\n    for (int v : adj[u]) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "Dijkstra's Algorithm",
      desc: "Shortest path in weighted graph",
      code: `vector<int> dijkstra(int start, const vector<vector<pair<int, int>>>& adj) {\n    int n = adj.size();\n    vector<int> dist(n, 1e9);\n    priority_queue<pair<int, int>, vector<pair<int, int>>, greater<pair<int, int>>> pq;\n    dist[start] = 0;\n    pq.push({0, start});\n    while (!pq.empty()) {\n        auto [d, u] = pq.top(); pq.pop();\n        if (d > dist[u]) continue;\n        for (auto [v, w] : adj[u]) {\n            if (dist[u] + w < dist[v]) {\n                dist[v] = dist[u] + w;\n                pq.push({dist[v], v});\n            }\n        }\n    }\n    return dist;\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `struct DSU {\n    vector<int> parent, rank;\n    DSU(int n) {\n        parent.resize(n);\n        iota(parent.begin(), parent.end(), 0);\n        rank.assign(n, 0);\n    }\n    int find(int i) {\n        if (parent[i] == i) return i;\n        return parent[i] = find(parent[i]);\n    }\n    bool unite(int i, int j) {\n        int root_i = find(i);\n        int root_j = find(j);\n        if (root_i != root_j) {\n            if (rank[root_i] < rank[root_j]) swap(root_i, root_j);\n            parent[root_j] = root_i;\n            if (rank[root_i] == rank[root_j]) rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n};`
    },
    {
      name: "Segment Tree",
      desc: "Range sum query & Point update",
      code: `struct SegmentTree {\n    int n;\n    vector<int> tree;\n    SegmentTree(int n) : n(n), tree(4 * n, 0) {}\n    void update(int node, int start, int end, int idx, int val) {\n        if (start == end) {\n            tree[node] = val;\n            return;\n        }\n        int mid = (start + end) / 2;\n        if (idx <= mid) update(2 * node, start, mid, idx, val);\n        else update(2 * node + 1, mid + 1, end, idx, val);\n        tree[node] = tree[2 * node] + tree[2 * node + 1];\n    }\n    int query(int node, int start, int end, int l, int r) {\n        if (r < start || end < l) return 0;\n        if (l <= start && end <= r) return tree[node];\n        int mid = (start + end) / 2;\n        return query(2 * node, start, mid, l, r) + query(2 * node + 1, mid + 1, end, l, r);\n    }\n};`
    },
    {
      name: "Trie (Prefix Tree)",
      desc: "String search structure",
      code: `struct TrieNode {\n    TrieNode* children[26] = {};\n    bool is_end = false;\n};\nclass Trie {\n    TrieNode* root;\npublic:\n    Trie() { root = new TrieNode(); }\n    void insert(string word) {\n        TrieNode* curr = root;\n        for (char c : word) {\n            if (!curr->children[c - 'a']) curr->children[c - 'a'] = new TrieNode();\n            curr = curr->children[c - 'a'];\n        }\n        curr->is_end = true;\n    }\n    bool search(string word) {\n        TrieNode* curr = root;\n        for (char c : word) {\n            if (!curr->children[c - 'a']) return false;\n            curr = curr->children[c - 'a'];\n        }\n        return curr->is_end;\n    }\n};`
    }
  ],
  python: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `from collections import deque\n\ndef bfs(start, adj):\n    visited = [False] * len(adj)\n    q = deque([start])\n    visited[start] = True\n    while q:\n        u = q.popleft()\n        # Process node u\n        for v in adj[u]:\n            if not visited[v]:\n                visited[v] = True\n                q.append(v)`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `def dfs(u, adj, visited):\n    visited[u] = True\n    # Process node u\n    for v in adj[u]:\n        if not visited[v]:\n            dfs(v, adj, visited)`
    },
    {
      name: "Dijkstra's Algorithm",
      desc: "Shortest path in weighted graph",
      code: `import heapq\n\ndef dijkstra(start, adj):\n    n = len(adj)\n    dist = [float('inf')] * n\n    dist[start] = 0\n    pq = [(0, start)]\n    while pq:\n        d, u = heapq.heappop(pq)\n        if d > dist[u]:\n            continue\n        for v, w in adj[u]:\n            if dist[u] + w < dist[v]:\n                dist[v] = dist[u] + w\n                heapq.heappush(pq, (dist[v], v))\n    return dist`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU:\n    def __init__(self, n):\n        self.parent = list(range(n))\n        self.rank = [0] * n\n\n    def find(self, i):\n        if self.parent[i] == i:\n            return i\n        self.parent[i] = self.find(self.parent[i])\n        return self.parent[i]\n\n    def union(self, i, j):\n        root_i = self.find(i)\n        root_j = self.find(j)\n        if root_i != root_j:\n            if self.rank[root_i] < self.rank[root_j]:\n                root_i, root_j = root_j, root_i\n            self.parent[root_j] = root_i\n            if self.rank[root_i] == self.rank[root_j]:\n                self.rank[root_i] += 1\n            return True\n        return False`
    },
    {
      name: "Segment Tree",
      desc: "Range sum query & Point update",
      code: `class SegmentTree:\n    def __init__(self, n):\n        self.n = n\n        self.tree = [0] * (4 * n)\n\n    def update(self, node, start, end, idx, val):\n        if start == end:\n            self.tree[node] = val\n            return\n        mid = (start + end) // 2\n        if idx <= mid:\n            self.update(2 * node, start, mid, idx, val)\n        else:\n            self.update(2 * node + 1, mid + 1, end, idx, val)\n        self.tree[node] = self.tree[2 * node] + self.tree[2 * node + 1]\n\n    def query(self, node, start, end, l, r):\n        if r < start or end < l:\n            return 0\n        if l <= start and end <= r:\n            return self.tree[node]\n        mid = (start + end) // 2\n        return self.query(2 * node, start, mid, l, r) + self.query(2 * node + 1, mid + 1, end, l, r)`
    },
    {
      name: "Trie (Prefix Tree)",
      desc: "String search structure",
      code: `class TrieNode:\n    def __init__(self):\n        self.children = {}\n        self.is_end = False\n\nclass Trie:\n    def __init__(self):\n        self.root = TrieNode()\n\n    def insert(self, word: str):\n        curr = self.root\n        for c in word:\n            if c not in curr.children:\n                curr.children[c] = TrieNode()\n            curr = curr.children[c]\n        curr.is_end = True\n\n    def search(self, word: str) -> bool:\n        curr = self.root\n        for c in word:\n            if c not in curr.children:\n                return False\n            curr = curr.children[c]\n        return curr.is_end`
    }
  ],
  javascript: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `function bfs(start, adj) {\n    const visited = Array(adj.length).fill(false);\n    const queue = [start];\n    visited[start] = true;\n    while (queue.length > 0) {\n        const u = queue.shift();\n        // Process node u\n        for (const v of adj[u]) {\n            if (!visited[v]) {\n                visited[v] = true;\n                queue.push(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `function dfs(u, adj, visited) {\n    visited[u] = true;\n    // Process node u\n    for (const v of adj[u]) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU {\n    constructor(n) {\n        this.parent = Array.from({length: n}, (_, i) => i);\n        this.rank = Array(n).fill(0);\n    }\n    find(i) {\n        if (this.parent[i] === i) return i;\n        return this.parent[i] = this.find(this.parent[i]);\n    }\n    union(i, j) {\n        let root_i = this.find(i);\n        let root_j = this.find(j);\n        if (root_i !== root_j) {\n            if (this.rank[root_i] < this.rank[root_j]) {\n                [root_i, root_j] = [root_j, root_i];\n            }\n            this.parent[root_j] = root_i;\n            if (this.rank[root_i] === this.rank[root_j]) this.rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n}`
    }
  ],
  java: [
    {
      name: "BFS (Breadth-First Search)",
      desc: "Queue-based graph traversal",
      code: `void bfs(int start, List<List<Integer>> adj) {\n    boolean[] visited = new boolean[adj.size()];\n    Queue<Integer> q = new LinkedList<>();\n    visited[start] = true;\n    q.add(start);\n    while (!q.isEmpty()) {\n        int u = q.poll();\n        // Process node u\n        for (int v : adj.get(u)) {\n            if (!visited[v]) {\n                visited[v] = true;\n                q.add(v);\n            }\n        }\n    }\n}`
    },
    {
      name: "DFS (Depth-First Search)",
      desc: "Recursive graph traversal",
      code: `void dfs(int u, List<List<Integer>> adj, boolean[] visited) {\n    visited[u] = true;\n    // Process node u\n    for (int v : adj.get(u)) {\n        if (!visited[v]) {\n            dfs(v, adj, visited);\n        }\n    }\n}`
    },
    {
      name: "DSU (Disjoint Set Union)",
      desc: "Union-Find structure with path compression & rank",
      code: `class DSU {\n    int[] parent, rank;\n    public DSU(int n) {\n        parent = new int[n];\n        for (int i = 0; i < n; i++) parent[i] = i;\n        rank = new int[n];\n    }\n    public int find(int i) {\n        if (parent[i] == i) return i;\n        return parent[i] = find(parent[i]);\n    }\n    public boolean union(int i, int j) {\n        int root_i = find(i);\n        int root_j = find(j);\n        if (root_i != root_j) {\n            if (rank[root_i] < rank[root_j]) {\n                int temp = root_i; root_i = root_j; root_j = temp;\n            }\n            parent[root_j] = root_i;\n            if (rank[root_i] == rank[root_j]) rank[root_i]++;\n            return true;\n        }\n        return false;\n    }\n}`
    }
  ]
}

const langColor = id => LANG_COLORS[id] || '#6b7280'
const langLabel = id => LANGUAGES.find(l => l.id === id)?.label || id
const langExt   = id => LANGUAGES.find(l => l.id === id)?.ext   || ''

const getCategoryMeta = (categoryName) => {
  const name = (categoryName || 'General').toLowerCase().trim()
  
  if (name.includes('leet') || name.includes('lc') || name.includes('interview') || name.includes('solve')) {
    return { icon: Trophy, color: '#f59e0b', bg: 'rgba(245, 158, 11, 0.08)' }
  }
  if (name.includes('algo') || name.includes('recursion') || name.includes('sort') || name.includes('search') || name.includes('math') || name.includes('tree') || name.includes('graph') || name.includes('scheduler')) {
    return { icon: Code2, color: '#a855f7', bg: 'rgba(168, 85, 247, 0.08)' }
  }
  if (name.includes('struct') || name.includes('list') || name.includes('array') || name.includes('stack') || name.includes('queue') || name.includes('map') || name.includes('set')) {
    return { icon: Layers, color: '#3b82f6', bg: 'rgba(59, 130, 246, 0.08)' }
  }
  if (name.includes('back') || name.includes('api') || name.includes('db') || name.includes('sql') || name.includes('server') || name.includes('concurrency') || name.includes('thread')) {
    return { icon: Database, color: '#10b981', bg: 'rgba(16, 185, 129, 0.08)' }
  }
  if (name.includes('front') || name.includes('ui') || name.includes('css') || name.includes('react') || name.includes('web') || name.includes('style') || name.includes('html')) {
    return { icon: Layout, color: '#ec4899', bg: 'rgba(236, 72, 153, 0.08)' }
  }
  
  return { icon: FileCode2, color: '#8b5cf6', bg: 'rgba(139, 92, 246, 0.08)' }
}

function computeLineDiff(oldCode, newCode) {
  const oldLines = (oldCode || '').split('\n')
  const newLines = (newCode || '').split('\n')
  
  let dp = Array(oldLines.length + 1).fill(null).map(() => Array(newLines.length + 1).fill(0))
  for (let i = 1; i <= oldLines.length; i++) {
    for (let j = 1; j <= newLines.length; j++) {
      if (oldLines[i - 1] === newLines[j - 1]) {
        dp[i][j] = dp[i - 1][j - 1] + 1
      } else {
        dp[i][j] = Math.max(dp[i - 1][j], dp[i][j - 1])
      }
    }
  }
  
  let i = oldLines.length
  let j = newLines.length
  let diff = []
  
  while (i > 0 || j > 0) {
    if (i > 0 && j > 0 && oldLines[i - 1] === newLines[j - 1]) {
      diff.unshift({ type: 'normal', text: oldLines[i - 1] })
      i--
      j--
    } else if (j > 0 && (i === 0 || dp[i][j - 1] >= dp[i - 1][j])) {
      diff.unshift({ type: 'added', text: newLines[j - 1] })
      j--
    } else {
      diff.unshift({ type: 'removed', text: oldLines[i - 1] })
      i--
    }
  }
  
  return diff
}

function formatRelativeTime(dateString) {
  if (!dateString) return ''
  try {
    let utcDateString = dateString
    if (typeof dateString === 'string' && !dateString.includes('Z') && !dateString.includes('+')) {
      utcDateString = dateString.replace(' ', 'T') + 'Z'
    }
    const date = new Date(utcDateString)
    const now = new Date()
    const diffMs = now - date
    const diffSec = Math.floor(diffMs / 1000)
    const diffMin = Math.floor(diffSec / 60)
    const diffHour = Math.floor(diffMin / 60)
    const diffDay = Math.floor(diffHour / 24)

    if (diffSec < 60) return 'Just now'
    if (diffMin < 60) return `${diffMin}m`
    if (diffHour < 24) return `${diffHour}h`
    if (diffDay === 1) return 'Yesterday'
    if (diffDay < 7) return `${diffDay}d`
    return date.toLocaleDateString('en-IN', { day: 'numeric', month: 'short' })
  } catch {
    return ''
  }
}

// ── New File Modal ────────────────────────────────────────────────────────────
function NewFileModal({ onClose, onCreate }) {
  const [name, setName]         = useState('')
  const [language, setLanguage] = useState('python')

  function handleSubmit(e) {
    e.preventDefault()
    if (!name.trim()) return
    const ext       = langExt(language)
    const finalName = name.trim().endsWith(ext) ? name.trim() : name.trim() + ext
    onCreate(finalName, language)
  }

  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
         onClick={onClose}>
      <div className="rounded-2xl p-6 w-full max-w-md shadow-2xl"
           style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
           onClick={e => e.stopPropagation()}>
        <div className="flex items-center gap-3 mb-5">
          <div className="w-9 h-9 rounded-xl flex items-center justify-center"
               style={{ background: 'var(--accent)', boxShadow: '0 2px 14px var(--accent-glow)' }}>
            <FileCode2 size={18} color="#fff" />
          </div>
          <h2 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '1.05rem' }}>New File</h2>
        </div>
        <form onSubmit={handleSubmit} className="flex flex-col gap-5">
          <div>
            <label style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: '7px' }}>
              File Name
            </label>
            <input autoFocus value={name} onChange={e => setName(e.target.value)}
              placeholder="e.g. solution"
              className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)' }} />
            <span style={{ color: 'var(--text-muted)', fontSize: '0.7rem', marginTop: '5px', display: 'block' }}>
              Extension is added automatically
            </span>
          </div>
          <div>
            <label style={{ color: 'var(--text-muted)', fontSize: '0.72rem', fontWeight: 700,
              textTransform: 'uppercase', letterSpacing: '0.07em', display: 'block', marginBottom: '7px' }}>
              Language
            </label>
            <div className="grid grid-cols-5 gap-1.5">
              {LANGUAGES.map(l => (
                <button type="button" key={l.id} onClick={() => setLanguage(l.id)}
                  className="flex flex-col items-center gap-1 px-1 py-2 rounded-xl text-xs font-medium transition-all"
                  style={{
                    background:  language === l.id ? langColor(l.id) + '20' : 'var(--glass)',
                    border:      language === l.id ? `1.5px solid ${langColor(l.id)}` : '1.5px solid var(--glass-border)',
                    color:       language === l.id ? langColor(l.id) : 'var(--text-muted)',
                  }}>
                  <span style={{ width: 8, height: 8, borderRadius: '50%', background: langColor(l.id) }} />
                  {l.label}
                </button>
              ))}
            </div>
          </div>
          <div className="flex gap-2 justify-end pt-1">
            <button type="button" onClick={onClose}
              className="px-4 py-2 rounded-xl text-sm transition-opacity hover:opacity-70"
              style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
              Cancel
            </button>
            <button type="submit"
              className="px-5 py-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
              style={{ background: 'var(--accent)', color: '#fff', boxShadow: '0 2px 12px var(--accent-glow)' }}>
              Create File
            </button>
          </div>
        </form>
      </div>
    </div>
  )
}

// ── Rename Modal ──────────────────────────────────────────────────────────────
function RenameModal({ file, onClose, onRename }) {
  const [name, setName] = useState(file.name)
  return (
    <div className="fixed inset-0 z-[1100] flex items-center justify-center"
         style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
         onClick={onClose}>
      <div className="rounded-2xl p-6 w-full max-w-xs shadow-2xl"
           style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
           onClick={e => e.stopPropagation()}>
        <h2 style={{ color: 'var(--text)', fontWeight: 700, fontSize: '1rem', marginBottom: '1rem' }}>Rename File</h2>
        <form onSubmit={e => { e.preventDefault(); name.trim() && onRename(name.trim()) }} className="flex flex-col gap-4">
          <input autoFocus value={name} onChange={e => setName(e.target.value)}
            className="w-full rounded-xl px-3 py-2.5 text-sm outline-none"
            style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)' }} />
          <div className="flex gap-2 justify-end">
            <button type="button" onClick={onClose} className="px-4 py-2 rounded-xl text-sm"
              style={{ background: 'var(--glass)', color: 'var(--text-muted)' }}>Cancel</button>
            <button type="submit" className="px-4 py-2 rounded-xl text-sm font-semibold"
              style={{ background: 'var(--accent)', color: '#fff' }}>Rename</button>
          </div>
        </form>
      </div>
    </div>
  )
}

// File explorer sidebar has been removed in favor of the dynamic Code Library catalog page dashboard.

// ── Tab Bar ───────────────────────────────────────────────────────────────────
function TabBar({ openTabs, activeId, files, dirtyFiles, onSwitch, onClose }) {
  return (
    <div className="flex items-end overflow-x-auto"
         style={{ borderBottom: '1px solid var(--glass-border)', background: 'var(--glass)', flexShrink: 0, scrollbarWidth: 'none', minHeight: '36px' }}>
      
      {/* Permanent Library Tab */}
      <div key="library-tab" className="flex items-center gap-1.5 px-3.5 cursor-pointer group transition-all"
        onClick={() => onSwitch(null)}
        style={{
          height: '36px', flexShrink: 0,
          borderRight:  '1px solid var(--glass-border)',
          borderBottom: activeId === null ? '2px solid var(--accent)' : '2px solid transparent',
          background:   activeId === null ? 'var(--surface)' : 'transparent',
          color:        activeId === null ? 'var(--text)' : 'var(--text-muted)',
        }}>
        <Code2 size={13} style={{ color: activeId === null ? 'var(--accent)' : 'var(--text-muted)' }} />
        <span style={{ fontSize: '0.8rem', fontWeight: activeId === null ? 700 : 500, whiteSpace: 'nowrap' }}>Code Library</span>
      </div>

      {openTabs.map(id => {
        const file = files.find(f => f.id === id)
        if (!file) return null
        const isActive = id === activeId
        const isDirty  = dirtyFiles.has(id)
        return (
          <div key={id} className="flex items-center gap-1.5 px-3 cursor-pointer group transition-all"
            onClick={() => onSwitch(id)}
            style={{
              height: '36px', flexShrink: 0,
              borderRight:  '1px solid var(--glass-border)',
              borderBottom: isActive ? `2px solid ${langColor(file.language)}` : '2px solid transparent',
              background:   isActive ? 'var(--surface)' : 'transparent',
              color:        isActive ? 'var(--text)' : 'var(--text-muted)',
            }}>
            <span style={{ width: 6, height: 6, borderRadius: '50%', background: langColor(file.language), flexShrink: 0 }} />
            <span style={{ fontSize: '0.8rem', fontWeight: isActive ? 600 : 400, whiteSpace: 'nowrap' }}>{file.name}</span>
            {isDirty && <span style={{ width: 5, height: 5, borderRadius: '50%', background: 'var(--accent)', flexShrink: 0 }} />}
            <button onClick={e => { e.stopPropagation(); onClose(id) }}
              className="opacity-0 group-hover:opacity-60 hover:!opacity-100 transition-opacity rounded p-0.5 ml-0.5"
              style={{ color: 'var(--text-muted)' }}><X size={11} /></button>
          </div>
        )
      })}
    </div>
  )
}

// ── Output Panel ──────────────────────────────────────────────────────────────
function OutputPanel({ output, running, onClose, stdin, setStdin }) {
  const scrollRef = useRef(null)
  useEffect(() => { if (scrollRef.current) scrollRef.current.scrollTop = scrollRef.current.scrollHeight }, [output])
  return (
    <div style={{ height: '240px', flexShrink: 0, borderTop: '1px solid rgba(255,255,255,0.07)', display: 'flex', flexDirection: 'column', background: '#0d1117' }}>
      <div className="flex items-center justify-between px-4"
           style={{ height: '32px', borderBottom: '1px solid rgba(255,255,255,0.06)', flexShrink: 0 }}>
        <div className="flex items-center gap-2">
          <Terminal size={12} style={{ color: '#58a6ff' }} />
          <span style={{ color: '#8b949e', fontSize: '0.7rem', fontWeight: 700, textTransform: 'uppercase', letterSpacing: '0.08em' }}>Code Execution Console</span>
          {running && <Loader2 size={11} className="animate-spin" style={{ color: '#58a6ff' }} />}
        </div>
        <button onClick={onClose} className="transition-opacity opacity-40 hover:opacity-80" style={{ color: '#8b949e', background: 'none', border: '0', cursor: 'pointer' }}>
          <X size={13} />
        </button>
      </div>
      
      {/* Content Area with Split Column */}
      <div style={{ display: 'flex', flex: 1, minHeight: 0 }}>
        {/* Custom Input (Stdin) Section */}
        <div style={{ width: '30%', borderRight: '1px solid rgba(255,255,255,0.06)', display: 'flex', flexDirection: 'column', padding: '12px' }}>
          <div style={{ color: '#8b949e', fontSize: '0.68rem', fontWeight: 600, marginBottom: '6px' }}>
            Custom Input (stdin)
          </div>
          <textarea
            value={stdin}
            onChange={e => setStdin(e.target.value)}
            placeholder="Type custom inputs here..."
            style={{
              flex: 1,
              background: 'rgba(255,255,255,0.02)',
              border: '1px solid rgba(255,255,255,0.1)',
              borderRadius: '8px',
              color: '#e6edf3',
              fontFamily: 'monospace',
              fontSize: '0.75rem',
              padding: '8px',
              outline: 'none',
              resize: 'none',
            }}
          />
        </div>
        
        {/* Output Section */}
        <div style={{ flex: 1, display: 'flex', flexDirection: 'column' }}>
          <div ref={scrollRef} className="flex-1 overflow-y-auto px-4 py-3"
               style={{ fontFamily: "'JetBrains Mono','Fira Code',Menlo,monospace", fontSize: '0.8rem', lineHeight: 1.65, scrollbarWidth: 'thin', scrollbarColor: '#30363d #0d1117' }}>
            {running && !output?.lines?.length && <span style={{ color: '#58a6ff' }}>Running...</span>}
            {output?.lines?.map((line, i) => (
              <div key={i} style={{ color: line.type === 'stderr' ? '#f85149' : line.type === 'success' ? '#3fb950' : '#e6edf3', whiteSpace: 'pre-wrap', wordBreak: 'break-all' }}>
                {line.text || '\u00A0'}
              </div>
            ))}
            {output?.returncode !== undefined && !running && (
              <div style={{ color: output.returncode === 0 ? '#3fb950' : '#f85149', marginTop: '10px', fontSize: '0.68rem', opacity: 0.6 }}>
                Process exited with code {output.returncode}
              </div>
            )}
          </div>
        </div>
      </div>
    </div>
  )
}

// ── Main Page ─────────────────────────────────────────────────────────────────
const DARK_THEME = {
  base: 'vs-dark', inherit: true,
  rules: [
    { token: '',             foreground: 'cdd6f4' },
    { token: 'comment',      foreground: '6272a4', fontStyle: 'italic' },
    { token: 'keyword',      foreground: 'cba6f7', fontStyle: 'bold' },
    { token: 'string',       foreground: 'a6e3a1' },
    { token: 'number',       foreground: 'fab387' },
    { token: 'type',         foreground: '89dceb' },
    { token: 'variable',     foreground: 'cdd6f4' },
    { token: 'function',     foreground: '89b4fa' },
    { token: 'operator',     foreground: '89dceb' },
    { token: 'class',        foreground: 'f38ba8' },
    { token: 'delimiter',    foreground: '94e2d5' },
    { token: 'tag',          foreground: 'f38ba8' },
    { token: 'attribute.name', foreground: 'fab387' },
    { token: 'attribute.value', foreground: 'a6e3a1' },
  ],
  colors: {
    'editor.background':            '#1e1e2e',
    'editor.foreground':            '#cdd6f4',
    'editor.lineHighlightBackground': '#2a2a3d',
    'editor.selectionBackground':   '#45475a',
    'editor.inactiveSelectionBackground': '#313244',
    'editorLineNumber.foreground':  '#585b70',
    'editorLineNumber.activeForeground': '#cba6f7',
    'editorCursor.foreground':      '#cba6f7',
    'editorIndentGuide.background': '#313244',
    'editorIndentGuide.activeBackground': '#585b70',
    'editorWidget.background':      '#181825',
    'editorWidget.border':          '#313244',
    'editorSuggestWidget.background': '#181825',
    'editorSuggestWidget.border':   '#313244',
    'editorSuggestWidget.selectedBackground': '#313244',
    'scrollbarSlider.background':   '#45475a55',
    'scrollbarSlider.hoverBackground': '#585b70',
    'scrollbar.shadow':             '#00000000',
  },
}

export default function CodeEditorPage() {
  const toast       = useToast()
  const { theme }   = useTheme() || {}
  const monaco      = useMonaco()
  const monacoTheme = theme === 'light' ? 'light' : 'catppuccin-mocha'

  const [files,        setFiles]        = useState([])
  const [openTabs,     setOpenTabs]     = useState([])
  const [activeId,     setActiveId]     = useState(null)
  const [fileContents, setFileContents] = useState({})
  const [dirtyFiles,   setDirtyFiles]   = useState(new Set())
  const [loading,      setLoading]      = useState(true)
  const [saving,       setSaving]       = useState(false)
  const [saved,        setSaved]        = useState(false)
  const [showNewModal, setShowNewModal] = useState(false)
  const [renameFile,   setRenameFile]   = useState(null)
  const [fontSize,     setFontSize]     = useState(14)
  const [fontFamily,   setFontFamily]   = useState(FONT_OPTIONS[0].id)
  const [wordWrap,     setWordWrap]     = useState(false)
  const [minimap,      setMinimap]      = useState(false)
  const [running,      setRunning]      = useState(false)
  const [output,       setOutput]       = useState(null)
  const [showOutput,   setShowOutput]   = useState(false)
  const [copied,       setCopied]       = useState(false)
  const [cursorPos,    setCursorPos]    = useState({ line: 1, col: 1 })
  const [showFontPicker, setShowFontPicker] = useState(false)
  const [showSettings,   setShowSettings]   = useState(false)
  const [aiCompleting,   setAiCompleting]   = useState(false)
  const [aiPromptOpen,   setAiPromptOpen]   = useState(false)  // show prompt input
  const [aiPromptText,   setAiPromptText]   = useState('')
  const [aiPlan,         setAiPlan]         = useState(null)   // { plan, code }
  const [catalogSearch,  setCatalogSearch]  = useState('')
  const [organizing,     setOrganizing]     = useState(false)

  async function aiOrganizeLibrary() {
    if (files.length === 0) return
    setOrganizing(true)
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      const r = await api.post('/code/auto-organize', { provider, model })
      if (r.ok) {
        const data = await r.json()
        setFiles(data)
        toast.success('Library successfully organized by AI!')
      } else {
        const err = await r.json()
        toast.error(err.detail || 'AI failed to organize library')
      }
    } catch (err) {
      toast.error('AI failed to organize library')
    } finally {
      setOrganizing(false)
    }
  }

  const saveTimerRef  = useRef({})
  const editorRef     = useRef(null)
  const activeFile    = files.find(f => f.id === activeId)
  const activeContent = fileContents[activeId] ?? ''

  // State for new features
  const [stdin, setStdin] = useState('')
  const [syncingLeetcode, setSyncingLeetcode] = useState(false)
  const [complexityText, setComplexityText] = useState('')
  const [explainingComplexity, setExplainingComplexity] = useState(false)
  const [showComplexity, setShowComplexity] = useState(false)
  const [showSnippets, setShowSnippets] = useState(false)

  async function syncLeetcodeFiles() {
    setSyncingLeetcode(true)
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      const r = await api.post('/code/sync-leetcode', { provider, model })
      if (r.ok) {
        const data = await r.json()
        setFiles(data)
        toast.success('LeetCode problems successfully synchronized and categorized!')
      } else {
        const err = await r.json()
        toast.error(err.detail || 'Failed to sync LeetCode problems')
      }
    } catch (err) {
      toast.error('Failed to sync LeetCode problems')
    } finally {
      setSyncingLeetcode(false)
    }
  }

  async function explainComplexity() {
    if (!activeFile) return
    setExplainingComplexity(true)
    setShowComplexity(true)
    setShowSnippets(false)
    setComplexityText('')
    try {
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined
      
      const systemPrompt = "You are an expert code complexity analyzer. Analyze the user's code and calculate the exact Time Complexity and Space Complexity in Big-O notation. Explain why in clear bullet points. Suggest optimization techniques if possible. Respond using clear, professional markdown. Avoid redundant text.";
      const userPrompt = `Language: ${langLabel(activeFile.language)}\nCode:\n\`\`\`${activeFile.language}\n${activeContent}\n\`\`\``;
      
      const r = await api.post('/ai/chat', {
        system: systemPrompt,
        messages: [{ role: 'user', content: userPrompt }],
        max_tokens: 2048,
        provider,
        model
      })
      if (r.ok) {
        const data = await r.json()
        setComplexityText(data.content || 'No explanation returned.')
      } else {
        const err = await r.json()
        setComplexityText(`Error: ${err.detail || 'Failed to explain complexity.'}`)
      }
    } catch (err) {
      setComplexityText(`Error: ${err.message || 'Failed to communicate with AI.'}`)
    } finally {
      setExplainingComplexity(false)
    }
  }

  const insertSnippetText = (codeText) => {
    if (!editorRef.current) {
      toast.error("Monaco editor is not ready");
      return;
    }
    const editor = editorRef.current;
    const selection = editor.getSelection();
    const range = {
      startLineNumber: selection.startLineNumber,
      startColumn: selection.startColumn,
      endLineNumber: selection.endLineNumber,
      endColumn: selection.endColumn
    };
    const op = {
      range: range,
      text: codeText,
      forceMoveMarkers: true
    };
    editor.executeEdits("snippet-insert", [op]);
    editor.focus();
    toast.success("Snippet inserted!");
  };

  // Register custom theme
  useEffect(() => {
    if (!monaco) return
    monaco.editor.defineTheme('catppuccin-mocha', DARK_THEME)
    if (theme !== 'light') monaco.editor.setTheme('catppuccin-mocha')
  }, [monaco, theme])

  // Register snippets
  useEffect(() => {
    if (!monaco) return
    const disposables = []
    Object.entries(SNIPPETS).forEach(([lang, snippets]) => {
      const d = monaco.languages.registerCompletionItemProvider(lang, {
        provideCompletionItems: (model, position) => {
          const word  = model.getWordUntilPosition(position)
          const range = { startLineNumber: position.lineNumber, endLineNumber: position.lineNumber, startColumn: word.startColumn, endColumn: word.endColumn }
          return { suggestions: snippets.map(s => ({ label: s.label, kind: monaco.languages.CompletionItemKind.Snippet, detail: s.detail, insertText: s.insert, insertTextRules: monaco.languages.CompletionItemInsertTextRule.InsertAsSnippet, range })) }
        }
      })
      disposables.push(d)
    })
    return () => disposables.forEach(d => d.dispose())
  }, [monaco])

  // Load files
  useEffect(() => {
    api.get('/code/files')
      .then(r => r.json())
      .then(data => { setFiles(Array.isArray(data) ? data : []); setLoading(false) })
      .catch(() => setLoading(false))
  }, [])

  function openFile(id) {
    if (fileContents[id] !== undefined) {
      setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
      setActiveId(id)
      return
    }
    api.get(`/code/files/${id}`)
      .then(r => r.json())
      .then(data => {
        setFileContents(prev => ({ ...prev, [id]: data.content || '' }))
        setOpenTabs(prev => prev.includes(id) ? prev : [...prev, id])
        setActiveId(id)
      })
  }

  function closeTab(id) {
    setOpenTabs(prev => {
      const next = prev.filter(t => t !== id)
      if (activeId === id) {
        const idx = prev.indexOf(id)
        setActiveId(next[Math.min(idx, next.length - 1)] ?? null)
      }
      return next
    })
    setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n })
  }

  function handleEditorChange(value) {
    setFileContents(prev => ({ ...prev, [activeId]: value }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    setSaved(false)
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, value), 2000)
  }

  const saveFile = useCallback(async (id, val) => {
    if (!id) return
    setSaving(true)
    try {
      const r = await api.put(`/code/files/${id}`, { content: val })
      if (r.ok) { setSaved(true); setDirtyFiles(prev => { const n = new Set(prev); n.delete(id); return n }); setTimeout(() => setSaved(false), 2000) }
    } finally { setSaving(false) }
  }, [])

  useEffect(() => {
    const handler = e => {
      if ((e.ctrlKey || e.metaKey) && e.key === 's') {
        e.preventDefault()
        if (!activeId) return
        clearTimeout(saveTimerRef.current[activeId])
        saveFile(activeId, fileContents[activeId] ?? '')
      }
    }
    window.addEventListener('keydown', handler)
    return () => window.removeEventListener('keydown', handler)
  }, [activeId, fileContents, saveFile])

  async function createFile(name, language) {
    setShowNewModal(false)
    const r = await api.post('/code/files', { name, language, content: '' })
    const file = await r.json()
    if (!file.id) return
    setFiles(prev => [file, ...prev])
    setFileContents(prev => ({ ...prev, [file.id]: '' }))
    setOpenTabs(prev => [...prev, file.id])
    setActiveId(file.id)
  }

  async function deleteFile(id) {
    if (!confirm('Delete this file? This cannot be undone.')) return
    await api.delete(`/code/files/${id}`)
    setFiles(prev => prev.filter(f => f.id !== id))
    closeTab(id)
    setFileContents(prev => { const n = { ...prev }; delete n[id]; return n })
  }

  async function renameFileFn(newName) {
    const id = renameFile.id; setRenameFile(null)
    const r = await api.put(`/code/files/${id}`, { name: newName })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === id ? { ...f, name: u.name } : f))
  }

  async function changeLanguage(lang) {
    if (!activeId) return
    const r = await api.put(`/code/files/${activeId}`, { language: lang })
    const u = await r.json()
    setFiles(prev => prev.map(f => f.id === activeId ? { ...f, language: u.language } : f))
  }

  async function runCode() {
    if (!activeFile || !RUNNABLE.has(activeFile.language)) return
    setRunning(true); setShowOutput(true); setOutput({ lines: [] })
    try {
      const r    = await api.post('/code/run', { language: activeFile.language, content: activeContent, stdin: stdin })
      const data = await r.json()
      const lines = []
      if (data.stdout) data.stdout.split('\n').forEach(t => lines.push({ type: 'stdout', text: t }))
      if (data.stderr) data.stderr.split('\n').filter(Boolean).forEach(t => lines.push({ type: 'stderr', text: t }))
      if (!lines.length) lines.push({ type: 'success', text: '(no output)' })
      setOutput({ lines, returncode: data.returncode ?? 0 })
    } catch (err) {
      setOutput({ lines: [{ type: 'stderr', text: String(err) }], returncode: 1 })
    } finally { setRunning(false) }
  }

  function copyAll() {
    navigator.clipboard.writeText(activeContent).then(() => { setCopied(true); setTimeout(() => setCopied(false), 2000) })
  }

  // Step 1: open prompt dialog
  function completeWithAI() {
    if (!activeFile) return
    setAiPromptText('')
    setAiPromptOpen(true)
  }

  // Step 2: user submitted a prompt — call AI
  async function submitAiPrompt(e) {
    e.preventDefault()
    const instruction = aiPromptText.trim()
    if (!instruction) return
    setAiPromptOpen(false)
    setAiCompleting(true)
    try {
      const userMsg = activeContent.trim()
        ? `Here is my current code:\n\`\`\`${activeFile.language}\n${activeContent}\n\`\`\`\n\nInstruction: ${instruction}`
        : `Instruction: ${instruction}\n\nLanguage: ${langLabel(activeFile.language)}`
      
      const provider = localStorage.getItem('ai_provider') || undefined
      const model = localStorage.getItem('ai_model') || undefined

      const r = await api.post('/ai/chat', {
        system: `You are a code assistant for ${langLabel(activeFile.language)}. The user will give you their existing code and an instruction.\nRules:\n- Keep ALL existing code exactly as-is unless the instruction explicitly says to change or remove it.\n- Only add, fix, or extend what the instruction asks for.\n- Do NOT rewrite or restructure code that was not mentioned.\n- Respond with ONLY valid JSON in this shape:\n{"plan": "<one sentence describing what you added/changed>", "code": "<full file with your changes merged in>"}\nNo markdown fences. No extra keys. Just that JSON.`,
        messages: [{ role: 'user', content: userMsg }],
        max_tokens: 4096,
        provider,
        model
      })
      if (!r.ok) {
        const err = await r.json().catch(() => ({ detail: 'AI completion request failed' }))
        throw new Error(err.detail || 'AI completion request failed')
      }
      const data = await r.json()
      let raw = (data.content || '').trim()

      let plan = instruction
      let code = activeContent
      let parsedSuccessfully = false

      // 1. Try to find the JSON block inside raw response
      const startIdx = raw.indexOf('{')
      const endIdx = raw.lastIndexOf('}')
      if (startIdx !== -1 && endIdx !== -1 && endIdx > startIdx) {
        const jsonStr = raw.substring(startIdx, endIdx + 1)
        try {
          const parsed = JSON.parse(jsonStr)
          if (parsed.code !== undefined) {
            plan = parsed.plan || plan
            code = parsed.code
            parsedSuccessfully = true
          }
        } catch (e) {
          console.warn("JSON parsing failed, attempting regex fallback:", e)
          // Attempt a basic regex fallback to extract code and plan fields
          const planMatch = jsonStr.match(/"plan"\s*:\s*"([^"]+)"/)
          if (planMatch) plan = planMatch[1]

          const codeStartTerm = jsonStr.match(/"code"\s*:\s*"/)
          if (codeStartTerm) {
            const codeStartIdx = jsonStr.indexOf(codeStartTerm[0]) + codeStartTerm[0].length
            const lastQuoteIdx = jsonStr.lastIndexOf('"')
            if (lastQuoteIdx > codeStartIdx) {
              let extractedCode = jsonStr.substring(codeStartIdx, lastQuoteIdx)
              try {
                // Safely unescape quotes and newlines
                extractedCode = JSON.parse(`"${extractedCode}"`)
              } catch {
                extractedCode = extractedCode
                  .replace(/\\"/g, '"')
                  .replace(/\\n/g, '\n')
                  .replace(/\\t/g, '\t')
                  .replace(/\\\\/g, '\\')
              }
              code = extractedCode
              parsedSuccessfully = true
            }
          }
        }
      }

      // 2. If JSON parsing failed, look for markdown code blocks
      if (!parsedSuccessfully) {
        const codeBlockRegex = /```(?:[a-zA-Z0-9_-]*)\r?\n([\s\S]*?)\r?\n```/g
        const matches = [...raw.matchAll(codeBlockRegex)]
        if (matches.length > 0) {
          // Choose the largest block
          const largestBlock = matches.reduce((max, m) => m[1].length > max[1].length ? m : max, matches[0])
          code = largestBlock[1]
          parsedSuccessfully = true
        }
      }

      // 3. Fallback: If it's mostly code structure without conversational wrappers, clean it and use it
      if (!parsedSuccessfully) {
        if (raw.split('\n').length > 3 && !raw.includes('as an AI') && !raw.includes('here is the') && !raw.includes('I hope this')) {
          code = raw.replace(/^```[\w]*\r?\n?/m, '').replace(/```\s*$/m, '').trim()
          parsedSuccessfully = true
        }
      }

      if (!parsedSuccessfully) {
        throw new Error("AI returned response in an unparseable format. Please try again.")
      }

      setAiPlan({ plan, code })
    } catch (err) {
      console.error('AI complete failed:', err)
      alert(`AI error: ${err.message}`)
    } finally {
      setAiCompleting(false)
    }
  }

  // Step 3: user confirmed — apply the code
  function applyAiCompletion() {
    if (!aiPlan) return
    const { code } = aiPlan
    setFileContents(prev => ({ ...prev, [activeId]: code }))
    setDirtyFiles(prev => new Set([...prev, activeId]))
    clearTimeout(saveTimerRef.current[activeId])
    saveTimerRef.current[activeId] = setTimeout(() => saveFile(activeId, code), 500)
    setAiPlan(null)
  }

  const isRunnable = activeFile && RUNNABLE.has(activeFile.language)

  return (
    <div className="flex" style={{ height: 'calc(100vh - 44px)', minHeight: 0, overflow: 'hidden' }}>

      {/* File Explorer removed */}

      {/* Editor Column */}
      <div className="flex flex-col flex-1 min-w-0">

        {/* Tabs */}
        <TabBar openTabs={openTabs} activeId={activeId} files={files} dirtyFiles={dirtyFiles} onSwitch={setActiveId} onClose={closeTab} />

        {/* Toolbar */}
        {activeFile && (
          <div className="flex items-center gap-2 px-3"
               style={{ height: '42px', flexShrink: 0, background: 'var(--glass)', borderBottom: '1px solid var(--glass-border)' }}>

            {/* Language selector */}
            <select value={activeFile.language} onChange={e => changeLanguage(e.target.value)}
              className="rounded-lg px-2 py-1 text-xs outline-none font-bold"
              style={{ background: langColor(activeFile.language) + '18', border: `1px solid ${langColor(activeFile.language)}55`, color: langColor(activeFile.language) }}>
              {LANGUAGES.map(l => <option key={l.id} value={l.id}>{l.label}</option>)}
            </select>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Category / Topic input */}
            <div style={{ display: 'flex', alignItems: 'center', gap: '6px', flexShrink: 0 }}>
              <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', letterSpacing: '0.05em' }}>Topic:</span>
              <input 
                type="text" 
                defaultValue={activeFile.category || 'General'} 
                key={activeFile.id + '-' + (activeFile.category || 'General')}
                onBlur={async (e) => {
                  const newCategory = e.target.value.trim() || 'General'
                  if (newCategory === activeFile.category) return
                  setFiles(prev => prev.map(f => f.id === activeId ? { ...f, category: newCategory } : f))
                  await api.put(`/code/files/${activeId}`, { category: newCategory })
                }}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.currentTarget.blur()
                  }
                }}
                className="px-2 py-1 rounded-lg text-xs outline-none border transition-all focus:border-accent"
                style={{ 
                  background: 'var(--glass)', 
                  border: '1px solid var(--glass-border)', 
                  color: 'var(--text)',
                  width: '130px',
                  fontWeight: 600
                }}
                placeholder="e.g. General"
              />
            </div>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Run */}
            {isRunnable && (
              <button onClick={runCode} disabled={running}
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90 disabled:opacity-50"
                style={{ background: 'linear-gradient(135deg,#238636,#2ea043)', color: '#fff', boxShadow: '0 2px 10px rgba(35,134,54,0.4)', flexShrink: 0 }}>
                {running ? <Loader2 size={12} className="animate-spin" /> : <Play size={12} />}
                {running ? 'Running…' : 'Run'}
              </button>
            )}

            {/* AI Complete */}
            <button onClick={completeWithAI} disabled={aiCompleting}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90 disabled:opacity-50"
              style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff', boxShadow: '0 2px 10px var(--accent-glow)', flexShrink: 0 }}
              title="Ask AI to edit or complete your code">
              {aiCompleting ? <Loader2 size={12} className="animate-spin" /> : <Wand2 size={12} />}
              {aiCompleting ? 'Completing…' : 'AI Complete'}
            </button>

            {/* AI Complexity */}
            <button onClick={explainComplexity} disabled={explainingComplexity}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90 disabled:opacity-50"
              style={{ 
                background: showComplexity ? 'var(--accent)' : 'var(--glass)', 
                border: '1px solid var(--glass-border)', 
                color: showComplexity ? '#fff' : 'var(--text-muted)', 
                flexShrink: 0 
              }}
              title="Explain Time & Space Complexity">
              {explainingComplexity ? <Loader2 size={12} className="animate-spin" /> : <Clock size={12} />}
              Complexity
            </button>

            {/* Snippet Drawer Toggle */}
            <button onClick={() => { setShowSnippets(s => !s); setShowComplexity(false); }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-all hover:opacity-90"
              style={{ 
                background: showSnippets ? 'var(--accent)' : 'var(--glass)', 
                border: '1px solid var(--glass-border)', 
                color: showSnippets ? '#fff' : 'var(--text-muted)', 
                flexShrink: 0 
              }}
              title="Insert standard template snippets">
              <Code2 size={12} />
              Snippets
            </button>

            {/* Copy */}
            <button onClick={copyAll}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg text-xs font-medium transition-all hover:opacity-80"
              style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: copied ? '#10b981' : 'var(--text-muted)', flexShrink: 0 }}>
              {copied ? <Check size={12} /> : <Copy size={12} />}
              {copied ? 'Copied!' : 'Copy'}
            </button>

            <div style={{ flex: 1 }} />

            {/* Editor Settings Dropdown */}
            <div style={{ position: 'relative', flexShrink: 0 }}>
              <button onClick={() => setShowSettings(s => !s)}
                className="p-1.5 rounded-lg transition-all hover:opacity-80"
                style={{ 
                  background: showSettings ? 'var(--accent)' : 'var(--glass)', 
                  border: '1px solid var(--glass-border)', 
                  color: showSettings ? '#fff' : 'var(--text-muted)',
                  cursor: 'pointer',
                  display: 'flex',
                  alignItems: 'center',
                  justifyContent: 'center'
                }}
                title="Editor Settings"
              >
                <Settings size={14} />
              </button>
              
              {showSettings && (
                <div style={{ 
                  position: 'absolute', 
                  top: '110%', 
                  right: 0, 
                  zIndex: 99, 
                  background: 'var(--surface)', 
                  backdropFilter: 'blur(20px)',
                  WebkitBackdropFilter: 'blur(20px)',
                  border: '1px solid var(--glass-border)', 
                  borderRadius: 16, 
                  padding: '12px', 
                  minWidth: '220px', 
                  boxShadow: '0 8px 32px rgba(0,0,0,0.4)',
                  display: 'flex',
                  flexDirection: 'column',
                  gap: '12px'
                }}>
                  {/* Font Family Section */}
                  <div style={{ display: 'flex', flexDirection: 'column', gap: '6px' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Font Family</span>
                    <div style={{ display: 'flex', flexDirection: 'column', gap: '2px' }}>
                      {FONT_OPTIONS.map(f => (
                        <button key={f.id} onClick={() => setFontFamily(f.id)}
                          className="flex items-center justify-between w-full px-2.5 py-1.5 rounded-lg text-xs transition-all hover:bg-glass cursor-pointer"
                          style={{ fontFamily: f.id, background: fontFamily === f.id ? 'var(--accent)22' : 'transparent', color: fontFamily === f.id ? 'var(--accent)' : 'var(--text)', fontWeight: fontFamily === f.id ? 700 : 400, border: 'none' }}>
                          {f.label.replace(' 😄','')}
                          {fontFamily === f.id && <Check size={10} />}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div style={{ height: '1px', background: 'var(--glass-border-subtle)' }} />

                  {/* Font Size Section */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Font Size</span>
                    <div className="flex items-center rounded-lg overflow-hidden border border-glass-border">
                      <button onClick={() => setFontSize(s => Math.max(10, s - 1))} className="px-2 py-1 transition-opacity hover:opacity-70 cursor-pointer border-none"
                        style={{ background: 'var(--glass)', color: 'var(--text)' }}><Minus size={10} /></button>
                      <span style={{ fontSize: '11px', color: 'var(--text)', padding: '0 8px', minWidth: '24px', textAlign: 'center', fontWeight: 'bold' }}>{fontSize}px</span>
                      <button onClick={() => setFontSize(s => Math.min(28, s + 1))} className="px-2 py-1 transition-opacity hover:opacity-70 cursor-pointer border-none"
                        style={{ background: 'var(--glass)', color: 'var(--text)' }}><Plus size={10} /></button>
                    </div>
                  </div>

                  <div style={{ height: '1px', background: 'var(--glass-border-subtle)' }} />

                  {/* Word Wrap Section */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Word Wrap</span>
                    <button onClick={() => setWordWrap(w => !w)} className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-all"
                      style={{ 
                        background: wordWrap ? 'var(--accent)' : 'var(--glass)', 
                        borderColor: wordWrap ? 'var(--accent)' : 'var(--glass-border)', 
                        color: wordWrap ? '#fff' : 'var(--text-muted)' 
                      }}>
                      {wordWrap ? 'Enabled' : 'Disabled'}
                    </button>
                  </div>

                  <div style={{ height: '1px', background: 'var(--glass-border-subtle)' }} />

                  {/* Minimap Section */}
                  <div style={{ display: 'flex', alignItems: 'center', justifyContent: 'space-between' }}>
                    <span style={{ fontSize: '10px', color: 'var(--text-muted)', textTransform: 'uppercase', fontWeight: 700, letterSpacing: '0.05em' }}>Minimap</span>
                    <button onClick={() => setMinimap(m => !m)} className="px-2.5 py-1 rounded-lg text-xs font-semibold cursor-pointer border transition-all"
                      style={{ 
                        background: minimap ? 'var(--accent)' : 'var(--glass)', 
                        borderColor: minimap ? 'var(--accent)' : 'var(--glass-border)', 
                        color: minimap ? '#fff' : 'var(--text-muted)' 
                      }}>
                      {minimap ? 'Visible' : 'Hidden'}
                    </button>
                  </div>
                </div>
              )}
            </div>

            <div style={{ width: 1, height: 18, background: 'var(--glass-border)', flexShrink: 0 }} />

            {/* Save state */}
            {saving ? (
              <span className="flex items-center gap-1" style={{ color: 'var(--text-muted)', fontSize: '0.7rem', flexShrink: 0 }}>
                <Loader2 size={11} className="animate-spin" /> Saving…
              </span>
            ) : saved ? (
              <span className="flex items-center gap-1" style={{ color: '#10b981', fontSize: '0.7rem', flexShrink: 0 }}>
                <Check size={11} /> Saved
              </span>
            ) : dirtyFiles.has(activeId) ? (
              <span style={{ color: 'var(--accent)', fontSize: '0.7rem', flexShrink: 0 }}>unsaved</span>
            ) : null}

            {/* Save button */}
            <button onClick={() => { clearTimeout(saveTimerRef.current[activeId]); saveFile(activeId, activeContent) }}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg text-xs font-bold transition-opacity hover:opacity-80"
              style={{ background: 'var(--accent)', color: '#fff', flexShrink: 0 }}>
              <Save size={12} /> Save
            </button>
          </div>
        )}

        {/* Monaco Editor & Sidebars */}
        <div className="flex-1 flex min-h-0 relative overflow-hidden" style={{ display: 'flex', flex: 1, minHeight: 0, position: 'relative' }}>
          <div className="flex-1 min-h-0 h-full relative" style={{ flex: 1, minHeight: 0, height: '100%', position: 'relative' }}>
            {loading ? (
              <div className="flex items-center justify-center h-full">
                <Loader2 size={24} className="animate-spin" style={{ color: 'var(--text-muted)' }} />
              </div>
            ) : !activeFile ? (
              files.length === 0 ? (
                <div className="flex flex-col items-center justify-center h-full gap-5" style={{ background: 'var(--surface)' }}>
                  <FileCode2 size={60} strokeWidth={0.7} style={{ color: 'var(--text-muted)', opacity: 0.15 }} />
                  <div className="text-center">
                    <p style={{ fontWeight: 700, fontSize: '1.05rem', color: 'var(--text)', marginBottom: '6px' }}>No files yet</p>
                    <p style={{ fontSize: '0.85rem', color: 'var(--text-muted)', opacity: 0.6 }}>Create your first script or template to get started</p>
                  </div>
                  <button onClick={() => setShowNewModal(true)}
                    className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-sm font-bold transition-opacity hover:opacity-90"
                    style={{ background: 'var(--accent)', color: '#fff', boxShadow: '0 2px 16px var(--accent-glow)' }}>
                    <Plus size={16} /> New File
                  </button>
                </div>
              ) : (
                <div className="flex-1 overflow-y-auto px-10 py-8 flex flex-col gap-5 scrollbar-hide animate-fade-in" style={{ background: 'var(--surface)', height: '100%', width: '100%', boxSizing: 'border-box' }}>
                  <div style={{ display: 'flex', flexDirection: 'row', justifyContent: 'space-between', alignItems: 'center', flexWrap: 'wrap', gap: '16px', position: 'relative' }}>
                    <div>
                      <h2 style={{ fontSize: '1.2rem', fontWeight: 700, color: 'var(--text)', display: 'flex', alignItems: 'center', gap: '8px', margin: 0 }}>
                        <Code2 size={20} style={{ color: 'var(--accent)' }} />
                        My Code Library
                      </h2>
                      <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginTop: '2px', margin: 0 }}>Organized topic catalog of your scripts and templates.</p>
                    </div>
                    
                    <div style={{ display: 'flex', alignItems: 'center', gap: '12px' }}>
                      <div className="relative w-48 sm:w-56" style={{ position: 'relative' }}>
                        <Search size={12} className="absolute left-2.5 top-1/2 -translate-y-1/2" style={{ color: 'var(--text-muted)', position: 'absolute', left: '10px', top: '50%', transform: 'translateY(-50%)' }} />
                        <input 
                          className="input pl-8 py-1.5 w-full text-[11px] rounded-lg" 
                          placeholder="Search library..." 
                          value={catalogSearch} 
                          onChange={e => setCatalogSearch(e.target.value)} 
                          style={{ paddingLeft: '32px' }}
                        />
                        {catalogSearch && (
                          <button 
                            onClick={() => setCatalogSearch('')}
                            className="absolute right-2.5 top-1/2 -translate-y-1/2 p-0.5 bg-transparent border-0 cursor-pointer flex items-center"
                            style={{ color: 'var(--text-muted)', position: 'absolute', right: '10px', top: '50%', transform: 'translateY(-50%)', background: 'transparent', border: 0 }}
                          >
                            <X size={11} />
                          </button>
                        )}
                      </div>
                      
                      {/* LeetCode Sync button */}
                      <button 
                        onClick={syncLeetcodeFiles}
                        disabled={syncingLeetcode}
                        className="btn text-xs py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 transition-all"
                        style={{ 
                          background: 'linear-gradient(135deg, #f59e0b, #d97706)', 
                          color: '#fff', 
                          boxShadow: '0 2px 10px rgba(245, 158, 11, 0.4)',
                        }}
                      >
                        {syncingLeetcode ? <Loader2 size={12} className="animate-spin" /> : <Trophy size={12} />}
                        Sync LeetCode
                      </button>

                      {/* AI Organize button */}
                      <button 
                        onClick={aiOrganizeLibrary}
                        disabled={organizing || files.length === 0}
                        className="btn text-xs py-1.5 px-3 rounded-lg font-bold flex items-center gap-1.5 transition-all"
                        style={{ 
                          background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', 
                          color: '#fff', 
                          boxShadow: '0 2px 10px var(--accent-glow)',
                          opacity: files.length === 0 ? 0.5 : 1
                        }}
                      >
                        {organizing ? <Loader2 size={12} className="animate-spin" /> : <Sparkles size={12} />}
                        AI Organize
                      </button>
                      
                      <button 
                        onClick={() => setShowNewModal(true)}
                        className="btn btn-primary text-xs py-1.5 px-3 rounded-lg font-semibold flex items-center gap-1"
                      >
                        <Plus size={12} /> New File
                      </button>
                    </div>
                  </div>

                  {/* Dashboard Grid */}
                  <div style={{ position: 'relative', flex: 1, minHeight: '300px' }}>
                    {organizing && (
                      <div className="absolute inset-0 z-10 flex flex-col items-center justify-center gap-4 rounded-2xl"
                           style={{ background: 'rgba(0,0,0,0.4)', backdropFilter: 'blur(8px)', position: 'absolute', top: 0, left: 0, right: 0, bottom: 0 }}>
                        <Loader2 size={36} className="animate-spin" style={{ color: 'var(--accent)' }} />
                        <span style={{ fontSize: '0.9rem', color: 'var(--text)', fontWeight: 600 }}>AI is organizing your library...</span>
                        <span style={{ fontSize: '0.72rem', color: 'var(--text-muted)' }}>Grouping files into relevant topics</span>
                      </div>
                    )}

                    <div style={{ display: 'grid', gridTemplateColumns: 'repeat(auto-fill, minmax(280px, 1fr))', gap: '20px', paddingBottom: '32px' }}>
                      {Object.entries(
                        files.reduce((groups, file) => {
                          const cat = file.category || 'General'
                          if (!groups[cat]) groups[cat] = []
                          groups[cat].push(file)
                          return groups
                        }, {})
                      ).map(([categoryName, catFiles]) => {
                        const filteredFiles = catFiles.filter(f => 
                          f.name.toLowerCase().includes(catalogSearch.toLowerCase()) ||
                          categoryName.toLowerCase().includes(catalogSearch.toLowerCase())
                        )
                        if (filteredFiles.length === 0) return null
                        
                        const meta = getCategoryMeta(categoryName)
                        const CatIcon = meta.icon
                        
                        return (
                          <div 
                            key={categoryName} 
                            style={{ background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)', borderRadius: '16px', padding: '18px', display: 'flex', flexDirection: 'column', gap: '14px' }}
                            className="group/cat hover:border-glass-border transition-all duration-300 hover:shadow-lg"
                          >
                            {/* Category Header */}
                            <div style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', borderBottom: '1px solid var(--glass-border-subtle)', paddingBottom: '10px' }}>
                              <div style={{ display: 'flex', alignItems: 'center', gap: '10px' }}>
                                <div 
                                  style={{ background: meta.bg, color: meta.color, width: '32px', height: '32px', borderRadius: '10px', display: 'flex', alignItems: 'center', justifyContent: 'center' }}
                                >
                                  <CatIcon size={16} />
                                </div>
                                <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>{categoryName}</span>
                              </div>
                              <span style={{ fontSize: '0.72rem', fontWeight: 600, color: 'var(--text-muted)', background: 'var(--glass)', padding: '2px 8px', borderRadius: '99px', border: '1px solid var(--glass-border-subtle)', fontFamily: 'monospace' }}>
                                {filteredFiles.length}
                              </span>
                            </div>

                            {/* Files List */}
                            <div style={{ display: 'flex', flexDirection: 'column', gap: '8px', overflowY: 'auto', maxHeight: '200px', scrollbarWidth: 'thin' }}>
                              {filteredFiles.map(file => {
                                const noteDate = formatRelativeTime(file.updated_at)
                                return (
                                  <div 
                                    key={file.id}
                                    onClick={() => openFile(file.id)}
                                    style={{ display: 'flex', justifyContent: 'space-between', alignItems: 'center', padding: '8px 10px', borderRadius: '12px', cursor: 'pointer', transition: 'all 0.2s' }}
                                    className="hover:bg-glass-hover group/file border border-transparent hover:border-glass-border"
                                  >
                                    <span style={{ fontSize: '0.78rem', color: 'var(--text)', fontWeight: 500, overflow: 'hidden', textOverflow: 'ellipsis', whiteSpace: 'nowrap', maxWidth: '50%' }} className="group-hover/file:text-accent">
                                      {file.name}
                                    </span>
                                    <div style={{ display: 'flex', alignItems: 'center', gap: '8px', flexShrink: 0 }}>
                                      {/* Hover Action buttons */}
                                      <div className="hidden group-hover/file:flex items-center gap-1.5" onClick={e => e.stopPropagation()} style={{ marginRight: '4px' }}>
                                        <button onClick={() => setRenameFile(file)} title="Rename"
                                          className="p-1 rounded transition-opacity opacity-60 hover:opacity-100 hover:bg-glass"
                                          style={{ color: 'var(--text-muted)', background: 'transparent', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                          <Pencil size={11} />
                                        </button>
                                        <button onClick={() => deleteFile(file.id)} title="Delete"
                                          className="p-1 rounded transition-opacity opacity-60 hover:opacity-100 hover:bg-glass"
                                          style={{ color: '#ef4444', background: 'transparent', border: 0, cursor: 'pointer', display: 'flex', alignItems: 'center', justifyContent: 'center' }}>
                                          <Trash2 size={11} />
                                        </button>
                                      </div>
                                      <span 
                                        style={{
                                          background: `${langColor(file.language)}15`,
                                          color: langColor(file.language),
                                          border: `1px solid ${langColor(file.language)}30`,
                                          fontSize: '7.5px', fontWeight: 700, padding: '2px 6px', borderRadius: '5px', textTransform: 'uppercase', letterSpacing: '0.05em'
                                        }}
                                      >
                                        {langLabel(file.language)}
                                      </span>
                                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)', fontFamily: 'monospace' }}>
                                        {noteDate}
                                      </span>
                                    </div>
                                  </div>
                                )
                              })}
                            </div>
                          </div>
                        )
                      })}
                      
                      {files.filter(f => f.name.toLowerCase().includes(catalogSearch.toLowerCase())).length === 0 && (
                        <div style={{ textAlign: 'center', padding: '48px 0', fontSize: '0.8rem', color: 'var(--text-muted)', gridColumn: '1/-1' }}>
                          No files match your search filter.
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )
            ) : (
              <Editor height="100%" language={activeFile.language} value={activeContent}
                onChange={handleEditorChange} theme={monacoTheme}
                onMount={editor => {
                  editorRef.current = editor
                  editor.onDidChangeCursorPosition(e => {
                    setCursorPos({ line: e.position.lineNumber, col: e.position.column })
                  })
                }}
                options={{
                  fontSize,
                  fontFamily,
                  fontLigatures: true,
                  lineHeight: fontSize * 1.75,
                  letterSpacing: 0.3,
                  minimap: { enabled: minimap },
                  scrollBeyondLastLine: false,
                  padding: { top: 20, bottom: 20 },
                  lineNumbers: 'on',
                  renderLineHighlight: 'line',
                  tabSize: 4,
                  insertSpaces: true,
                  wordWrap: wordWrap ? 'on' : 'off',
                  smoothScrolling: true,
                  cursorBlinking: 'expand',
                  cursorSmoothCaretAnimation: 'on',
                  cursorWidth: 2,
                  bracketPairColorization: { enabled: true },
                  guides: { bracketPairs: true, indentation: true },
                  formatOnPaste: true,
                  automaticLayout: true,
                  suggest: { showSnippets: true },
                  quickSuggestions: true,
                  snippetSuggestions: 'top',
                  acceptSuggestionOnCommitCharacter: true,
                  renderWhitespace: 'selection',
                  scrollbar: { verticalScrollbarSize: 6, horizontalScrollbarSize: 6 },
                }}
              />
            )}
          </div>

          {/* Interactive Snippet Drawer */}
          {activeFile && showSnippets && (
            <div className="w-80 h-full flex flex-col transition-all animate-slide-in-right overflow-hidden"
                 style={{ 
                   position: 'absolute',
                   right: 0,
                   top: 0,
                   bottom: 0,
                   height: '100%',
                   background: 'var(--surface)', 
                   backdropFilter: 'blur(24px)',
                   WebkitBackdropFilter: 'blur(24px)',
                   borderLeft: '1px solid var(--glass-border)', 
                   boxShadow: '-8px 0 32px rgba(0,0,0,0.35)',
                   zIndex: 50
                 }}>
              <div className="flex items-center justify-between p-4 border-b border-glass-border" style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <div className="flex items-center gap-2">
                  <Code2 size={16} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>Snippet Library</span>
                </div>
                <button onClick={() => setShowSnippets(false)} className="p-1 rounded-lg hover:bg-glass" style={{ color: 'var(--text-muted)', background: 'none', border: 0, cursor: 'pointer' }}>
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-3 scrollbar-thin">
                <p style={{ fontSize: '0.75rem', color: 'var(--text-muted)', marginBottom: 4 }}>
                  Click standard {langLabel(activeFile.language)} templates to insert instantly at cursor.
                </p>
                {TEMPLATE_SNIPPETS[activeFile.language]?.length > 0 ? (
                  TEMPLATE_SNIPPETS[activeFile.language].map((s, idx) => (
                    <div 
                      key={idx} 
                      onClick={() => insertSnippetText(s.code)}
                      className="p-3 rounded-xl cursor-pointer hover:bg-glass-hover hover:border-glass-border transition-all border border-transparent flex flex-col gap-1"
                      style={{ background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)' }}
                    >
                      <span style={{ fontSize: '0.8rem', fontWeight: 600, color: 'var(--text)' }}>{s.name}</span>
                      <span style={{ fontSize: '0.7rem', color: 'var(--text-muted)' }}>{s.desc}</span>
                      <pre style={{ fontSize: '0.62rem', background: '#090d12', padding: '6px', borderRadius: '6px', overflowX: 'auto', border: '1px solid rgba(255,255,255,0.05)', color: '#8b949e', marginTop: '4px', maxHeight: '80px' }}>
                        {s.code}
                      </pre>
                    </div>
                  ))
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    No snippets available for {langLabel(activeFile.language)}.
                  </div>
                )}
              </div>
            </div>
          )}

          {/* AI Complexity Explainer Sidebar */}
          {activeFile && showComplexity && (
            <div className="w-96 h-full flex flex-col transition-all animate-slide-in-right overflow-hidden"
                 style={{ 
                   position: 'absolute',
                   right: 0,
                   top: 0,
                   bottom: 0,
                   height: '100%',
                   background: 'var(--surface)', 
                   backdropFilter: 'blur(24px)',
                   WebkitBackdropFilter: 'blur(24px)',
                   borderLeft: '1px solid var(--glass-border)', 
                   boxShadow: '-8px 0 32px rgba(0,0,0,0.35)',
                   zIndex: 50
                 }}>
              <div className="flex items-center justify-between p-4 border-b border-glass-border" style={{ borderBottom: '1px solid var(--glass-border)' }}>
                <div className="flex items-center gap-2">
                  <Clock size={16} style={{ color: 'var(--accent)' }} />
                  <span style={{ fontSize: '0.85rem', fontWeight: 700, color: 'var(--text)' }}>Complexity Explainer</span>
                </div>
                <button onClick={() => setShowComplexity(false)} className="p-1 rounded-lg hover:bg-glass" style={{ color: 'var(--text-muted)', background: 'none', border: 0, cursor: 'pointer' }}>
                  <X size={14} />
                </button>
              </div>
              <div className="flex-1 overflow-y-auto p-4 flex flex-col gap-4 scrollbar-thin">
                {explainingComplexity ? (
                  <div className="flex flex-col items-center justify-center py-20 gap-3">
                    <Loader2 size={24} className="animate-spin" style={{ color: 'var(--accent)' }} />
                    <span style={{ fontSize: '0.8rem', color: 'var(--text-muted)' }}>Analyzing complexity with AI...</span>
                  </div>
                ) : complexityText ? (
                  <div className="prose prose-invert max-w-none text-xs" style={{ color: 'var(--text-secondary)', lineHeight: 1.6 }}>
                    <ReactMarkdown remarkPlugins={[remarkGfm]}>{complexityText}</ReactMarkdown>
                    <button 
                      onClick={explainComplexity}
                      className="mt-6 w-full py-2 px-3 rounded-lg text-xs font-semibold hover:opacity-90 flex items-center justify-center gap-1.5 transition-all"
                      style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)', cursor: 'pointer' }}
                    >
                      <Sparkles size={12} />
                      Re-Analyze Code
                    </button>
                  </div>
                ) : (
                  <div style={{ textAlign: 'center', padding: '24px 0', fontSize: '0.75rem', color: 'var(--text-muted)' }}>
                    No complexity analysis available. Click "Complexity" to generate.
                  </div>
                )}
              </div>
            </div>
          )}
        </div>

        {/* Output panel */}
        {showOutput && (
          <OutputPanel 
            output={output} 
            running={running} 
            onClose={() => setShowOutput(false)} 
            stdin={stdin} 
            setStdin={setStdin} 
          />
        )}

        {/* Status bar */}
        {activeFile && (
          <div className="flex items-center gap-4 px-4"
               style={{ height: '22px', flexShrink: 0, fontSize: '0.68rem', background: langColor(activeFile.language), color: 'rgba(255,255,255,0.9)' }}>
            <span style={{ fontWeight: 700 }}>{langLabel(activeFile.language)}</span>
            <span style={{ opacity: 0.7 }}>Ln {cursorPos.line}, Col {cursorPos.col}</span>
            <span style={{ opacity: 0.7 }}>UTF-8</span>
            <span style={{ opacity: 0.7 }}>Spaces: 4</span>
            {wordWrap && <span style={{ opacity: 0.7 }}>Wrap</span>}
            <span style={{ marginLeft: 'auto', opacity: 0.65 }}>
              {FONT_OPTIONS.find(f => f.id === fontFamily)?.label.replace(' 😄','') || ''} · {fontSize}px · ⌘S to save
            </span>
          </div>
        )}
      </div>

      {showNewModal && <NewFileModal onClose={() => setShowNewModal(false)} onCreate={createFile} />}
      {renameFile   && <RenameModal  file={renameFile} onClose={() => setRenameFile(null)} onRename={renameFileFn} />}

      {/* AI Prompt input dialog */}
      {aiPromptOpen && (
        <div className="fixed inset-0 z-[1100] flex items-end justify-center pb-10 lg:items-center"
             style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
             onClick={() => setAiPromptOpen(false)}>
          <div className="rounded-2xl p-5 w-full max-w-lg shadow-2xl"
               style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-8 h-8 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))' }}>
                <Wand2 size={15} color="#fff" />
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.92rem', color: 'var(--text)' }}>Ask AI to edit your code</p>
                <p style={{ fontSize: '0.7rem', color: 'var(--text-muted)', marginTop: 1 }}>
                  {activeFile?.name} &middot; {langLabel(activeFile?.language)}
                </p>
              </div>
            </div>
            <form onSubmit={submitAiPrompt} className="flex flex-col gap-3">
              <textarea
                autoFocus
                value={aiPromptText}
                onChange={e => setAiPromptText(e.target.value)}
                onKeyDown={e => { if (e.key === 'Enter' && !e.shiftKey) { e.preventDefault(); submitAiPrompt(e) } }}
                placeholder="e.g. write the main function and make this program run"
                rows={3}
                className="w-full rounded-xl px-3 py-2.5 text-sm outline-none resize-none"
                style={{ background: 'var(--glass)', border: '1px solid var(--glass-border)', color: 'var(--text)', lineHeight: 1.55 }}
              />

              {/* Quick Refactoring Presets */}
              <div className="flex flex-wrap gap-1.5 mb-1">
                {[
                  { label: 'Optimize Complexity 🚀', text: 'Optimize the time and space complexity of this code.' },
                  { label: 'Add Comments 📝', text: 'Add clear comments and documentation to this code.' },
                  { label: 'Fix Bugs 🐛', text: 'Find and fix any potential bugs or edge cases in this code.' },
                  { label: 'Modernize Syntax 🛠️', text: 'Modernize the syntax and structure of this code.' },
                  { label: 'Write Tests 🧪', text: 'Write comprehensive unit tests for this code.' },
                ].map(p => (
                  <button 
                    key={p.label}
                    type="button"
                    onClick={() => {
                      setAiPromptText(p.text)
                    }}
                    className="text-[10px] px-2 py-1 rounded-lg transition-all hover:opacity-80 cursor-pointer"
                    style={{ 
                      background: 'rgba(255,255,255,0.05)', 
                      border: '1px solid var(--glass-border-subtle)',
                      color: 'var(--text-muted)'
                    }}
                  >
                    {p.label}
                  </button>
                ))}
              </div>

              <div className="flex items-center justify-between gap-2">
                <span style={{ fontSize: '0.68rem', color: 'var(--text-muted)' }}>Enter to send &middot; Shift+Enter for newline</span>
                <div className="flex gap-2">
                  <button type="button" onClick={() => setAiPromptOpen(false)}
                    className="px-4 py-1.5 rounded-xl text-xs transition-opacity hover:opacity-70"
                    style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
                    Cancel
                  </button>
                  <button type="submit" disabled={!aiPromptText.trim()}
                    className="flex items-center gap-1.5 px-4 py-1.5 rounded-xl text-xs font-semibold transition-opacity hover:opacity-90 disabled:opacity-40"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff' }}>
                    <Wand2 size={11} /> Send
                  </button>
                </div>
              </div>
            </form>
          </div>
        </div>
      )}
      {aiPlan && (
        <div className="fixed inset-0 z-[1100] flex items-center justify-center p-4"
             style={{ background: 'rgba(0,0,0,0.55)', backdropFilter: 'blur(10px)' }}
             onClick={() => setAiPlan(null)}>
          <div className="rounded-2xl p-6 w-full max-w-4xl shadow-2xl flex flex-col max-h-[90vh]"
               style={{ background: 'var(--surface)', border: '1px solid var(--glass-border)' }}
               onClick={e => e.stopPropagation()}>
            <div className="flex items-center gap-3 mb-4">
              <div className="w-9 h-9 rounded-xl flex items-center justify-center flex-shrink-0"
                    style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', boxShadow: '0 2px 14px var(--accent-glow)' }}>
                <Wand2 size={17} color="#fff" />
              </div>
              <div>
                <p style={{ fontWeight: 700, fontSize: '0.95rem', color: 'var(--text)' }}>AI Proposed Changes</p>
                <p style={{ fontSize: '0.72rem', color: 'var(--text-muted)', marginTop: 2 }}>Review diff of the changes before applying</p>
              </div>
            </div>
            
            <div className="rounded-xl px-4 py-3 mb-4"
                 style={{ background: 'var(--glass)', border: '1px solid var(--glass-border-subtle)' }}>
              <p style={{ fontSize: '0.82rem', color: 'var(--text)', lineHeight: 1.55 }}><strong>Plan:</strong> {aiPlan.plan}</p>
            </div>

            {/* Code Diff Box */}
            <div className="flex-1 overflow-y-auto font-mono text-[11px] rounded-xl p-3 mb-5 scrollbar-thin select-text"
                 style={{ background: '#090d12', border: '1px solid var(--glass-border)', lineHeight: 1.6, maxHeight: '50vh' }}>
              {(() => {
                const diff = computeLineDiff(activeContent, aiPlan.code)
                return diff.map((line, idx) => {
                  let bgColor = 'transparent'
                  let textColor = 'var(--text-secondary)'
                  let prefix = '  '
                  
                  if (line.type === 'added') {
                    bgColor = 'rgba(46, 160, 67, 0.15)'
                    textColor = '#3fb950'
                    prefix = '+ '
                  } else if (line.type === 'removed') {
                    bgColor = 'rgba(248, 81, 73, 0.15)'
                    textColor = '#f85149'
                    prefix = '- '
                  }
                  
                  return (
                    <div key={idx} style={{ background: bgColor, color: textColor, display: 'flex', whiteSpace: 'pre-wrap', padding: '1px 4px', borderRadius: '2px' }}>
                      <span style={{ opacity: 0.5, userSelect: 'none', marginRight: '8px', width: '15px', display: 'inline-block' }}>{prefix}</span>
                      <span>{line.text}</span>
                    </div>
                  )
                })
              })()}
            </div>

            <div className="flex gap-2 justify-end">
              <button onClick={() => setAiPlan(null)}
                className="px-4 py-2 rounded-xl text-sm transition-opacity hover:opacity-70"
                style={{ background: 'var(--glass)', color: 'var(--text-muted)', border: '1px solid var(--glass-border)' }}>
                Cancel
              </button>
              <button onClick={applyAiCompletion}
                className="flex items-center gap-2 px-5 py-2 rounded-xl text-sm font-semibold transition-opacity hover:opacity-90"
                style={{ background: 'linear-gradient(135deg, var(--accent), var(--accent-2))', color: '#fff', boxShadow: '0 2px 12px var(--accent-glow)' }}>
                <Wand2 size={13} /> Apply Changes
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  )
}
